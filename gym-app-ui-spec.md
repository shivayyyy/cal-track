# 📱 Personal Gym App — UI Specification

> Screen-by-screen UI design guide for every section of the app.
> Design language: **Dark-first, high-contrast, utilitarian-sport** — built for the gym floor.

---

## Design System

### Color Palette

| Token | Hex | Usage |
|---|---|---|
| `--bg-primary` | `#0D0D0D` | Main background |
| `--bg-card` | `#1A1A1A` | Cards, sheets |
| `--bg-elevated` | `#242424` | Inputs, modals |
| `--accent-blue` | `#3B82F6` | Primary CTA, active states |
| `--accent-green` | `#22C55E` | PRs, success, completion |
| `--accent-orange` | `#F97316` | Warnings, deload, RPE high |
| `--accent-red` | `#EF4444` | Destructive, failure |
| `--text-primary` | `#F5F5F5` | Headings, primary labels |
| `--text-secondary` | `#9CA3AF` | Subtext, metadata |
| `--text-muted` | `#4B5563` | Placeholders, disabled |
| `--border` | `#2A2A2A` | Dividers, card borders |

### Typography

| Role | Font | Size | Weight |
|---|---|---|---|
| Display (PR, big numbers) | `Barlow Condensed` | 48–72pt | 800 |
| Section Headers | `Barlow Condensed` | 28–36pt | 700 |
| Card Titles | `Barlow` | 18–20pt | 600 |
| Body / Labels | `Barlow` | 14–16pt | 400 |
| Metadata / Micro | `Barlow` | 11–12pt | 400 |
| Numbers / Stats | `JetBrains Mono` | varies | 500 |

### Spacing Scale (8pt grid)

`4 / 8 / 12 / 16 / 24 / 32 / 48 / 64`

### Corner Radii

| Element | Radius |
|---|---|
| Cards | `16px` |
| Buttons (primary) | `12px` |
| Buttons (pill/tag) | `999px` |
| Inputs | `10px` |
| Bottom sheets | `24px` top |

### Iconography

- Library: **Phosphor Icons** (bold weight)
- Size: 20px inline, 24px standalone, 28px tab bar
- Color: matches context (`--text-secondary` default, `--accent-blue` active)

---

## Navigation Structure

```
Bottom Tab Bar (5 tabs):
  🏠 Home          → Dashboard / Today screen
  💪 Workout       → Active workout + history
  📊 Progress      → Charts, PRs, body stats
  📅 Plan          → Program + weekly planner
  👤 Profile       → Settings, goals, export
```

Bottom tab bar specs:
- Height: 80px (including safe area)
- Background: `--bg-card` with `1px` top border `--border`
- Active tab: icon + label in `--accent-blue`, filled icon variant
- Inactive tab: icon only in `--text-muted`
- Badge support on Workout tab (shows active session indicator)

---

## 1. Onboarding Flow

### 1.1 Splash Screen

```
┌─────────────────────────┐
│                         │
│                         │
│         🏋️              │
│   IRON LOG              │  ← App name, Barlow Condensed 52pt
│                         │
│   [loading bar]         │
└─────────────────────────┘
```

- Full-screen dark background `#0D0D0D`
- Logo animates in with a vertical slide-up + fade (300ms)
- Tagline fades in 400ms later: *"Train smarter. Get stronger."*
- Auto-advances to Welcome screen after 1.5s

---

### 1.2 Welcome / Sign-In

```
┌─────────────────────────┐
│  [background: subtle    │
│   animated grid lines]  │
│                         │
│   IRON LOG              │
│   Your gym. Tracked.    │
│                         │
│  ┌───────────────────┐  │
│  │  Continue with    │  │  ← Apple / Google sign-in buttons
│  │  Apple            │  │
│  └───────────────────┘  │
│  ┌───────────────────┐  │
│  │  Continue with    │  │
│  │  Google           │  │
│  └───────────────────┘  │
│                         │
│  ── or ──               │
│  [Email & Password]     │
│  [Sign In]  [Register]  │
└─────────────────────────┘
```

**Components:**
- Animated background: subtle moving grid pattern (CSS/canvas, very low opacity `0.06`)
- Sign-in buttons: full-width, `--bg-elevated`, icon + label centered, 52px height
- Email input: `--bg-elevated`, 14pt placeholder in `--text-muted`
- Primary CTA: `--accent-blue` fill, full-width, 52px, 12px radius

---

### 1.3 Onboarding Steps (4-step wizard)

**Progress indicator:** horizontal segmented bar at top, 4 segments, active = `--accent-blue`

**Step 1 — Goal**
```
What's your primary goal?

  ┌──────────┐  ┌──────────┐
  │ 💪        │  │ 🔥        │
  │ Build     │  │ Lose     │
  │ Strength  │  │ Weight   │
  └──────────┘  └──────────┘

  ┌──────────┐  ┌──────────┐
  │ 📈        │  │ ⚡        │
  │ Build     │  │ General  │
  │ Muscle    │  │ Fitness  │
  └──────────┘  └──────────┘
```

- 2×2 grid of tappable cards
- Selected state: `--accent-blue` border (2px) + `rgba(59,130,246,0.12)` fill
- Each card: icon (40px) + label centered, `--bg-card`, 16px radius, 120×120px

**Step 2 — Experience Level**
- 3 options in a vertical list: Beginner / Intermediate / Advanced
- Each shows description text when selected
- Selected: left `--accent-blue` bar + highlight fill

**Step 3 — Training Frequency**
- Horizontal slider: 2 – 6 days/week
- Below slider: auto-suggests a program name (e.g., "We recommend StrongLifts 5×5")
- Program card preview appears with name, days/week, duration

**Step 4 — Equipment**
- Multi-select pill chips: `Full Gym` / `Home Gym` / `Dumbbells Only` / `Bodyweight`
- Selected chips: `--accent-blue` fill, white text
- Unselected: `--bg-elevated` fill, `--text-secondary`

**Final CTA:** `Let's Go →` button, full-width, `--accent-blue`

---

## 2. Home / Dashboard Screen

```
┌─────────────────────────────┐
│  Good morning, Alex  🔔     │  ← greeting + notification bell
│  Saturday, Apr 11           │
├─────────────────────────────┤
│  ┌───────────────────────┐  │
│  │  TODAY'S WORKOUT      │  │  ← Today card
│  │  Push Day A           │  │
│  │  6 exercises · ~55min │  │
│  │  [Start Workout →]    │  │
│  └───────────────────────┘  │
│                             │
│  THIS WEEK                  │
│  ████████░░░░  3/5 days     │  ← weekly progress bar
│                             │
│  ┌──────┐ ┌──────┐ ┌──────┐│
│  │ 🔥   │ │ 📦   │ │ ⚡   ││  ← stat cards
│  │  12  │ │ 8,430│ │  4   ││
│  │streak│ │  kg  │ │ PRs  ││
│  └──────┘ └──────┘ └──────┘│
│                             │
│  RECENT ACTIVITY            │
│  ┌───────────────────────┐  │
│  │ Push Day A  · Mon     │  │
│  │ 5 exercises · 48 min  │  │
│  └───────────────────────┘  │
│  ┌───────────────────────┐  │
│  │ Pull Day B  · Sat     │  │
│  │ 6 exercises · 52 min  │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

**Components:**

- **Today Card:** `--bg-card`, 16px radius, `--accent-blue` left border (4px), `Start Workout` button in blue
- **Weekly Bar:** 7 small circles (Mon–Sun), filled = trained, today = outlined blue ring
- **Stat Cards:** 3-column row, `--bg-card`, large number in `JetBrains Mono` 28pt, label below in `--text-secondary`
- **Recent Activity Cards:** `--bg-card`, exercise count + duration as subtext, tap to open session detail
- **Empty state (no workout today):** "Rest day. Recovery is part of the plan." with a stretch icon

---

## 3. Workout Section

### 3.1 Workout List / History

```
┌─────────────────────────────┐
│  WORKOUTS          [+ New]  │
├─────────────────────────────┤
│  [My Routines] [History]    │  ← segmented control
├─────────────────────────────┤
│  ROUTINES                   │
│  ┌───────────────────────┐  │
│  │ Push Day A            │  │
│  │ Bench · OHP · Flies   │  │
│  │ 6 exercises           │  │
│  │              [Start]  │  │
│  └───────────────────────┘  │
│  ┌───────────────────────┐  │
│  │ Pull Day B            │  │
│  │ Rows · Pullups · Curl │  │
│  │ 5 exercises           │  │
│  │              [Start]  │  │
│  └───────────────────────┘  │
│                             │
│  [+ Create New Routine]     │
└─────────────────────────────┘
```

- Segmented control: 2 tabs (`My Routines` / `History`), pill style
- Routine cards: `--bg-card`, exercise preview in `--text-secondary`, `Start` button (blue, small)
- Long-press on card: context menu → Edit / Duplicate / Delete
- Swipe left: reveals Delete action (red)
- `+ Create New Routine` button: dashed border, centered, `--text-secondary`

---

### 3.2 Workout Builder

```
┌─────────────────────────────┐
│  ← New Routine       [Save] │
├─────────────────────────────┤
│  Routine Name               │
│  ┌───────────────────────┐  │
│  │ Push Day A            │  │
│  └───────────────────────┘  │
│                             │
│  EXERCISES                  │
│  ┌───────────────────────┐  │
│  │ ⠿ Bench Press         │  │  ← drag handle
│  │   3 sets · 8 reps     │  │
│  │   Rest: 90s     [···] │  │
│  └───────────────────────┘  │
│  ┌───────────────────────┐  │
│  │ ⠿ Overhead Press      │  │
│  │   3 sets · 8 reps     │  │
│  │   Rest: 90s     [···] │  │
│  └───────────────────────┘  │
│                             │
│  [+ Add Exercise]           │
└─────────────────────────────┘
```

- Drag handle (⠿) on left: reorder exercises via long-press + drag
- Tap exercise row: expand inline to edit sets/reps/rest
- `[···]` menu: Edit / Superset / Remove
- `+ Add Exercise`: opens Exercise Picker bottom sheet
- Inline set editor:
  ```
  Sets: [─────●──] 3      ← stepper or slider
  Reps: [─────●──] 8
  Rest: 60s / 90s / 2min / Custom
  ```

---

### 3.3 Exercise Picker (Bottom Sheet)

```
┌─────────────────────────────┐
│  ╭──────────────────────╮   │  ← drag handle
│  Add Exercise               │
│  ┌───────────────────────┐  │
│  │ 🔍  Search exercises  │  │
│  └───────────────────────┘  │
│                             │
│  [All] [Chest] [Back] [Legs]│  ← filter chips, scrollable
│  [Shoulders] [Arms] [Core]  │
│                             │
│  Bench Press                │
│  Chest · Barbell · Int      │
│  ───────────────────────    │
│  Incline Bench Press        │
│  Chest · Barbell · Adv      │
│  ───────────────────────    │
│  Dumbbell Fly               │
│  Chest · Dumbbell · Beg     │
└─────────────────────────────┘
```

- Sheet height: 75% of screen, draggable
- Search bar auto-focused on open
- Filter chips: horizontal scroll, pill style
- Each exercise row: name (16pt bold) + muscle/equipment/difficulty (12pt `--text-secondary`)
- Tap row: adds to routine with default 3×8 and returns

---

### 3.4 Active Workout Mode

```
┌─────────────────────────────┐
│  Push Day A      00:23:14   │  ← session timer
│  [Finish]                   │
├─────────────────────────────┤
│  Exercise 2 of 6            │
│                             │
│  BENCH PRESS                │  ← large exercise name
│  Barbell · Chest            │
│                             │
│  SET  PREV    WEIGHT  REPS  │
│  ─────────────────────────  │
│   1   60kg   [  60 ] [ 8 ] ✓│  ← tap ✓ to complete
│   2   60kg   [  60 ] [ 8 ]  │
│   3   60kg   [  60 ] [ 8 ]  │
│  [+ Add Set]                │
│                             │
│  📝 Form cue: "Retract      │
│  scapula before unracking"  │  ← pinned note
│                             │
│  ─── REST TIMER ───         │
│       01:23                 │  ← countdown ring
│  [Skip]           [+30s]    │
├─────────────────────────────┤
│  ← Prev     Next Exercise → │
└─────────────────────────────┘
```

**Components:**

- **Header:** workout name + live timer (MM:SS:HH), `Finish` button top-right (tapping opens confirmation sheet)
- **Exercise Name:** `Barlow Condensed` 36pt, all-caps, `--text-primary`
- **Set Table:**
  - `PREV` column: last session's value in `--text-muted`
  - `WEIGHT` / `REPS`: tappable number fields — tap opens numeric keypad
  - Checkmark (✓): tapping logs the set and triggers micro-animation (green flash + checkmark fill)
  - Completed rows: green left bar, text dims slightly
- **Rest Timer:** circular progress ring, large countdown in `JetBrains Mono` 48pt, Skip + +30s buttons
- **Note pill:** truncated at 2 lines, tap to expand / edit
- **Previous / Next arrows:** bottom bar, full-width tap zones
- **PR Banner:** when a PR is detected mid-set → full-width banner animates in from top: `🏆 NEW PR — Bench Press 65kg × 5`

---

### 3.5 Workout Complete Screen

```
┌─────────────────────────────┐
│         🏆                  │
│   WORKOUT COMPLETE          │
│   Push Day A                │
│                             │
│  ┌──────┐ ┌──────┐ ┌──────┐│
│  │ 48   │ │ 9,240│ │  2   ││
│  │ min  │ │  kg  │ │ PRs  ││
│  └──────┘ └──────┘ └──────┘│
│                             │
│  NEW PRs                    │
│  🏅 Bench Press 5RM — 65kg  │
│  🏅 OHP 3RM — 52.5kg        │
│                             │
│  SESSION NOTE               │
│  ┌───────────────────────┐  │
│  │ How did it feel?      │  │
│  │                       │  │
│  └───────────────────────┘  │
│  😁  🙂  😐  😴  😩         │  ← mood selector
│                             │
│  [Share]        [Done →]    │
└─────────────────────────────┘
```

- Confetti animation on arrival (1.5s burst)
- Stats row: same 3-card style as dashboard
- PR list: `--accent-green` medal emoji + exercise name + value
- Session note field: open text, keyboard-avoiding scroll
- Mood row: 5 emoji options, tap to select (selected: circular highlight)
- Share button: generates a branded summary card image

---

## 4. Exercise Library Screen

```
┌─────────────────────────────┐
│  EXERCISE LIBRARY   [🔍]    │
├─────────────────────────────┤
│  ┌───────────────────────┐  │
│  │ 🔍  Search...         │  │
│  └───────────────────────┘  │
│                             │
│  MUSCLE GROUPS              │
│  ┌──────┐ ┌──────┐ ┌──────┐│
│  │ 💪   │ │ 🔙   │ │ 🦵   ││
│  │Chest │ │ Back │ │ Legs ││
│  └──────┘ └──────┘ └──────┘│
│  ┌──────┐ ┌──────┐ ┌──────┐│
│  │ 🔺   │ │ 💪   │ │ ⬛   ││
│  │Shldrs│ │ Arms │ │ Core ││
│  └──────┘ └──────┘ └──────┘│
│                             │
│  ALL EXERCISES (312)        │
│  ┌───────────────────────┐  │
│  │ Bench Press           │  │
│  │ Chest · Barbell       │  │
│  │ ★★★☆☆ Intermediate   │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

### Exercise Detail Screen

```
┌─────────────────────────────┐
│  ←   Bench Press       [+]  │  ← + adds to current routine
├─────────────────────────────┤
│  [Illustration/GIF]         │  ← muscle diagram highlight
│                             │
│  PRIMARY    Pectoralis Maj. │
│  SECONDARY  Triceps, Front  │
│             Delts           │
│                             │
│  Equipment  Barbell, Rack   │
│  Level      Intermediate    │
│                             │
│  HOW TO                     │
│  1. Set the bar at shoulder │
│     height and grip         │
│     shoulder-width apart... │
│                             │
│  MY STATS                   │
│  Best: 65kg × 5  (3 weeks)  │
│  [View full history →]      │
└─────────────────────────────┘
```

---

## 5. Progress Screen

### 5.1 Progress Overview

```
┌─────────────────────────────┐
│  PROGRESS                   │
│  [Lifts] [Body] [Volume]    │  ← segmented tabs
├─────────────────────────────┤
│  PERSONAL RECORDS           │
│  ┌───────────────────────┐  │
│  │ Bench Press           │  │
│  │ 65 kg                 │  │  ← JetBrains Mono, 32pt
│  │ +5kg since last month │  │
│  └───────────────────────┘  │
│                             │
│  LIFT PROGRESSION           │
│  Bench Press   [Change ▾]   │
│  ┌───────────────────────┐  │
│  │  [line chart]         │  │
│  │                    ╱  │  │
│  │               ╱──╱    │  │
│  │          ╱───╱        │  │
│  └───────────────────────┘  │
│  [1M] [3M] [6M] [1Y] [All] │  ← time range selector
│                             │
│  ALL PRs →                  │
│  Squat      120kg  ↑ +10kg  │
│  Deadlift   150kg  ↑ +15kg  │
│  OHP         55kg  ↑ +5kg   │
└─────────────────────────────┘
```

**Chart specs:**
- Background: `--bg-card`
- Line: `--accent-blue`, 2px stroke, smooth curve
- Dots: 6px filled, white stroke 1px
- Grid lines: `--border`, very faint
- Tooltip on press: dark pill showing date + value

---

### 5.2 Body Tab

```
┌─────────────────────────────┐
│  BODY STATS                 │
├─────────────────────────────┤
│  WEIGHT                     │
│  ┌───────────────────────┐  │
│  │ 78.4 kg               │  │
│  │ [weight chart]        │  │
│  └───────────────────────┘  │
│  [Log Weight +]             │
│                             │
│  MEASUREMENTS               │
│  Chest     102cm   Apr 1    │
│  Waist      82cm   Apr 1    │
│  Arms       38cm   Apr 1    │
│  [Edit Measurements]        │
│                             │
│  PROGRESS PHOTOS            │
│  ┌────┐ ┌────┐ ┌────┐       │
│  │Mar │ │Feb │ │Jan │       │
│  └────┘ └────┘ └────┘       │
│  [+ Add Photo]              │
└─────────────────────────────┘
```

---

### 5.3 Volume Tab

```
┌─────────────────────────────┐
│  VOLUME THIS WEEK           │
│                             │
│  MUSCLE HEATMAP             │
│  ┌───────────────────────┐  │
│  │  [front body diagram] │  │  ← muscles colored by volume
│  │  Chest ████ 12 sets   │  │      low=dim, high=bright blue
│  │  Back  ████ 14 sets   │  │
│  │  Legs  ██░░  6 sets   │  │
│  └───────────────────────┘  │
│                             │
│  VOLUME BY MUSCLE           │
│  Chest      ████████ 12     │
│  Back       ██████████ 14   │  ← horizontal bars
│  Shoulders  ████ 6          │
│  Arms       ██ 4            │
│  Legs       ████ 6  ⚠️      │  ← warning: below target
└─────────────────────────────┘
```

---

## 6. Notes Screen

### 6.1 Notes Hub

```
┌─────────────────────────────┐
│  NOTES              [🔍]    │
│  [Session] [Exercise] [All] │  ← filter tabs
├─────────────────────────────┤
│  ┌───────────────────────┐  │
│  │ 📅 Apr 10 · Push Day  │  │
│  │ 😁 Great              │  │  ← mood tag
│  │ "Felt really strong   │  │
│  │  today. Bench finally │  │
│  │  clicked — tight arch,│  │
│  │  leg drive helped..." │  │
│  └───────────────────────┘  │
│  ┌───────────────────────┐  │
│  │ 📅 Apr 7 · Pull Day   │  │
│  │ 😐 Okay               │  │
│  │ "Grip gave out on     │  │
│  │  deadlifts at set 3.  │  │
│  │  Try straps next..."  │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

**Components:**
- Filter tabs: `Session Notes` / `Exercise Notes` / `All`
- Note card: date + workout name header, mood pill, truncated note body (3 lines), tap to expand
- Mood pill colors: 😁 green / 🙂 blue / 😐 gray / 😴 orange / 😩 red
- Swipe left: Pin / Delete actions
- Pinned notes: shown at top with 📌 icon

### 6.2 Note Detail / Edit

```
┌─────────────────────────────┐
│  ←  Apr 10 · Push Day  [💾] │
├─────────────────────────────┤
│  MOOD                       │
│  😁  🙂  😐  😴  😩         │
│                             │
│  SESSION NOTE               │
│  ┌───────────────────────┐  │
│  │ Felt really strong    │  │
│  │ today. Bench finally  │  │
│  │ clicked — tight arch  │  │
│  │ and leg drive helped  │  │
│  │ a ton.                │  │
│  └───────────────────────┘  │
│  48 / 2000                  │  ← char counter
│                             │
│  EXERCISE NOTES             │
│  Bench Press                │
│  ┌───────────────────────┐  │
│  │ Retract scapula before│  │
│  │ unracking. Pause 1s   │  │
│  │ at chest.  📌 Pinned  │  │
│  └───────────────────────┘  │
│                             │
│  Overhead Press             │
│  ┌───────────────────────┐  │
│  │ Keep core braced,     │  │
│  │ don't overextend...   │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

### 6.3 Notes Search

```
┌─────────────────────────────┐
│  ← 🔍 Search notes...       │
├─────────────────────────────┤
│  FILTERS                    │
│  [Date ▾] [Exercise ▾] [😁] │
│                             │
│  "bench" — 12 results       │
│                             │
│  Apr 10 · Push Day          │
│  "...tight arch on          │
│   **bench** really helped..." │  ← keyword highlighted
│                             │
│  Mar 28 · Push Day          │
│  "**Bench** Press — failed  │
│   rep 5, need to deload..." │
└─────────────────────────────┘
```

- Search debounced at 300ms
- Matching keyword highlighted in `--accent-blue`
- Filter chips inline, collapsible
- Empty state: "No notes match your search" + magnifying glass illustration

---

## 7. Plan Screen

### 7.1 Weekly Planner

```
┌─────────────────────────────┐
│  PLAN                       │
│  Week of Apr 7–13           │
│  [← Prev Week] [Next Week →]│
├─────────────────────────────┤
│  MON  Push Day A    ✅       │
│  TUE  Rest Day      ─        │
│  WED  Pull Day B    ✅       │
│  THU  Leg Day       ✅       │
│  FRI  Rest Day      ─        │
│  SAT  Push Day A    [Plan]   │  ← today, tap to plan
│  SUN  ─             [Plan]   │
├─────────────────────────────┤
│  CURRENT PROGRAM            │
│  ┌───────────────────────┐  │
│  │ Push / Pull / Legs    │  │
│  │ Week 4 of 12          │  │
│  │ ████████░░░░ 33%      │  │
│  │ [View Program →]      │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

- Calendar rows: workout name + status icon (✅ done / ─ rest / [Plan] empty)
- Tap a future day: bottom sheet to assign a routine
- Completed days: dimmed with ✅ checkmark
- Conflict warning: ⚠️ orange icon if same muscle group trained consecutively

---

### 7.2 Program Browser

```
┌─────────────────────────────┐
│  PROGRAMS           [My ▾]  │
├─────────────────────────────┤
│  POPULAR                    │
│  ┌───────────────────────┐  │
│  │ Push / Pull / Legs    │  │
│  │ ⭐ Hypertrophy · 6d/wk│  │
│  │ Intermediate · 12 wks │  │
│  │ [Start Program]       │  │
│  └───────────────────────┘  │
│  ┌───────────────────────┐  │
│  │ StrongLifts 5×5       │  │
│  │ ⭐ Strength · 3d/wk   │  │
│  │ Beginner · Ongoing    │  │
│  │ [Start Program]       │  │
│  └───────────────────────┘  │
│  ┌───────────────────────┐  │
│  │ 5/3/1 (Wendler)       │  │
│  │ ⭐ Strength · 4d/wk   │  │
│  │ Intermediate · 16 wks │  │
│  │ [Start Program]       │  │
│  └───────────────────────┘  │
└─────────────────────────────┘
```

---

## 8. Profile & Settings Screen

### 8.1 Profile

```
┌─────────────────────────────┐
│  PROFILE                    │
│                             │
│  ┌──┐  Alex Johnson         │
│  │👤 │  Member since Jan '26 │
│  └──┘                       │
│                             │
│  🔥 12-day streak           │
│  🏆 47 PRs lifetime         │
│  💪 89 workouts logged      │
│                             │
│  MY GOALS                   │
│  Bench 100kg    ██████░ 65% │
│  Squat 140kg    ████░░░ 57% │
│  [Edit Goals]               │
│                             │
│  ACHIEVEMENTS               │
│  🥇🥇🥈🥉⬜⬜⬜⬜           │  ← badge row
│  [View All Achievements]    │
└─────────────────────────────┘
```

---

### 8.2 Settings

```
┌─────────────────────────────┐
│  SETTINGS                   │
├─────────────────────────────┤
│  PREFERENCES                │
│  Units            kg / lbs  │
│  Theme         Dark / Light │
│  AMOLED black      [ ON ]   │
│                             │
│  NOTIFICATIONS              │
│  Workout reminders [ ON ]   │
│  Rest timer alerts [ ON ]   │
│  Weekly summary    [ ON ]   │
│  PR celebrations   [ ON ]   │
│                             │
│  DATA                       │
│  Export data (CSV/JSON)  →  │
│  Export notes (PDF)      →  │
│  Sync status         ✅ OK  │
│                             │
│  ACCOUNT                    │
│  Edit Profile            →  │
│  Change Password         →  │
│  Delete Account          →  │
└─────────────────────────────┘
```

- Toggle switches: `--accent-blue` when on, `--bg-elevated` when off
- Section headers: uppercase, `--text-muted`, 11pt
- Rows: 52px height, chevron on tappable items
- Destructive actions (Delete Account): `--accent-red` text

---

## 9. Plate Calculator (Utility Screen)

```
┌─────────────────────────────┐
│  ←  PLATE CALCULATOR        │
├─────────────────────────────┤
│  TARGET WEIGHT              │
│  ┌───────────────────────┐  │
│  │     100 kg            │  │  ← large numeric input
│  └───────────────────────┘  │
│  [─────] [+2.5] [+5] [+10] │  ← quick-add buttons
│                             │
│  BAR WEIGHT   [20kg ▾]      │
│                             │
│  LOAD EACH SIDE             │
│  ┌───────────────────────┐  │
│  │  20kg ×1  10kg ×2     │  │
│  │  [20] [20] [10] [10]  │  │  ← visual plate stack
│  └───────────────────────┘  │
│                             │
│  MY PLATES                  │
│  [25] [20] [15] [10]        │
│  [5]  [2.5][1.25]           │  ← toggleable available plates
└─────────────────────────────┘
```

- Target weight: large display, tap to type or use +/– buttons
- Visual bar: horizontal bar SVG with plates rendered as colored rectangles on each side
- Plate colors follow standard: 25kg=red, 20kg=blue, 15kg=yellow, 10kg=green, 5kg=white, 2.5kg=red (small)
- Available plates section: toggle chips — grayed out = unavailable, tap to include/exclude

---

## 10. Notifications & Micro-interactions

### Toast / Snackbar

- Position: top of screen, slides down from behind status bar
- Duration: 3s auto-dismiss
- Variants: Success (green left bar) / Warning (orange) / Error (red) / Info (blue)
- Max 2 lines of text

### PR Banner

- Full-width, animates in from top over active workout
- Background: `--accent-green` gradient
- Text: `🏆 NEW PR · Bench Press · 65kg × 5`
- Auto-dismisses after 4s, or tap to dismiss

### Rest Timer Alert

- Haptic: medium impact
- Sound: short chime (user-configurable)
- In-app banner if app is open; push notification if backgrounded

### Set Completion Tap

- Checkmark cell flashes green for 150ms
- Row slides left slightly and locks (subtle animation)
- Haptic: light impact

### Streak Milestone

- Full-screen overlay (semi-transparent dark backdrop)
- Central animated fire emoji + streak count
- `"🔥 7-Day Streak! Keep it up."` — dismisses on tap

---

*Last updated: April 2026 · Version 1.0*
