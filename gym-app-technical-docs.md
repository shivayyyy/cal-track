# 🏋️ Personal Gym App — Full Technical Documentation
> System flow, business logic, planning algorithm, and complete database schema.

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Database Schema](#2-database-schema)
3. [User Profile & Onboarding Flow](#3-user-profile--onboarding-flow)
4. [Exercise Database & Tagging System](#4-exercise-database--tagging-system)
5. [Weekly Planner Engine](#5-weekly-planner-engine)
6. [Active Workout Flow](#6-active-workout-flow)
7. [Progressive Overload Engine](#7-progressive-overload-engine)
8. [Note Taking System](#8-note-taking-system)
9. [Analytics & Progress Engine](#9-analytics--progress-engine)
10. [Adaptive Logic & Edge Cases](#10-adaptive-logic--edge-cases)
11. [API Endpoints Reference](#11-api-endpoints-reference)
12. [Data Flow Diagrams](#12-data-flow-diagrams)

---

## 1. System Overview

### 1.1 Architecture Summary

```
┌─────────────────────────────────────────────────────────┐
│                     MOBILE CLIENT                        │
│         (React Native / Flutter — iOS & Android)         │
│                                                          │
│  ┌─────────┐  ┌──────────┐  ┌──────────┐  ┌─────────┐  │
│  │ SQLite  │  │  Sync    │  │  State   │  │  UI     │  │
│  │ (local) │  │  Queue   │  │  Store   │  │ Layers  │  │
│  └────┬────┘  └────┬─────┘  └──────────┘  └─────────┘  │
└───────┼────────────┼────────────────────────────────────┘
        │            │  (background sync over HTTPS/TLS)
┌───────┼────────────┼────────────────────────────────────┐
│       ▼            ▼           BACKEND (REST API)        │
│  ┌─────────────────────┐   ┌──────────────────────────┐  │
│  │    API Gateway      │   │   Auth Service           │  │
│  │  (Node/Go/Python)   │   │  (JWT + OAuth2)          │  │
│  └──────────┬──────────┘   └──────────────────────────┘  │
│             │                                             │
│  ┌──────────▼──────────┐   ┌──────────────────────────┐  │
│  │   Business Logic    │   │   Background Jobs        │  │
│  │   (Planning Engine, │   │  (Weekly summary,        │  │
│  │    Overload Engine, │   │   Deload detection,      │  │
│  │    Analytics)       │   │   PR notifications)      │  │
│  └──────────┬──────────┘   └──────────────────────────┘  │
│             │                                             │
│  ┌──────────▼──────────┐   ┌──────────────────────────┐  │
│  │   PostgreSQL (main) │   │   Redis (cache/queues)   │  │
│  └─────────────────────┘   └──────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### 1.2 Core Design Principles

- **Local-first:** All workout logging writes to SQLite immediately. Network is optional.
- **Sync-on-connect:** A background sync queue flushes local changes when online.
- **Rule-based intelligence:** Planning and overload recommendations use deterministic rules over user data — no black-box AI required for v1.
- **Profile-driven:** Every recommendation is filtered through the user's profile, goals, level, and behavioral history.

---

## 2. Database Schema

> PostgreSQL on server. SQLite mirror on device (same schema, subset of data).
> All tables use `UUID` primary keys. Timestamps are `TIMESTAMPTZ` (UTC).

---

### 2.1 Users

```sql
CREATE TABLE users (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email               TEXT UNIQUE NOT NULL,
  display_name        TEXT NOT NULL,
  avatar_url          TEXT,
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now()
);
```

---

### 2.2 User Profiles

Stores all onboarding answers and evolving fitness context.

```sql
CREATE TABLE user_profiles (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- Onboarding (stated)
  primary_goal            TEXT NOT NULL CHECK (primary_goal IN (
                            'strength', 'hypertrophy', 'fat_loss', 'general_fitness'
                          )),
  experience_level        TEXT NOT NULL CHECK (experience_level IN (
                            'beginner', 'intermediate', 'advanced'
                          )),
  days_per_week           SMALLINT NOT NULL CHECK (days_per_week BETWEEN 2 AND 6),
  session_duration_target SMALLINT DEFAULT 60,         -- minutes
  equipment_access        TEXT[] DEFAULT '{}',         -- ['barbell','dumbbell','cables','machines','bodyweight']

  -- Physical stats (optional, logged over time)
  bodyweight_kg           NUMERIC(5,2),
  height_cm               NUMERIC(5,1),
  date_of_birth           DATE,
  biological_sex          TEXT CHECK (biological_sex IN ('male', 'female', 'other', 'prefer_not_to_say')),

  -- Special conditions
  injuries                TEXT[] DEFAULT '{}',         -- ['lower_back', 'left_shoulder']
  avoid_movements         TEXT[] DEFAULT '{}',         -- movement_pattern values to exclude

  -- Preferences
  unit_system             TEXT DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
  rest_timer_default_sec  SMALLINT DEFAULT 90,

  -- Inferred / computed (updated by backend jobs)
  avg_session_duration_min NUMERIC(5,1),              -- rolling 4-week average
  adherence_rate           NUMERIC(4,3),              -- 0.0–1.0, sessions completed / planned
  performance_trend        TEXT DEFAULT 'stable'       -- 'improving' | 'stable' | 'declining'
    CHECK (performance_trend IN ('improving', 'stable', 'declining')),

  created_at              TIMESTAMPTZ DEFAULT now(),
  updated_at              TIMESTAMPTZ DEFAULT now(),

  UNIQUE (user_id)
);
```

---

### 2.3 Exercises (Master Library)

The core of the planning engine. Every field drives a rule.

```sql
CREATE TABLE exercises (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                TEXT NOT NULL,
  name_aliases        TEXT[] DEFAULT '{}',           -- alternative names for search

  -- Muscle targeting
  muscles_primary     TEXT[] NOT NULL,               -- ['chest']
  muscles_secondary   TEXT[] DEFAULT '{}',           -- ['triceps', 'front_delt']

  -- Classification
  movement_pattern    TEXT NOT NULL CHECK (movement_pattern IN (
                        'push_horizontal', 'push_vertical',
                        'pull_horizontal', 'pull_vertical',
                        'squat', 'hinge', 'lunge',
                        'carry', 'core', 'isolation'
                      )),
  equipment_required  TEXT[] NOT NULL,               -- ['barbell', 'rack']
  is_compound         BOOLEAN NOT NULL DEFAULT true,
  is_bilateral        BOOLEAN NOT NULL DEFAULT true, -- false = single-limb

  -- Scoring (1–5 scale)
  difficulty          SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  skill_requirement   SMALLINT NOT NULL CHECK (skill_requirement BETWEEN 1 AND 5),
  fatigue_cost        SMALLINT NOT NULL CHECK (fatigue_cost BETWEEN 1 AND 5),
  -- fatigue_cost reflects CNS and systemic recovery demand
  -- 5 = deadlift, squat heavy  |  1 = bicep curl, lateral raise

  -- Planning metadata
  suitable_for_goals  TEXT[] DEFAULT '{}',           -- ['strength','hypertrophy','fat_loss']
  suitable_for_levels TEXT[] DEFAULT '{}',           -- ['beginner','intermediate','advanced']
  typical_rep_range   TEXT,                          -- '3-5' | '6-12' | '12-20'
  typical_set_range   TEXT,                          -- '3-5' | '3-4' | '2-3'
  time_per_set_sec    SMALLINT DEFAULT 60,           -- used to estimate session duration

  -- Content
  instructions        TEXT[],                        -- ordered steps
  form_cues           TEXT[],                        -- quick coaching tips
  common_mistakes     TEXT[],
  video_url           TEXT,
  thumbnail_url       TEXT,

  -- System
  is_custom           BOOLEAN DEFAULT false,         -- user-created exercises
  created_by_user_id  UUID REFERENCES users(id),    -- null = system exercise
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now()
);

-- Full-text search index
CREATE INDEX exercises_search_idx ON exercises
  USING GIN (to_tsvector('english', name || ' ' || array_to_string(name_aliases, ' ')));

-- Filter indexes
CREATE INDEX exercises_movement_idx ON exercises (movement_pattern);
CREATE INDEX exercises_difficulty_idx ON exercises (difficulty);
CREATE INDEX exercises_fatigue_idx ON exercises (fatigue_cost);
```

**fatigue_cost reference:**

| Score | Meaning | Example Exercises |
|---|---|---|
| 5 | Max CNS demand, 72h+ recovery | Deadlift, Heavy Squat, Power Clean |
| 4 | High demand, 48–72h recovery | Bench Press, Barbell Row, RDL |
| 3 | Moderate, 24–48h recovery | Dumbbell Press, Lat Pulldown |
| 2 | Low demand, 24h recovery | Cable Row, Leg Press, Dips |
| 1 | Minimal, same-day recovery | Curl, Lateral Raise, Crunch |

---

### 2.4 Routines

A routine is a named, reusable workout template.

```sql
CREATE TABLE routines (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  description     TEXT,
  target_duration_min SMALLINT,
  tags            TEXT[] DEFAULT '{}',               -- ['push', 'upper', 'legs']
  is_template     BOOLEAN DEFAULT false,             -- system-provided templates
  source_program_id UUID REFERENCES programs(id),   -- if generated from a program
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);
```

---

### 2.5 Routine Exercises

The exercises within a routine, ordered and configured.

```sql
CREATE TABLE routine_exercises (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  routine_id      UUID NOT NULL REFERENCES routines(id) ON DELETE CASCADE,
  exercise_id     UUID NOT NULL REFERENCES exercises(id),
  position        SMALLINT NOT NULL,                 -- display/execution order (0-indexed)

  -- Default targets (can be overridden per session)
  target_sets     SMALLINT NOT NULL DEFAULT 3,
  target_reps     SMALLINT,                          -- null = time-based
  target_duration_sec SMALLINT,                      -- for time-based sets
  target_rpe      NUMERIC(3,1),                      -- 1.0–10.0
  rest_sec        SMALLINT DEFAULT 90,

  -- Superset grouping (null = no superset)
  superset_group  SMALLINT,                          -- exercises sharing same value are supersets

  -- Coaching note (persists on this exercise in this routine)
  coach_note      TEXT,

  created_at      TIMESTAMPTZ DEFAULT now()
);
```

---

### 2.6 Programs

A structured multi-week training plan with a schedule of routines.

```sql
CREATE TABLE programs (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                TEXT NOT NULL,
  description         TEXT,
  author              TEXT DEFAULT 'System',

  -- Targeting
  suitable_for_goals  TEXT[] NOT NULL,
  suitable_for_levels TEXT[] NOT NULL,
  days_per_week       SMALLINT NOT NULL,
  duration_weeks      SMALLINT,                      -- null = ongoing (e.g. 5/3/1)

  -- Periodization
  periodization_type  TEXT CHECK (periodization_type IN (
                        'linear', 'undulating', 'block', 'conjugate', 'none'
                      )),
  deload_frequency_weeks SMALLINT DEFAULT 4,

  is_system           BOOLEAN DEFAULT true,          -- false = user-created
  created_at          TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE program_weeks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id  UUID NOT NULL REFERENCES programs(id) ON DELETE CASCADE,
  week_number SMALLINT NOT NULL,                     -- 1-indexed
  is_deload   BOOLEAN DEFAULT false,
  label       TEXT                                   -- e.g. "Accumulation Week"
);

CREATE TABLE program_days (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_week_id UUID NOT NULL REFERENCES program_weeks(id) ON DELETE CASCADE,
  day_of_week     SMALLINT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7), -- 1=Mon
  routine_id      UUID REFERENCES routines(id),      -- null = rest day
  label           TEXT                               -- e.g. "Push Day A"
);
```

---

### 2.7 User Program Enrollments

Tracks which program a user is currently following and their progress.

```sql
CREATE TABLE user_program_enrollments (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id          UUID NOT NULL REFERENCES programs(id),
  started_at          DATE NOT NULL,
  current_week        SMALLINT DEFAULT 1,
  is_active           BOOLEAN DEFAULT true,
  completed_at        DATE,
  notes               TEXT,
  created_at          TIMESTAMPTZ DEFAULT now(),

  UNIQUE (user_id, program_id, started_at)
);
```

---

### 2.8 Scheduled Workouts (Weekly Plan)

The user's actual week-by-week workout calendar.

```sql
CREATE TABLE scheduled_workouts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  routine_id      UUID REFERENCES routines(id),      -- null = rest day
  scheduled_date  DATE NOT NULL,
  is_rest_day     BOOLEAN DEFAULT false,
  status          TEXT DEFAULT 'planned' CHECK (status IN (
                    'planned', 'completed', 'skipped', 'rescheduled'
                  )),
  session_id      UUID REFERENCES workout_sessions(id), -- filled when completed
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now(),

  UNIQUE (user_id, scheduled_date)
);
```

---

### 2.9 Workout Sessions

A single logged workout instance (the real data).

```sql
CREATE TABLE workout_sessions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  routine_id          UUID REFERENCES routines(id),  -- null = freeform session
  scheduled_workout_id UUID REFERENCES scheduled_workouts(id),

  -- Timing
  started_at          TIMESTAMPTZ NOT NULL,
  completed_at        TIMESTAMPTZ,
  duration_sec        INTEGER,                       -- computed on complete

  -- Session-level metadata
  session_note        TEXT,
  mood_tag            TEXT CHECK (mood_tag IN ('great','good','okay','tired','poor')),
  bodyweight_kg       NUMERIC(5,2),                  -- optional weigh-in for that day

  -- Performance summary (computed on complete)
  total_volume_kg     NUMERIC(10,2),                 -- sum of weight × reps across all sets
  total_sets          SMALLINT,
  pr_count            SMALLINT DEFAULT 0,

  -- Status
  is_completed        BOOLEAN DEFAULT false,
  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now()
);
```

---

### 2.10 Session Exercises

Each exercise as it was actually performed in a session.

```sql
CREATE TABLE session_exercises (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id          UUID NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id         UUID NOT NULL REFERENCES exercises(id),
  position            SMALLINT NOT NULL,

  -- What was planned (snapshot at session start)
  planned_sets        SMALLINT,
  planned_reps        SMALLINT,
  planned_weight_kg   NUMERIC(6,2),

  -- Aggregate actuals (computed from session_sets)
  actual_sets         SMALLINT,
  total_volume_kg     NUMERIC(10,2),

  -- Notes
  exercise_note       TEXT,                          -- per-exercise note for this session
  coach_cue_override  TEXT,                          -- if user edited pinned cue

  created_at          TIMESTAMPTZ DEFAULT now()
);
```

---

### 2.11 Session Sets

The atomic unit of the entire system. Every individual set.

```sql
CREATE TABLE session_sets (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_exercise_id UUID NOT NULL REFERENCES session_exercises(id) ON DELETE CASCADE,
  set_number          SMALLINT NOT NULL,             -- 1-indexed

  -- Actual performance
  weight_kg           NUMERIC(6,2),                  -- null = bodyweight
  reps_completed      SMALLINT,
  duration_sec        SMALLINT,                      -- for time-based sets
  rpe                 NUMERIC(3,1),                  -- 1.0–10.0

  -- Set type
  set_type            TEXT DEFAULT 'working' CHECK (set_type IN (
                        'warmup', 'working', 'dropset', 'failure', 'amrap'
                      )),

  -- Metadata
  rest_taken_sec      SMALLINT,
  is_pr               BOOLEAN DEFAULT false,
  pr_type             TEXT CHECK (pr_type IN ('1rm', '3rm', '5rm', '10rm', 'volume')),
  set_note            TEXT,                          -- per-set note (max 150 chars)

  -- Timestamps
  logged_at           TIMESTAMPTZ DEFAULT now(),

  -- Volume helper (denormalized for query speed)
  volume_kg           NUMERIC(8,2) GENERATED ALWAYS AS (
                        COALESCE(weight_kg, 0) * COALESCE(reps_completed, 0)
                      ) STORED
);

CREATE INDEX session_sets_session_exercise_idx ON session_sets (session_exercise_id);
```

---

### 2.12 Personal Records

Maintained separately for fast lookup and history.

```sql
CREATE TABLE personal_records (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id     UUID NOT NULL REFERENCES exercises(id),
  pr_type         TEXT NOT NULL CHECK (pr_type IN ('1rm', '3rm', '5rm', '10rm', 'volume')),

  weight_kg       NUMERIC(6,2),
  reps            SMALLINT,
  estimated_1rm   NUMERIC(6,2),                      -- Epley formula

  session_set_id  UUID REFERENCES session_sets(id),
  achieved_at     TIMESTAMPTZ NOT NULL,

  -- Previous PR (for delta display)
  previous_weight_kg NUMERIC(6,2),
  previous_achieved_at TIMESTAMPTZ,

  created_at      TIMESTAMPTZ DEFAULT now(),

  UNIQUE (user_id, exercise_id, pr_type)             -- only one current PR per type
);
```

---

### 2.13 Exercise Performance History

Denormalized table for fast analytics queries, updated after each session.

```sql
CREATE TABLE exercise_performance_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id     UUID NOT NULL REFERENCES exercises(id),
  session_id      UUID NOT NULL REFERENCES workout_sessions(id),
  performed_at    DATE NOT NULL,

  -- Best set that session
  best_weight_kg  NUMERIC(6,2),
  best_reps       SMALLINT,
  estimated_1rm   NUMERIC(6,2),

  -- Session totals for this exercise
  total_sets      SMALLINT,
  total_volume_kg NUMERIC(10,2),
  avg_rpe         NUMERIC(3,1),

  -- Trend vs previous session
  weight_delta_kg NUMERIC(6,2),                      -- positive = improved
  volume_delta_kg NUMERIC(10,2),

  -- Planning feedback
  target_met      BOOLEAN,                           -- did they hit planned reps/weight?
  consecutive_failures SMALLINT DEFAULT 0            -- counter for overload engine
);

CREATE INDEX perf_history_user_exercise_idx
  ON exercise_performance_history (user_id, exercise_id, performed_at DESC);
```

---

### 2.14 Notes

Unified notes table supporting session, exercise, and set levels.

```sql
CREATE TABLE notes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  -- Polymorphic scope
  note_level      TEXT NOT NULL CHECK (note_level IN ('session', 'exercise', 'set')),
  session_id      UUID REFERENCES workout_sessions(id) ON DELETE CASCADE,
  session_exercise_id UUID REFERENCES session_exercises(id) ON DELETE CASCADE,
  session_set_id  UUID REFERENCES session_sets(id) ON DELETE CASCADE,

  -- Content
  body            TEXT NOT NULL,
  mood_tag        TEXT CHECK (mood_tag IN ('great','good','okay','tired','poor')),
  is_pinned       BOOLEAN DEFAULT false,             -- pinned = coaching cue shown every session
  is_coaching_cue BOOLEAN DEFAULT false,             -- persists as default on routine_exercise

  -- Full-text search
  search_vector   TSVECTOR GENERATED ALWAYS AS (
                    to_tsvector('english', body)
                  ) STORED,

  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX notes_search_idx ON notes USING GIN (search_vector);
CREATE INDEX notes_user_session_idx ON notes (user_id, session_id);
CREATE INDEX notes_user_exercise_idx ON notes (user_id, session_exercise_id);
```

---

### 2.15 Body Stats

```sql
CREATE TABLE body_weight_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weight_kg   NUMERIC(5,2) NOT NULL,
  logged_at   DATE NOT NULL DEFAULT CURRENT_DATE,
  note        TEXT,
  created_at  TIMESTAMPTZ DEFAULT now(),

  UNIQUE (user_id, logged_at)
);

CREATE TABLE body_measurements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  measured_at     DATE NOT NULL DEFAULT CURRENT_DATE,

  -- All measurements in cm (convert for imperial in app layer)
  chest_cm        NUMERIC(5,1),
  waist_cm        NUMERIC(5,1),
  hips_cm         NUMERIC(5,1),
  left_arm_cm     NUMERIC(5,1),
  right_arm_cm    NUMERIC(5,1),
  left_thigh_cm   NUMERIC(5,1),
  right_thigh_cm  NUMERIC(5,1),
  left_calf_cm    NUMERIC(5,1),
  right_calf_cm   NUMERIC(5,1),
  neck_cm         NUMERIC(5,1),
  shoulders_cm    NUMERIC(5,1),

  created_at      TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, measured_at)
);
```

---

### 2.16 Goals

```sql
CREATE TABLE user_goals (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id     UUID REFERENCES exercises(id),     -- null = non-lift goal
  goal_type       TEXT NOT NULL CHECK (goal_type IN (
                    'lift_weight', 'body_weight', 'workout_frequency', 'streak'
                  )),
  target_value    NUMERIC(8,2) NOT NULL,
  target_unit     TEXT NOT NULL,                     -- 'kg', 'lbs', 'days', 'sessions'
  target_date     DATE,
  current_value   NUMERIC(8,2),                      -- updated by backend jobs
  is_achieved     BOOLEAN DEFAULT false,
  achieved_at     DATE,
  created_at      TIMESTAMPTZ DEFAULT now(),
  updated_at      TIMESTAMPTZ DEFAULT now()
);
```

---

### 2.17 Achievements & Badges

```sql
CREATE TABLE achievement_definitions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        TEXT UNIQUE NOT NULL,                  -- 'first_workout', 'streak_7', 'pr_bench'
  name        TEXT NOT NULL,
  description TEXT NOT NULL,
  icon        TEXT NOT NULL,
  condition   JSONB NOT NULL
  -- e.g. {"type": "session_count", "threshold": 1}
  -- e.g. {"type": "streak_days", "threshold": 7}
  -- e.g. {"type": "pr_exercise", "muscle": "chest"}
);

CREATE TABLE user_achievements (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id  UUID NOT NULL REFERENCES achievement_definitions(id),
  achieved_at     TIMESTAMPTZ DEFAULT now(),

  UNIQUE (user_id, achievement_id)
);
```

---

### 2.18 Sync Queue (Local SQLite Only)

Used on device to track unsynced writes.

```sql
CREATE TABLE sync_queue (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name      TEXT NOT NULL,
  record_id       TEXT NOT NULL,
  operation       TEXT NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE')),
  payload         TEXT NOT NULL,                     -- JSON blob
  created_at      INTEGER NOT NULL,                  -- Unix timestamp
  synced_at       INTEGER,
  retry_count     INTEGER DEFAULT 0
);
```

---

## 3. User Profile & Onboarding Flow

### 3.1 Onboarding Step Logic

```
START
  │
  ▼
Step 1: Primary Goal
  primary_goal = { strength | hypertrophy | fat_loss | general_fitness }
  │
  ▼
Step 2: Experience Level
  experience_level = { beginner | intermediate | advanced }
  │
  ▼
Step 3: Training Frequency
  days_per_week = 2..6
  → Auto-suggest template label:
      2d → "Full Body A/B"
      3d → "Full Body 3x" or "PPL (1 cycle)"
      4d → "Upper/Lower Split"
      5d → "PPL + Upper"
      6d → "Push/Pull/Legs ×2"
  │
  ▼
Step 4: Equipment
  equipment_access = multi-select from:
    ['barbell', 'dumbbell', 'cables', 'machines', 'bodyweight', 'kettlebell']
  │
  ▼
Step 5 (optional): Injuries / Avoid
  injuries = text tags (e.g. 'lower_back', 'left_shoulder')
  avoid_movements = derived from injury tags
  │
  ▼
GENERATE INITIAL PLAN
  → Select matching program from programs table
  → Generate 4 weeks of scheduled_workouts
  → Populate routines from program_days
  │
  ▼
HOME SCREEN
```

### 3.2 Profile → Program Matching Logic

```javascript
function selectProgram(profile) {
  const { primary_goal, experience_level, days_per_week } = profile;

  // Decision matrix
  const matrix = {
    strength: {
      beginner:     { 2: 'stronglifts_5x5',   3: 'stronglifts_5x5',   4: 'texas_method',    5: 'texas_method'    },
      intermediate: { 2: 'grey_skull_lp',     3: '531_beginner',      4: '531_4day',        5: '531_4day'        },
      advanced:     { 3: '531_full',          4: '531_full',          5: 'conjugate_lite',  6: 'conjugate_lite'  },
    },
    hypertrophy: {
      beginner:     { 2: 'full_body_2x',      3: 'full_body_3x',      4: 'upper_lower',     5: 'ppl_5day'        },
      intermediate: { 3: 'ppl_3day',          4: 'upper_lower_4x',   5: 'ppl_5day',        6: 'ppl_6day'        },
      advanced:     { 4: 'upper_lower_4x',    5: 'ppl_5day',         6: 'ppl_6day',        6: 'ppl_6day'        },
    },
    fat_loss: {
      beginner:     { 2: 'full_body_2x',      3: 'full_body_circuit', 4: 'full_body_circuit', 5: 'upper_lower_4x' },
      intermediate: { 3: 'full_body_circuit', 4: 'upper_lower_4x',   5: 'ppl_5day',         6: 'ppl_6day'       },
      advanced:     { 4: 'upper_lower_4x',    5: 'ppl_5day',         6: 'ppl_6day',         6: 'ppl_6day'       },
    },
    general_fitness: {
      beginner:     { 2: 'full_body_2x',      3: 'full_body_3x',      4: 'full_body_3x',    5: 'upper_lower_4x'  },
      intermediate: { 3: 'full_body_3x',      4: 'upper_lower_4x',   5: 'ppl_5day',        6: 'ppl_6day'        },
      advanced:     { 4: 'upper_lower_4x',    5: 'ppl_5day',         6: 'ppl_6day',         6: 'ppl_6day'       },
    }
  };

  return matrix[primary_goal][experience_level][days_per_week];
}
```

---

## 4. Exercise Database & Tagging System

### 4.1 Movement Pattern Definitions

| Pattern | Description | Example Exercises |
|---|---|---|
| `push_horizontal` | Pressing away from body horizontally | Bench Press, Dumbbell Press, Push-up |
| `push_vertical` | Pressing overhead | Overhead Press, Arnold Press, Pike Push-up |
| `pull_horizontal` | Pulling towards body horizontally | Barbell Row, Seated Cable Row, Dumbbell Row |
| `pull_vertical` | Pulling vertically | Pull-up, Lat Pulldown, Chin-up |
| `squat` | Knee-dominant leg pattern | Back Squat, Front Squat, Goblet Squat |
| `hinge` | Hip-dominant leg pattern | Deadlift, RDL, Kettlebell Swing |
| `lunge` | Unilateral leg pattern | Lunge, Bulgarian Split Squat, Step-up |
| `carry` | Loaded carries | Farmer's Walk, Suitcase Carry |
| `core` | Trunk stability/flexion | Plank, Ab Wheel, Dead Bug |
| `isolation` | Single joint | Curl, Tricep Extension, Lateral Raise |

### 4.2 Equipment Filter Logic

```javascript
function filterExercisesByEquipment(exercises, userEquipment) {
  return exercises.filter(ex => {
    // Exercise is available if ALL required equipment is in user's access list
    // OR if exercise only needs 'bodyweight'
    if (ex.equipment_required.includes('bodyweight') && ex.equipment_required.length === 1) {
      return true;
    }
    return ex.equipment_required.every(e => userEquipment.includes(e));
  });
}
```

### 4.3 Injury → Movement Exclusion Map

```javascript
const injuryExclusionMap = {
  'lower_back':      ['hinge', 'squat'],         // exclude heavy hinge/squat patterns
  'left_shoulder':   ['push_horizontal', 'push_vertical'],
  'right_shoulder':  ['push_horizontal', 'push_vertical'],
  'knee':            ['squat', 'lunge'],
  'wrist':           ['push_horizontal', 'push_vertical'],
  'elbow':           ['isolation'],              // curls, extensions aggravate
  'hip_flexor':      ['squat', 'lunge', 'core'],
};

function getExcludedMovements(injuries) {
  return [...new Set(injuries.flatMap(i => injuryExclusionMap[i] || []))];
}
```

---

## 5. Weekly Planner Engine

### 5.1 Full Planning Flow

```
INPUTS:
  user_profile     → goal, level, days_per_week, equipment, injuries
  program          → selected template (from Section 3.2)
  week_start_date  → Monday of the target week

STEP 1: Load program_days for current week
  → Query program_weeks WHERE week_number = enrollment.current_week
  → Query program_days for that week

STEP 2: Map program days to calendar dates
  → program_day.day_of_week (1=Mon) maps to actual date
  → Insert into scheduled_workouts for each non-rest day

STEP 3: For each scheduled workout, load its routine
  → Query routine_exercises for that routine
  → Filter exercises by user equipment and injury exclusions
  → Sort by position

STEP 4: Validate weekly plan
  → Run constraint checks (see Section 5.2)
  → Flag or auto-fix violations

STEP 5: Estimate durations
  → Sum (target_sets × time_per_set_sec + rest_sec × target_sets) per exercise
  → Compare against user.session_duration_target
  → Warn if estimated > target + 20%

OUTPUT: scheduled_workouts rows for the week, ready to display
```

### 5.2 Weekly Plan Constraint Rules

These run as validation after every plan generation or manual edit:

```javascript
const planConstraints = [

  {
    name: 'no_consecutive_high_fatigue',
    description: 'Exercises with fatigue_cost >= 4 must not target the same muscle primary on back-to-back days',
    check: (days) => {
      for (let i = 0; i < days.length - 1; i++) {
        const dayA = days[i];
        const dayB = days[i + 1];
        if (dayA.is_rest_day || dayB.is_rest_day) continue;

        const highFatigueA = dayA.exercises.filter(e => e.fatigue_cost >= 4);
        const highFatigueB = dayB.exercises.filter(e => e.fatigue_cost >= 4);

        const musclesA = new Set(highFatigueA.flatMap(e => e.muscles_primary));
        const musclesB = new Set(highFatigueB.flatMap(e => e.muscles_primary));

        const overlap = [...musclesA].filter(m => musclesB.has(m));
        if (overlap.length > 0) {
          return { violation: true, muscles: overlap, days: [i, i+1] };
        }
      }
      return { violation: false };
    }
  },

  {
    name: 'minimum_volume_per_muscle',
    description: 'Each major muscle group should hit minimum weekly sets based on goal',
    targets: {
      strength:     { min: 5,  max: 10 },
      hypertrophy:  { min: 10, max: 20 },
      fat_loss:     { min: 8,  max: 15 },
      general_fitness: { min: 6, max: 14 },
    },
    check: (days, goal) => {
      const setsPerMuscle = {};
      days.filter(d => !d.is_rest_day).forEach(day => {
        day.exercises.forEach(ex => {
          ex.muscles_primary.forEach(m => {
            setsPerMuscle[m] = (setsPerMuscle[m] || 0) + ex.target_sets;
          });
        });
      });

      const { min, max } = planConstraints[1].targets[goal];
      const warnings = [];
      for (const [muscle, sets] of Object.entries(setsPerMuscle)) {
        if (sets < min) warnings.push({ muscle, sets, issue: 'under_minimum' });
        if (sets > max) warnings.push({ muscle, sets, issue: 'over_maximum' });
      }
      return warnings;
    }
  },

  {
    name: 'movement_balance',
    description: 'Push:Pull ratio should be 1:1 or 1:1.2 (slightly more pull)',
    check: (days) => {
      let push = 0, pull = 0;
      days.filter(d => !d.is_rest_day).forEach(day => {
        day.exercises.forEach(ex => {
          if (ex.movement_pattern.startsWith('push')) push += ex.target_sets;
          if (ex.movement_pattern.startsWith('pull')) pull += ex.target_sets;
        });
      });
      const ratio = push > 0 ? pull / push : 0;
      if (ratio < 0.8) return { violation: true, push, pull, issue: 'too_much_push' };
      if (ratio > 1.5) return { violation: true, push, pull, issue: 'too_much_pull' };
      return { violation: false, push, pull, ratio };
    }
  },

  {
    name: 'compound_before_isolation',
    description: 'Within each session, compound exercises must precede isolation',
    check: (session) => {
      let foundIsolation = false;
      for (const ex of session.exercises) {
        if (!ex.is_compound) { foundIsolation = true; }
        if (ex.is_compound && foundIsolation) {
          return { violation: true, exercise: ex.name };
        }
      }
      return { violation: false };
    }
  },

  {
    name: 'beginner_difficulty_cap',
    description: 'Beginners should not be assigned exercises with difficulty > 2',
    check: (session, level) => {
      if (level !== 'beginner') return { violation: false };
      const hard = session.exercises.filter(e => e.difficulty > 2);
      return hard.length > 0
        ? { violation: true, exercises: hard.map(e => e.name) }
        : { violation: false };
    }
  }

];
```

### 5.3 Session Duration Estimator

```javascript
function estimateSessionDuration(exercises, profile) {
  let totalSeconds = 0;

  exercises.forEach(ex => {
    const setsTime = ex.target_sets * ex.exercise.time_per_set_sec;
    const restTime = (ex.target_sets - 1) * ex.rest_sec;  // no rest after last set
    totalSeconds += setsTime + restTime;
  });

  // Add 5min warm-up + 3min transition overhead
  totalSeconds += (5 + 3) * 60;

  const estimatedMin = Math.ceil(totalSeconds / 60);

  return {
    estimated_min: estimatedMin,
    target_min: profile.session_duration_target,
    over_budget: estimatedMin > profile.session_duration_target * 1.2,
    under_budget: estimatedMin < profile.session_duration_target * 0.7,
  };
}
```

### 5.4 Deload Detection & Scheduling

```javascript
async function checkDeloadNeeded(userId, enrollmentId) {
  const enrollment = await getEnrollment(enrollmentId);
  const program = await getProgram(enrollment.program_id);

  // Check 1: Program-scheduled deload
  if (enrollment.current_week % program.deload_frequency_weeks === 0) {
    return { needed: true, reason: 'scheduled', week: enrollment.current_week };
  }

  // Check 2: Performance declining (3+ consecutive weeks of missed reps)
  const recentPerformance = await getPerformanceLast3Weeks(userId);
  const failureRate = recentPerformance.filter(s => !s.target_met).length / recentPerformance.length;

  if (failureRate >= 0.5) {
    return { needed: true, reason: 'performance_decline', failureRate };
  }

  // Check 3: Negative mood trend (poor/tired tags 4+ of last 7 sessions)
  const recentMoods = await getRecentMoodTags(userId, 7);
  const negativeMoods = recentMoods.filter(m => ['tired', 'poor'].includes(m)).length;

  if (negativeMoods >= 4) {
    return { needed: true, reason: 'fatigue_signals', negativeMoods };
  }

  return { needed: false };
}

function applyDeloadToWeek(scheduledWorkouts) {
  return scheduledWorkouts.map(sw => ({
    ...sw,
    routines: sw.routines.map(r => ({
      ...r,
      exercises: r.exercises.map(ex => ({
        ...ex,
        target_sets: Math.max(2, Math.floor(ex.target_sets * 0.6)),  // -40% volume
        target_weight_kg: ex.target_weight_kg * 0.8,                 // -20% intensity
      }))
    }))
  }));
}
```

---

## 6. Active Workout Flow

### 6.1 Session Lifecycle

```
USER TAPS "START WORKOUT"
  │
  ▼
CREATE workout_session record
  started_at = now()
  routine_id = selected routine
  status = 'in_progress'
  │
  ▼
LOAD session_exercises (from routine_exercises)
  For each exercise:
    - Fetch last_session_data (weight, reps from most recent session_set)
    - Pre-fill as "suggested" values
    - Load pinned coach_note from routine_exercises
    - Load last session_exercise note
  │
  ▼
FOR EACH SET (user logs):
  1. User enters weight + reps (or confirms pre-filled)
  2. User taps ✓ (complete set)
  3. INSERT session_sets record immediately (local SQLite write)
  4. Start rest timer
  5. Check for PR:
     → SELECT FROM personal_records WHERE user_id AND exercise_id AND pr_type
     → If new weight × reps > existing PR → flag is_pr = true
     → Show PR banner
     → INSERT/UPDATE personal_records (upsert)
  │
  ▼
USER TAPS "FINISH WORKOUT"
  │
  ▼
COMPUTE session summary:
  - duration_sec = completed_at - started_at
  - total_volume_kg = SUM(session_sets.volume_kg) for this session
  - total_sets = COUNT(session_sets)
  - pr_count = COUNT WHERE is_pr = true
  │
  ▼
UPDATE workout_session: is_completed = true, completed_at = now()
UPDATE scheduled_workout: status = 'completed', session_id = session.id
INSERT exercise_performance_history rows
UPDATE user_program_enrollment.current_week if week complete
CHECK achievements (background job)
ADD to sync_queue (if offline)
  │
  ▼
SHOW completion screen
```

### 6.2 PR Detection Logic

```javascript
async function checkAndRecordPR(userId, exerciseId, weightKg, repsCompleted, sessionSetId) {
  // Calculate estimated 1RM using Epley formula
  const estimated1rm = weightKg * (1 + repsCompleted / 30);

  // Determine PR type based on reps
  const prTypeMap = { 1: '1rm', 3: '3rm', 5: '5rm', 10: '10rm' };
  const prType = prTypeMap[repsCompleted] || null;

  const results = [];

  // Check rep-specific PR
  if (prType) {
    const existing = await getPR(userId, exerciseId, prType);
    if (!existing || weightKg > existing.weight_kg) {
      results.push(await upsertPR({
        userId, exerciseId, prType,
        weight_kg: weightKg,
        reps: repsCompleted,
        estimated_1rm: estimated1rm,
        session_set_id: sessionSetId,
        previous_weight_kg: existing?.weight_kg,
      }));
    }
  }

  // Always check estimated 1RM PR
  const existing1rm = await getPR(userId, exerciseId, '1rm');
  if (!existing1rm || estimated1rm > existing1rm.estimated_1rm) {
    results.push(await upsertPR({
      userId, exerciseId, prType: '1rm',
      estimated_1rm: estimated1rm,
      weight_kg: weightKg,
      reps: repsCompleted,
      session_set_id: sessionSetId,
    }));
  }

  return results;
}
```

---

## 7. Progressive Overload Engine

### 7.1 Post-Session Analysis

Runs after every completed session to update `exercise_performance_history` and generate next-session recommendations.

```javascript
async function analyzeSessionPerformance(sessionId) {
  const session = await getSessionWithSets(sessionId);

  for (const sessionEx of session.exercises) {
    const history = await getExerciseHistory(session.user_id, sessionEx.exercise_id, { limit: 5 });
    const latest = history[0]; // this session
    const previous = history[1]; // last session

    // Count successful sets (hit target reps at planned weight)
    const plannedReps = sessionEx.planned_reps;
    const plannedWeight = sessionEx.planned_weight_kg;
    const workingSets = sessionEx.sets.filter(s => s.set_type === 'working');
    const successfulSets = workingSets.filter(s =>
      s.reps_completed >= plannedReps && s.weight_kg >= plannedWeight
    );

    const targetMet = successfulSets.length === workingSets.length;
    const allSetsFailed = successfulSets.length === 0;

    // Determine consecutive failure count
    let consecutiveFailures = allSetsFailed
      ? (previous?.consecutive_failures || 0) + 1
      : 0;

    // Generate recommendation
    let recommendation = null;

    if (targetMet) {
      // Progressive overload: increase weight
      recommendation = {
        type: 'increase_weight',
        amount_kg: sessionEx.exercise.muscles_primary.includes('legs') ||
                   sessionEx.exercise.movement_pattern === 'hinge' ? 2.5 : 1.25,
        message: `Hit all sets at ${plannedWeight}kg — increase to ${plannedWeight + (isLowerBody ? 2.5 : 1.25)}kg next session.`
      };
    } else if (consecutiveFailures >= 2) {
      // Stalling: try adding a rep before adding weight, or deload
      recommendation = {
        type: consecutiveFailures >= 3 ? 'deload_exercise' : 'hold_weight',
        amount_kg: consecutiveFailures >= 3 ? -(plannedWeight * 0.1) : 0,
        message: consecutiveFailures >= 3
          ? `Failed ${consecutiveFailures} sessions in a row. Deload to ${(plannedWeight * 0.9).toFixed(1)}kg.`
          : `Missed reps again. Hold weight and focus on form this session.`
      };
    } else {
      recommendation = {
        type: 'hold_weight',
        amount_kg: 0,
        message: `Missed some reps this session. Keep the same weight next time.`
      };
    }

    // Save to history
    await upsertPerformanceHistory({
      user_id: session.user_id,
      exercise_id: sessionEx.exercise_id,
      session_id: sessionId,
      performed_at: session.started_at,
      best_weight_kg: Math.max(...workingSets.map(s => s.weight_kg)),
      best_reps: Math.max(...workingSets.map(s => s.reps_completed)),
      estimated_1rm: estimateOneRepMax(bestWeight, bestReps),
      total_sets: workingSets.length,
      total_volume_kg: workingSets.reduce((sum, s) => sum + s.volume_kg, 0),
      target_met: targetMet,
      consecutive_failures: consecutiveFailures,
      recommendation: JSON.stringify(recommendation),
    });
  }
}
```

### 7.2 Weight Suggestion at Session Start

```javascript
async function getSuggestedWeight(userId, exerciseId) {
  const history = await getExerciseHistory(userId, exerciseId, { limit: 1 });
  if (!history.length) return null;  // New exercise — no suggestion

  const last = history[0];
  const rec = JSON.parse(last.recommendation || '{}');

  return {
    suggested_weight_kg: last.best_weight_kg + (rec.amount_kg || 0),
    suggested_reps: last.planned_reps,   // keep same reps
    basis: rec.type,
    message: rec.message,
  };
}
```

---

## 8. Note Taking System

### 8.1 Note Hierarchy

```
Workout Session
  │
  ├── Session Note (mood_tag + free text, up to 2000 chars)
  │
  ├── Exercise 1
  │     ├── Exercise Note (form cues, observations, up to 500 chars)
  │     │     └── [is_pinned = true → shows as coaching cue next session]
  │     │
  │     ├── Set 1 Note (up to 150 chars)
  │     ├── Set 2 Note
  │     └── Set 3 Note
  │
  └── Exercise 2
        └── ...
```

### 8.2 Pinned Coaching Cue Logic

```javascript
async function loadExerciseCoachingCue(userId, exerciseId, routineId) {
  // Priority 1: User's own pinned note for this exercise (most recent)
  const userPin = await db.notes.findOne({
    user_id: userId,
    is_pinned: true,
    is_coaching_cue: true,
    // join to session_exercise → exercise_id
    exercise_id: exerciseId,
    order: { created_at: 'desc' }
  });
  if (userPin) return userPin;

  // Priority 2: Coach note on the routine_exercise (set by trainer or template)
  const routineNote = await db.routine_exercises.findOne({
    routine_id: routineId,
    exercise_id: exerciseId,
    coach_note: { not: null }
  });
  if (routineNote) return { body: routineNote.coach_note, source: 'routine' };

  // Priority 3: System form cues from exercise library
  const exercise = await db.exercises.findById(exerciseId);
  if (exercise.form_cues?.length) {
    return { body: exercise.form_cues[0], source: 'system' };
  }

  return null;
}
```

### 8.3 Notes Full-Text Search

```sql
-- Search all notes for a user
SELECT
  n.id,
  n.note_level,
  n.body,
  n.mood_tag,
  n.is_pinned,
  n.created_at,
  ws.started_at AS session_date,
  r.name AS routine_name,
  e.name AS exercise_name,
  ts_headline('english', n.body, query, 'MaxWords=15, MinWords=5') AS excerpt
FROM notes n
LEFT JOIN workout_sessions ws ON ws.id = n.session_id
LEFT JOIN routines r ON r.id = ws.routine_id
LEFT JOIN session_exercises se ON se.id = n.session_exercise_id
LEFT JOIN exercises e ON e.id = se.exercise_id
CROSS JOIN plainto_tsquery('english', $1) query
WHERE n.user_id = $2
  AND n.search_vector @@ query
ORDER BY ts_rank(n.search_vector, query) DESC, n.created_at DESC
LIMIT 50;
```

---

## 9. Analytics & Progress Engine

### 9.1 Weekly Volume Per Muscle

```sql
SELECT
  e.muscles_primary[1] AS muscle_group,   -- primary muscle
  SUM(ss.reps_completed) AS total_reps,
  COUNT(ss.id) AS total_sets,
  SUM(ss.volume_kg) AS total_volume_kg,
  DATE_TRUNC('week', ws.started_at) AS week_start
FROM session_sets ss
JOIN session_exercises se ON se.id = ss.session_exercise_id
JOIN workout_sessions ws ON ws.id = se.session_id
JOIN exercises e ON e.id = se.exercise_id
WHERE ws.user_id = $1
  AND ws.started_at >= NOW() - INTERVAL '12 weeks'
  AND ss.set_type = 'working'
GROUP BY muscle_group, week_start
ORDER BY week_start DESC, total_sets DESC;
```

### 9.2 Lift Progression Chart Data

```sql
SELECT
  eph.performed_at,
  eph.best_weight_kg,
  eph.best_reps,
  eph.estimated_1rm,
  eph.total_volume_kg
FROM exercise_performance_history eph
WHERE eph.user_id = $1
  AND eph.exercise_id = $2
  AND eph.performed_at >= $3   -- start date
ORDER BY eph.performed_at ASC;
```

### 9.3 Adherence Rate Calculation

```sql
SELECT
  COUNT(*) FILTER (WHERE status = 'completed') AS completed,
  COUNT(*) FILTER (WHERE status IN ('planned','completed','skipped')) AS planned,
  ROUND(
    COUNT(*) FILTER (WHERE status = 'completed')::numeric /
    NULLIF(COUNT(*) FILTER (WHERE status IN ('planned','completed','skipped')), 0),
    3
  ) AS adherence_rate
FROM scheduled_workouts
WHERE user_id = $1
  AND scheduled_date >= NOW() - INTERVAL '4 weeks'
  AND is_rest_day = false;
```

### 9.4 Mood Trend Analysis

```sql
SELECT
  mood_tag,
  COUNT(*) AS count,
  ROUND(COUNT(*)::numeric / SUM(COUNT(*)) OVER (), 3) AS proportion
FROM workout_sessions
WHERE user_id = $1
  AND started_at >= NOW() - INTERVAL '4 weeks'
  AND mood_tag IS NOT NULL
GROUP BY mood_tag
ORDER BY count DESC;
```

---

## 10. Adaptive Logic & Edge Cases

### 10.1 Missed Session Handling

```javascript
async function handleMissedSession(userId, scheduledWorkoutId) {
  const sw = await getScheduledWorkout(scheduledWorkoutId);
  if (sw.status !== 'planned' || sw.scheduled_date >= today()) return;

  // Offer options to user
  return {
    options: [
      { action: 'mark_rest', label: 'Treat as rest day' },
      { action: 'reschedule', label: 'Move to next available day' },
      { action: 'skip', label: 'Skip and continue program' },
    ],
    context: {
      routine_name: sw.routine.name,
      original_date: sw.scheduled_date,
      days_missed: daysBetween(sw.scheduled_date, today()),
    }
  };
}

async function rescheduleSession(scheduledWorkoutId, newDate) {
  // Check new date has no conflict
  const conflict = await getScheduledWorkout(userId, newDate);
  if (conflict && !conflict.is_rest_day) {
    throw new Error('CONFLICT: Another session is scheduled on this date.');
  }

  await updateScheduledWorkout(scheduledWorkoutId, {
    scheduled_date: newDate,
    status: 'rescheduled',
  });

  // Re-check fatigue constraints for surrounding days
  await validateWeekConstraints(userId, getWeekStart(newDate));
}
```

### 10.2 Unplanned Workout Detection

```javascript
async function handleUnplannedWorkout(userId, sessionId) {
  const session = await getSession(sessionId);

  // Recalculate muscle fatigue for the week
  const weekStart = getWeekStart(session.started_at);
  const weekSessions = await getSessionsForWeek(userId, weekStart);

  // Update muscle volume counts
  const muscleVolume = computeWeeklyMuscleVolume(weekSessions);

  // Check next planned session for conflicts
  const nextPlanned = await getNextPlannedSession(userId);
  if (nextPlanned) {
    const nextMuscles = getMuscleGroups(nextPlanned.routine);
    const fatiguedMuscles = Object.entries(muscleVolume)
      .filter(([m, sets]) => nextMuscles.includes(m))
      .map(([m]) => m);

    if (fatiguedMuscles.length > 0) {
      return {
        warning: true,
        message: `You've added extra volume to: ${fatiguedMuscles.join(', ')}. Consider adjusting tomorrow's session.`,
        affected_muscles: fatiguedMuscles,
      };
    }
  }
}
```

### 10.3 Client Type Overrides

These modifiers adjust the base exercise selection and volume rules per special client type:

```javascript
const clientTypeOverrides = {

  older_adult: {
    // Users 50+ or self-identified
    max_fatigue_cost: 3,            // exclude heavy compounds (deadlift, heavy squat)
    preferred_equipment: ['machine', 'cable', 'dumbbell'],  // joint-friendly
    max_days_consecutive: 2,        // force rest day after 2 training days
    rest_sec_multiplier: 1.5,       // longer rest periods
    volume_multiplier: 0.8,         // 20% less volume
  },

  post_injury: {
    // Activated when user reports injury in profile
    exclude_movements: (injuries) => getExcludedMovements(injuries),  // Section 4.3
    difficulty_cap: 3,
    avoid_high_fatigue: true,
    show_form_cues_always: true,    // always show coaching notes
  },

  athlete_in_season: {
    // High performance but primary sport is priority
    max_fatigue_cost: 3,            // protect CNS for sport
    volume_multiplier: 0.6,         // 40% less gym volume
    preferred_patterns: ['squat', 'hinge', 'push_horizontal', 'pull_horizontal'],
    avoid_patterns: ['isolation'],  // no curls/laterals
    session_duration_cap: 45,       // keep sessions short
  },

  absolute_beginner: {
    // First 4 weeks override
    max_difficulty: 2,
    max_skill_requirement: 2,
    is_compound_only: true,         // no isolation for first 4 weeks
    max_exercises_per_session: 5,
    max_sets_per_exercise: 3,
    days_per_week_cap: 3,
  },

};
```

### 10.4 Negative Signal Detection (NLP-lite)

Scans session notes for fatigue/injury signals without full ML:

```javascript
const fatigueSIgnals = ['exhausted', 'tired', 'drained', 'worn out', 'dead', 'fatigued'];
const injurySignals = ['pain', 'hurt', 'ache', 'sore', 'strain', 'tweak', 'injury', 'sharp'];
const positiveSignals = ['great', 'strong', 'crushed', 'amazing', 'felt good', 'pb', 'pr'];

function analyzeNoteSignals(noteBody) {
  const lower = noteBody.toLowerCase();
  return {
    fatigue: fatigueSIgnals.some(s => lower.includes(s)),
    injury: injurySignals.some(s => lower.includes(s)),
    positive: positiveSignals.some(s => lower.includes(s)),
  };
}

async function checkForInterventionNeeded(userId) {
  const recentNotes = await getRecentSessionNotes(userId, 7);
  const signals = recentNotes.map(n => analyzeNoteSignals(n.body));

  const fatigueDays = signals.filter(s => s.fatigue).length;
  const injuryDays = signals.filter(s => s.injury).length;
  const negativeMoods = await getRecentMoodTags(userId, 7);
  const negativeCount = negativeMoods.filter(m => ['tired', 'poor'].includes(m)).length;

  if (injuryDays >= 2) {
    return { intervention: 'injury_check', urgency: 'high',
             message: 'Pain or discomfort mentioned in recent sessions. Consider rest or seeing a professional.' };
  }
  if (fatigueDays >= 4 || negativeCount >= 4) {
    return { intervention: 'deload_suggestion', urgency: 'medium',
             message: 'Looks like you might be overreaching. A deload week is recommended.' };
  }
  return null;
}
```

---

## 11. API Endpoints Reference

### Authentication
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/auth/register` | Create account |
| `POST` | `/auth/login` | Get JWT token |
| `POST` | `/auth/refresh` | Refresh token |
| `DELETE` | `/auth/logout` | Invalidate session |

### User & Profile
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/users/me` | Get current user + profile |
| `PATCH` | `/users/me/profile` | Update profile fields |
| `GET` | `/users/me/stats` | Dashboard stats (streak, PRs, sessions) |

### Exercises
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/exercises` | List with filters (`?muscle=chest&level=beginner`) |
| `GET` | `/exercises/:id` | Exercise detail + user's history for it |
| `POST` | `/exercises` | Create custom exercise |
| `GET` | `/exercises/:id/history` | User's performance history for an exercise |

### Routines
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/routines` | User's routines |
| `POST` | `/routines` | Create routine |
| `GET` | `/routines/:id` | Routine detail with exercises |
| `PATCH` | `/routines/:id` | Update routine |
| `DELETE` | `/routines/:id` | Delete routine |
| `POST` | `/routines/:id/exercises` | Add exercise to routine |
| `PATCH` | `/routines/:id/exercises/:exId` | Update exercise config |
| `DELETE` | `/routines/:id/exercises/:exId` | Remove exercise |

### Programs & Planning
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/programs` | Browse system programs |
| `POST` | `/programs/:id/enroll` | Enroll in a program |
| `GET` | `/plan/week` | Get this week's scheduled workouts |
| `GET` | `/plan/week?date=2026-04-07` | Any specific week |
| `POST` | `/plan/schedule` | Manually schedule a workout |
| `PATCH` | `/plan/schedule/:id` | Update scheduled workout |
| `GET` | `/plan/suggest` | Get program recommendation for user |

### Sessions
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/sessions` | Start a new session |
| `GET` | `/sessions` | List past sessions |
| `GET` | `/sessions/:id` | Session detail |
| `PATCH` | `/sessions/:id` | Update session (complete, add note) |
| `POST` | `/sessions/:id/exercises` | Add exercise to session |
| `POST` | `/sessions/:id/exercises/:exId/sets` | Log a set |
| `PATCH` | `/sessions/:id/exercises/:exId/sets/:setId` | Update a set |

### Progress & Analytics
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/progress/prs` | All personal records |
| `GET` | `/progress/prs/:exerciseId` | PR history for one exercise |
| `GET` | `/progress/volume` | Weekly volume by muscle group |
| `GET` | `/progress/lifts/:exerciseId` | Lift progression chart data |
| `GET` | `/progress/body` | Body weight + measurement history |

### Notes
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/notes` | All notes (`?level=session&exercise_id=...`) |
| `POST` | `/notes` | Create note |
| `PATCH` | `/notes/:id` | Update / pin note |
| `DELETE` | `/notes/:id` | Delete note |
| `GET` | `/notes/search?q=...` | Full-text search |

### Sync
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/sync` | Bulk push local changes (batch upsert) |
| `GET` | `/sync/pull?since=...` | Pull server changes since timestamp |

---

## 12. Data Flow Diagrams

### 12.1 Onboarding → First Week Plan

```
User Input (goal, level, days, equipment)
  │
  ▼
selectProgram(profile)  →  programs table
  │
  ▼
Load program_weeks[1] → program_days
  │
  ▼
For each program_day:
  Load routine → routine_exercises
  Filter exercises (equipment + injury exclusions)
  Sort (compound first)
  Estimate duration
  │
  ▼
INSERT scheduled_workouts (7 rows, week 1)
INSERT user_program_enrollments
  │
  ▼
Validate constraints (fatigue gaps, push:pull, volume)
  │
  ├── PASS → Show plan to user
  └── FAIL → Auto-adjust (swap rest days, substitute exercises) → Retry
```

### 12.2 Active Session → PR Detection → History Update

```
User taps ✓ on set
  │
  ▼
INSERT session_sets (local SQLite, immediate)
  │
  ▼
computeEstimated1RM(weight, reps)  [Epley formula]
  │
  ▼
Compare vs personal_records
  │
  ├── New PR? → UPDATE personal_records
  │              SET is_pr = true on session_set
  │              Show PR banner in UI
  │
  └── Not PR → Continue
  │
  ▼
User taps FINISH
  │
  ▼
Compute session summary (volume, duration, PRs)
UPDATE workout_session (completed)
UPDATE scheduled_workout (status = 'completed')
  │
  ▼
INSERT exercise_performance_history (one row per exercise)
analyzeSessionPerformance() → generate recommendations
  │
  ▼
Check achievements (background)
Check deload needed (background)
checkForInterventionNeeded (scan notes, mood)
  │
  ▼
Add all changes to sync_queue
  │
  ▼
(when online) POST /sync → backend persists to PostgreSQL
```

### 12.3 Next Session Weight Suggestion

```
User opens scheduled workout
  │
  ▼
For each exercise in routine:
  getSuggestedWeight(userId, exerciseId)
    │
    ▼
    Query exercise_performance_history
    (last session for this exercise)
      │
      ├── No history → show placeholder "Enter weight"
      │
      └── History found:
            recommendation.type == 'increase_weight'
              → suggest last_weight + increment
            recommendation.type == 'hold_weight'
              → suggest last_weight (same)
            recommendation.type == 'deload_exercise'
              → suggest last_weight × 0.9
  │
  ▼
Pre-fill weight/reps inputs in active workout UI
Show recommendation message as subtitle
```

---

*Last updated: April 2026 · Version 1.0 · Personal Gym App Technical Docs*
