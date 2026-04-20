# 🏋️ Iron Log — Frontend ↔ Backend Integration Guide
> Complete screen-by-screen API mapping, data flow, state management, and setup reference for frontend engineers.
> Assumes backend (REST API + Redis caching + BullMQ queues) is fully operational.

---

## Table of Contents

1. [Environment Setup](#1-environment-setup)
2. [API Client Configuration](#2-api-client-configuration)
3. [Authentication Flow](#3-authentication-flow)
4. [Local-First Architecture & Sync](#4-local-first-architecture--sync)
5. [Screen-by-Screen API Mapping](#5-screen-by-screen-api-mapping)
   - [5.1 Splash Screen](#51-splash-screen)
   - [5.2 Onboarding Flow](#52-onboarding-flow)
   - [5.3 Home / Dashboard](#53-home--dashboard)
   - [5.4 Workout List & History](#54-workout-list--history)
   - [5.5 Workout Builder](#55-workout-builder)
   - [5.6 Exercise Picker (Bottom Sheet)](#56-exercise-picker-bottom-sheet)
   - [5.7 Active Workout Mode](#57-active-workout-mode)
   - [5.8 Workout Complete Screen](#58-workout-complete-screen)
   - [5.9 Exercise Library & Detail](#59-exercise-library--detail)
   - [5.10 Progress Screen — Lifts Tab](#510-progress-screen--lifts-tab)
   - [5.11 Progress Screen — Body Tab](#511-progress-screen--body-tab)
   - [5.12 Progress Screen — Volume Tab](#512-progress-screen--volume-tab)
   - [5.13 Notes Hub & Search](#513-notes-hub--search)
   - [5.14 Note Detail & Edit](#514-note-detail--edit)
   - [5.15 Plan Screen — Weekly Planner](#515-plan-screen--weekly-planner)
   - [5.16 Program Browser](#516-program-browser)
   - [5.17 Profile Screen](#517-profile-screen)
   - [5.18 Settings Screen](#518-settings-screen)
   - [5.19 Plate Calculator](#519-plate-calculator)
6. [Global State Management](#6-global-state-management)
7. [Offline & Sync Strategy](#7-offline--sync-strategy)
8. [Error Handling Patterns](#8-error-handling-patterns)
9. [Push Notifications & Real-Time Events](#9-push-notifications--real-time-events)
10. [Performance Contracts & Loading States](#10-performance-contracts--loading-states)
11. [Environment Variables Checklist](#11-environment-variables-checklist)
12. [API Response Type Reference](#12-api-response-type-reference)

---

## 1. Environment Setup

### 1.1 Base URLs

```env
# .env.development
API_BASE_URL=http://localhost:3000/v1
WS_BASE_URL=ws://localhost:3000

# .env.staging
API_BASE_URL=https://api-staging.gymapp.io/v1
WS_BASE_URL=wss://api-staging.gymapp.io

# .env.production
API_BASE_URL=https://api.gymapp.io/v1
WS_BASE_URL=wss://api.gymapp.io
```

### 1.2 Required Dependencies

```json
{
  "dependencies": {
    "axios": "^1.7.0",
    "axios-retry": "^4.0.0",
    "@tanstack/react-query": "^5.0.0",
    "zustand": "^4.5.0",
    "expo-sqlite": "^14.0.0",
    "expo-secure-store": "^13.0.0",
    "expo-notifications": "^0.28.0",
    "expo-background-fetch": "^12.0.0",
    "expo-task-manager": "^11.0.0",
    "@react-native-async-storage/async-storage": "^2.0.0",
    "date-fns": "^3.0.0",
    "react-native-reanimated": "^3.0.0",
    "victory-native": "^41.0.0"
  }
}
```

### 1.3 Project Structure

```
src/
├── api/
│   ├── client.ts           ← Axios instance, interceptors, retry logic
│   ├── auth.api.ts
│   ├── exercises.api.ts
│   ├── sessions.api.ts
│   ├── progress.api.ts
│   ├── plan.api.ts
│   ├── notes.api.ts
│   └── sync.api.ts
├── db/
│   ├── schema.ts           ← SQLite table definitions (mirrors server schema)
│   ├── queue.ts            ← Local sync queue operations
│   └── migrations/
├── store/
│   ├── auth.store.ts       ← Zustand: JWT, user identity
│   ├── session.store.ts    ← Zustand: active workout state
│   ├── sync.store.ts       ← Zustand: sync status, queue depth
│   └── ui.store.ts         ← Zustand: toasts, modals, timers
├── hooks/
│   ├── useActiveSession.ts
│   ├── useRestTimer.ts
│   ├── usePRCheck.ts
│   └── useSync.ts
├── screens/
│   ├── onboarding/
│   ├── home/
│   ├── workout/
│   ├── progress/
│   ├── notes/
│   ├── plan/
│   └── profile/
└── components/
    ├── PRBanner.tsx
    ├── RestTimer.tsx
    ├── SetRow.tsx
    └── ...
```

---

## 2. API Client Configuration

```typescript
// src/api/client.ts
import axios from 'axios';
import axiosRetry from 'axios-retry';
import { getAuthStore } from '../store/auth.store';
import { getSyncStore } from '../store/sync.store';

export const apiClient = axios.create({
  baseURL: process.env.API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
    'X-App-Version': '1.0.0',
    'X-Platform': Platform.OS, // 'ios' | 'android'
  },
});

// ── Retry: network errors and 5xx only ─────────────────────────────
axiosRetry(apiClient, {
  retries: 3,
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) =>
    axiosRetry.isNetworkError(error) ||
    axiosRetry.isRetryableError(error),
});

// ── Request interceptor: attach JWT ────────────────────────────────
apiClient.interceptors.request.use((config) => {
  const token = getAuthStore().accessToken;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ── Response interceptor: token refresh + offline detection ────────
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    // Token expired → refresh and retry once
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const newToken = await refreshToken();
        original.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(original);
      } catch {
        getAuthStore().logout();
        return Promise.reject(error);
      }
    }

    // Offline → mark for local-first fallback
    if (!error.response) {
      getSyncStore().setOffline(true);
    }

    return Promise.reject(error);
  }
);
```

### 2.1 React Query Configuration

```typescript
// src/providers/QueryProvider.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,        // 5 min — matches server cache TTLs
      gcTime: 1000 * 60 * 30,           // keep in memory 30 min
      retry: (failureCount, error: any) => {
        // Don't retry 404s or 403s
        if ([404, 403, 401].includes(error.response?.status)) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,       // gym floor UX: no surprise refetches
    },
    mutations: {
      retry: 0,
    },
  },
});
```

---

## 3. Authentication Flow

### 3.1 Sign-Up / Sign-In

**Screen:** Welcome / Sign-In

```typescript
// src/api/auth.api.ts

// Register
export const register = (body: { email: string; password: string; display_name: string }) =>
  apiClient.post<AuthResponse>('/auth/register', body);

// Login
export const login = (body: { email: string; password: string }) =>
  apiClient.post<AuthResponse>('/auth/login', body);

// Refresh
export const refreshToken = async (): Promise<string> => {
  const refresh = await SecureStore.getItemAsync('refresh_token');
  const res = await apiClient.post<AuthResponse>('/auth/refresh', { refresh_token: refresh });
  await SecureStore.setItemAsync('access_token', res.data.access_token);
  return res.data.access_token;
};

// Logout
export const logout = () => apiClient.delete('/auth/logout');
```

**Token storage — NEVER AsyncStorage for tokens:**
```typescript
// Store on login
await SecureStore.setItemAsync('access_token', data.access_token);
await SecureStore.setItemAsync('refresh_token', data.refresh_token);

// Read on app start (before any API calls)
const token = await SecureStore.getItemAsync('access_token');
```

**Auth flow decision tree:**
```
App opens
  │
  ├── access_token in SecureStore?
  │     ├── YES → validate expiry (check JWT exp claim)
  │     │         ├── valid → go to Home
  │     │         └── expired → call POST /auth/refresh
  │     │                         ├── success → go to Home
  │     │                         └── fail (401) → go to Welcome
  │     └── NO → go to Welcome
  │
  └── user_profile exists? (check local SQLite)
        ├── YES → skip onboarding
        └── NO  → go to Onboarding wizard after login
```

### 3.2 Auth State (Zustand)

```typescript
// src/store/auth.store.ts
interface AuthState {
  accessToken: string | null;
  userId: string | null;
  isAuthenticated: boolean;
  setTokens: (access: string, refresh: string) => void;
  logout: () => void;
}
```

---

## 4. Local-First Architecture & Sync

### 4.1 The Golden Rule

> **All workout data writes go to SQLite first. Network is a background concern.**

```
User taps ✓ on set
       │
       ▼
  INSERT into local SQLite (session_sets)   ← <50ms, always succeeds
       │
       ▼
  Add to local sync_queue table             ← serialised operation record
       │
       ▼
  Update UI state from local DB             ← user sees result immediately
       │
       ▼
  (background, when online) POST /sync      ← flush queue to server
```

### 4.2 SQLite Schema on Device

The device mirrors a subset of the server schema. Tables to maintain locally:

| Table | Sync Direction | Notes |
|---|---|---|
| `users` | Server → Device | Read-only on device |
| `user_profiles` | Bidirectional | Device writes sync up |
| `exercises` | Server → Device | Full catalog, refreshed on app update |
| `routines` | Bidirectional | User-created; sync up |
| `routine_exercises` | Bidirectional | Depends on routines |
| `scheduled_workouts` | Server → Device | Plan pushes down |
| `workout_sessions` | Device → Server | Primary write surface |
| `session_exercises` | Device → Server | Child of sessions |
| `session_sets` | Device → Server | Atomic unit; critical |
| `personal_records` | Device → Server | Also confirmed server-side |
| `notes` | Bidirectional | User notes sync up |
| `sync_queue` | Device only | Never synced; operational log |

### 4.3 Sync Queue Record Shape

```typescript
interface SyncQueueRecord {
  id: number;           // autoincrement
  table_name: string;
  record_id: string;    // UUID of the mutated record
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  payload: string;      // JSON.stringify of the full record
  created_at: number;   // Unix timestamp
  synced_at: number | null;
  retry_count: number;
}
```

### 4.4 Background Sync Task (Expo)

```typescript
// src/tasks/sync.task.ts
import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';

const SYNC_TASK = 'BACKGROUND_SYNC';

TaskManager.defineTask(SYNC_TASK, async () => {
  try {
    const unsynced = await getUnsyncedRecords();      // from SQLite
    if (!unsynced.length) return BackgroundFetch.BackgroundFetchResult.NoData;

    const res = await apiClient.post('/sync', { records: unsynced });
    await markRecordsSynced(res.data.applied);
    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch {
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

// Register on app start
BackgroundFetch.registerTaskAsync(SYNC_TASK, {
  minimumInterval: 60,      // minimum 60s between fetches
  stopOnTerminate: false,
  startOnBoot: true,
});
```

---

## 5. Screen-by-Screen API Mapping

---

### 5.1 Splash Screen

**Route:** Initial app entry

**Actions on this screen:**
1. Read `access_token` from `SecureStore`
2. Validate token expiry locally (parse JWT `exp`)
3. Load user profile from local SQLite (instant)
4. If online: call `GET /sync/pull?since={lastSyncedAt}` in background to pull any server changes

**No blocking API calls.** The splash screen resolves in <1.5s entirely from local data.

```typescript
// src/screens/SplashScreen.tsx
useEffect(() => {
  async function bootstrap() {
    const token = await SecureStore.getItemAsync('access_token');
    const profile = await db.getUserProfile();        // SQLite

    if (token && !isExpired(token) && profile) {
      navigation.replace('Home');
      pullServerChanges();                            // non-blocking background sync
    } else if (token && isExpired(token)) {
      await refreshToken();
      navigation.replace('Home');
    } else {
      navigation.replace('Welcome');
    }
  }
  bootstrap();
}, []);
```

---

### 5.2 Onboarding Flow

**Route:** `OnboardingStack` — shown after first successful registration

#### Step 1 — Goal Selection
No API call. Stored in local state (Zustand onboarding store).

#### Step 2 — Experience Level
No API call. Stored in local state.

#### Step 3 — Training Frequency
```typescript
// When frequency changes, fetch the matching program suggestion
// GET /programs/suggest  (reads from cached user profile context)
// Also calls GET /programs to pre-load catalog

const { data: suggestedProgram } = useQuery({
  queryKey: ['program-suggest', { goal, level, days }],
  queryFn: () => apiClient.get('/programs/suggest', {
    params: { goal, level, days_per_week: days }
  }),
  enabled: goal !== null && level !== null,
});
```

#### Step 4 — Equipment Selection
No API call. Stored in local state.

#### Final CTA — "Let's Go"
```typescript
// STEP 1: Create profile
await apiClient.patch('/users/me/profile', {
  primary_goal: goal,
  experience_level: level,
  days_per_week: days,
  equipment_access: equipment,
});

// STEP 2: Enroll in suggested program (triggers generate-next-week job on server)
await apiClient.post(`/programs/${suggestedProgram.id}/enroll`);

// STEP 3: Fetch and cache the generated first week plan
await queryClient.prefetchQuery({
  queryKey: ['plan', 'week', currentWeekISO()],
  queryFn: () => apiClient.get('/plan/week'),
});

// STEP 4: Prefetch exercise catalog into SQLite
await syncExerciseCatalog();

// Navigate to Home
navigation.replace('Home');
```

**State after onboarding:**
- `user_profiles` row exists in both server DB and local SQLite
- `user_program_enrollments` row created
- First 7 `scheduled_workouts` generated by background job
- Exercise catalog synced to SQLite

---

### 5.3 Home / Dashboard

**Route:** `HomeTab`

**APIs Called on Mount:**

```typescript
// 1. Dashboard stats (streak, total PRs, weekly volume)
const { data: stats } = useQuery({
  queryKey: ['user', 'stats'],
  queryFn: () => apiClient.get('/users/me/stats'),
  staleTime: 1000 * 60 * 5,      // 5 min — matches server cache TTL
});

// 2. Today's scheduled workout
const { data: todayPlan } = useQuery({
  queryKey: ['plan', 'week', currentWeekISO()],
  queryFn: () => apiClient.get('/plan/week'),
  select: (data) => data.find(d => isToday(d.scheduled_date)),
  staleTime: 1000 * 60 * 60,     // 1 hr — matches server cache TTL
});

// 3. Recent sessions (last 5 for "Recent Activity" list)
const { data: recentSessions } = useQuery({
  queryKey: ['sessions', 'recent'],
  queryFn: () => apiClient.get('/sessions', { params: { limit: 5 } }),
  staleTime: 1000 * 60 * 5,
});
```

**UI Data Mapping:**

| UI Element | Data Source | Field |
|---|---|---|
| Greeting name | `GET /users/me` | `display_name` |
| 🔥 Streak number | `GET /users/me/stats` | `stats.current_streak` |
| 📦 Total volume (kg) | `GET /users/me/stats` | `stats.total_volume_kg_lifetime` |
| ⚡ PR count | `GET /users/me/stats` | `stats.pr_count_lifetime` |
| Weekly bar (Mon–Sun) | `GET /plan/week` | `scheduled_workouts[].status` |
| Today Card - name | `GET /plan/week` → today | `routine.name` |
| Today Card - exercise count | `GET /plan/week` → today | `routine.exercises.length` |
| Today Card - ~duration | `GET /plan/week` → today | `estimated_duration_min` |
| Recent Activity cards | `GET /sessions` | `sessions[].{routine_name, duration_sec, exercise_count}` |

**Tap: "Start Workout"**
→ Navigates to Active Workout Mode with `scheduled_workout_id` passed as param
→ See [Section 5.7](#57-active-workout-mode)

---

### 5.4 Workout List & History

**Route:** `WorkoutTab`

**Tab: My Routines**

```typescript
const { data: routines } = useQuery({
  queryKey: ['routines'],
  queryFn: () => apiClient.get('/routines'),
  staleTime: 1000 * 60 * 10,
});
```

Each routine card shows: `name`, `exercises[].slice(0,3).name` (preview), `exercises.length`

**Tab: History**

```typescript
const { data, fetchNextPage, hasNextPage } = useInfiniteQuery({
  queryKey: ['sessions', 'history'],
  queryFn: ({ pageParam }) =>
    apiClient.get('/sessions', { params: { limit: 20, before: pageParam } }),
  getNextPageParam: (last) => last.data.next_cursor,
});
```

**Swipe Left → Delete (routine):**
```typescript
await apiClient.delete(`/routines/${routineId}`);
queryClient.invalidateQueries({ queryKey: ['routines'] });
```

**Long-press → Duplicate:**
```typescript
await apiClient.post(`/routines/${routineId}/duplicate`);
queryClient.invalidateQueries({ queryKey: ['routines'] });
```

---

### 5.5 Workout Builder

**Route:** `WorkoutBuilder` (new routine) or `WorkoutBuilder?routineId=xxx` (edit)

**On Mount (edit mode):**
```typescript
const { data: routine } = useQuery({
  queryKey: ['routine', routineId],
  queryFn: () => apiClient.get(`/routines/${routineId}`),
  enabled: !!routineId,
});
```

**Save new routine:**
```typescript
// 1. Create the routine shell
const { data: routine } = await apiClient.post('/routines', {
  name,
  description,
  tags,
});

// 2. Add each exercise in order
for (const [index, ex] of exercises.entries()) {
  await apiClient.post(`/routines/${routine.id}/exercises`, {
    exercise_id: ex.id,
    position: index,
    target_sets: ex.sets,
    target_reps: ex.reps,
    rest_sec: ex.rest,
    superset_group: ex.supersetGroup ?? null,
  });
}

queryClient.invalidateQueries({ queryKey: ['routines'] });
navigation.goBack();
```

**Reorder exercises:**
```typescript
await apiClient.post(`/routines/${routineId}/exercises/reorder`, {
  order: exercises.map(e => e.routine_exercise_id),
});
```

**Remove exercise:**
```typescript
await apiClient.delete(`/routines/${routineId}/exercises/${routineExerciseId}`);
```

---

### 5.6 Exercise Picker (Bottom Sheet)

**Opened from:** Workout Builder, Active Workout Mode

```typescript
// Initial load: paginated exercise list filtered to user's equipment
const { data: exercises, fetchNextPage } = useInfiniteQuery({
  queryKey: ['exercises', filters],
  queryFn: ({ pageParam = 0 }) =>
    apiClient.get('/exercises', {
      params: {
        muscle: filters.muscle,           // 'chest' | 'back' | 'legs' etc.
        equipment: userEquipment,         // from user profile
        level: filters.level,
        offset: pageParam,
        limit: 30,
      },
    }),
  getNextPageParam: (last, pages) =>
    last.data.has_more ? pages.length * 30 : undefined,
});

// Search (debounced 300ms)
const { data: searchResults } = useQuery({
  queryKey: ['exercises', 'search', debouncedQuery],
  queryFn: () => apiClient.get('/exercises/search', { params: { q: debouncedQuery } }),
  enabled: debouncedQuery.length >= 2,
  staleTime: 1000 * 60 * 15,   // 15 min — matches server cache TTL
});
```

> ⚡ **Performance note:** The exercise catalog is also cached in SQLite. On first app launch, `GET /exercises` response is written to SQLite. Subsequent opens of the picker can read from SQLite immediately (zero latency) while React Query revalidates in background.

---

### 5.7 Active Workout Mode

**Route:** `ActiveWorkout` — the most performance-critical screen in the app

**On Mount:**

```typescript
// 1. Create session record on server (non-blocking — also write to SQLite)
const createSession = async (routineId: string, scheduledWorkoutId?: string) => {
  // Write to SQLite immediately
  const sessionId = generateUUID();
  await db.insertSession({
    id: sessionId,
    routine_id: routineId,
    scheduled_workout_id: scheduledWorkoutId,
    started_at: new Date().toISOString(),
    is_completed: false,
  });

  // Also write to server (best-effort — not awaited on critical path)
  apiClient.post('/sessions', {
    routine_id: routineId,
    scheduled_workout_id: scheduledWorkoutId,
    started_at: new Date().toISOString(),
  }).then(res => {
    // Update local SQLite with server-confirmed ID if needed
    db.updateSessionServerId(sessionId, res.data.id);
  });

  return sessionId;
};

// 2. Load routine with exercises + suggestions for each
const { data: sessionData } = useQuery({
  queryKey: ['session', 'setup', routineId],
  queryFn: async () => {
    const [routine, suggestions] = await Promise.all([
      apiClient.get(`/routines/${routineId}`),
      // Suggestion for each exercise in the routine
      Promise.all(
        routine.exercises.map(ex =>
          apiClient.get(`/exercises/${ex.exercise_id}/suggestion`)
        )
      ),
    ]);
    return mergeRoutineWithSuggestions(routine, suggestions);
  },
  staleTime: Infinity,  // Never refetch during active session
});
```

**Data pre-filled per exercise:**

| UI Field | API Source | Field |
|---|---|---|
| `PREV` weight column | `GET /exercises/:id/suggestion` | `suggested_weight_kg` (last session) |
| `PREV` reps column | `GET /exercises/:id/suggestion` | `suggested_reps` |
| Pre-filled weight input | `GET /exercises/:id/suggestion` | `suggested_weight_kg` + increment if `increase_weight` |
| Form cue / pinned note | `GET /exercises/:id` | `user_coaching_cue` (resolved by server: user pin > routine note > system cue) |
| Rest timer default | `GET /routines/:id` exercise | `rest_sec` |

**Log a Set (Critical Path — < 100ms target):**

```typescript
const logSet = async (setData: SetPayload) => {
  // 1. Write to SQLite IMMEDIATELY — do not await anything else first
  const setId = generateUUID();
  await db.insertSessionSet({ id: setId, ...setData });          // ~5ms

  // 2. Add to sync queue
  await db.addToSyncQueue({
    table_name: 'session_sets',
    record_id: setId,
    operation: 'INSERT',
    payload: JSON.stringify({ id: setId, ...setData }),
  });

  // 3. Update UI state from local SQLite (triggers re-render)
  dispatch({ type: 'SET_LOGGED', payload: { setId, ...setData } }); // ~2ms

  // 4. PR check — run locally using cached PRs from SQLite
  const pr = checkPRLocally(setData, localPRs);
  if (pr) {
    dispatch({ type: 'SHOW_PR_BANNER', payload: pr });
    // Also write PR to SQLite + sync queue
    await db.upsertPR({ ...pr });
    await db.addToSyncQueue({ table_name: 'personal_records', ... });
  }

  // 5. Tell server (non-blocking — will sync if offline)
  apiClient.post(
    `/sessions/${sessionId}/exercises/${sessionExerciseId}/sets`,
    setData
  ).catch(() => {
    // Already in sync_queue — will retry automatically
  });
};
```

**Rest Timer:**

The rest timer is 100% client-side. No API call involved.
```typescript
// src/hooks/useRestTimer.ts
const startRestTimer = (durationSec: number) => {
  // Use React Native Animated / Reanimated for ring progress
  // Play haptic: Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
  // Schedule push notification if app goes to background:
  //   Notifications.scheduleNotificationAsync({ trigger: { seconds: durationSec } })
};
```

**Finish Workout:**

```typescript
const finishWorkout = async () => {
  // 1. Compute summary locally from SQLite
  const summary = await db.computeSessionSummary(sessionId);

  // 2. Update SQLite
  await db.completeSession(sessionId, {
    completed_at: new Date().toISOString(),
    duration_sec: summary.duration_sec,
    total_volume_kg: summary.total_volume_kg,
    total_sets: summary.total_sets,
    pr_count: summary.pr_count,
    is_completed: true,
  });

  // 3. Tell server (non-blocking)
  apiClient.post(`/sessions/${sessionId}/complete`).then(res => {
    // Server returns confirmed PRs, next_week_generated flag
    // Update local state with server-confirmed data
  });

  // 4. Navigate to Workout Complete screen
  navigation.navigate('WorkoutComplete', { summary, sessionId });
};
```

---

### 5.8 Workout Complete Screen

**Route:** `WorkoutComplete`

Data comes from the `summary` object passed from Active Workout (computed locally). No blocking API call on this screen.

**After navigation:**
```typescript
// Background: refetch stats and plan to update dashboard
queryClient.invalidateQueries({ queryKey: ['user', 'stats'] });
queryClient.invalidateQueries({ queryKey: ['plan', 'week'] });
queryClient.invalidateQueries({ queryKey: ['sessions', 'recent'] });
```

**Submit session note + mood:**
```typescript
await apiClient.patch(`/sessions/${sessionId}`, {
  session_note: noteText,
  mood_tag: selectedMood,  // 'great' | 'good' | 'okay' | 'tired' | 'poor'
});

// Also save locally
await db.updateSession(sessionId, { session_note: noteText, mood_tag: selectedMood });
```

**PRs displayed on this screen:**
Source: `summary.prs[]` from local computation (already shown in real-time during workout).
These are confirmed by the server post-complete response but displayed immediately from local data.

---

### 5.9 Exercise Library & Detail

**Route:** `ExerciseLibrary` / `ExerciseDetail`

**Library screen:**
```typescript
// Muscle group grid: static data, no API call needed
// (muscle group list is hardcoded in UI from spec)

// All exercises list
const { data: exercises } = useQuery({
  queryKey: ['exercises', 'catalog'],
  queryFn: () => apiClient.get('/exercises', { params: { limit: 50 } }),
  staleTime: 1000 * 60 * 60 * 6,   // 6h — exercise catalog changes rarely
});

// Filter by muscle
const { data: filtered } = useQuery({
  queryKey: ['exercises', 'catalog', { muscle: selectedMuscle }],
  queryFn: () => apiClient.get('/exercises', { params: { muscle: selectedMuscle, limit: 50 } }),
  enabled: !!selectedMuscle,
});
```

**Exercise Detail screen:**
```typescript
// Parallel fetch: exercise info + user's performance history for it
const [exerciseQuery, historyQuery] = useQueries({
  queries: [
    {
      queryKey: ['exercise', exerciseId],
      queryFn: () => apiClient.get(`/exercises/${exerciseId}`),
      staleTime: 1000 * 60 * 60 * 6,  // 6h
    },
    {
      queryKey: ['exercise-history', exerciseId],
      queryFn: () =>
        apiClient.get(`/exercises/${exerciseId}/history`, { params: { limit: 10 } }),
      staleTime: 1000 * 60 * 5,       // 5 min
    },
  ],
});
```

**UI Data Mapping — Exercise Detail:**

| UI Element | API Field |
|---|---|
| `[Illustration/GIF]` | `exercise.thumbnail_url` / `exercise.video_url` |
| Primary muscles | `exercise.muscles_primary[]` |
| Secondary muscles | `exercise.muscles_secondary[]` |
| Equipment | `exercise.equipment_required[]` |
| Level | `exercise.suitable_for_levels[0]` |
| Instructions | `exercise.instructions[]` (ordered steps) |
| MY STATS — Best | `history[0].best_weight_kg × history[0].best_reps` |

---

### 5.10 Progress Screen — Lifts Tab

**Route:** `ProgressTab` → default sub-tab

```typescript
// All PRs
const { data: prs } = useQuery({
  queryKey: ['prs'],
  queryFn: () => apiClient.get('/progress/prs'),
  staleTime: 1000 * 60 * 10,      // 10 min
});

// Lift progression chart for selected exercise
const { data: progression } = useQuery({
  queryKey: ['progression', selectedExerciseId, dateRange],
  queryFn: () =>
    apiClient.get(`/progress/lifts/${selectedExerciseId}`, {
      params: { from: dateRange.from, to: dateRange.to },
    }),
  staleTime: 1000 * 60 * 30,      // 30 min
});
```

**Chart data → Victory Native:**
```typescript
// progression.data shape:
// [{ performed_at: '2026-04-01', estimated_1rm: 116.67, best_weight_kg: 100 }, ...]

const chartData = progression.map(p => ({
  x: new Date(p.performed_at),
  y: p.estimated_1rm,
}));

// Time range selector maps to:
const ranges = {
  '1M': subMonths(now, 1),
  '3M': subMonths(now, 3),
  '6M': subMonths(now, 6),
  '1Y': subYears(now, 1),
  'All': new Date('2020-01-01'),
};
```

---

### 5.11 Progress Screen — Body Tab

```typescript
// Body weight + measurements history
const { data: bodyStats } = useQuery({
  queryKey: ['body-stats'],
  queryFn: () => apiClient.get('/progress/body'),
  staleTime: 1000 * 60 * 30,
});

// Log new body weight
const logWeight = useMutation({
  mutationFn: (kg: number) =>
    apiClient.post('/progress/body', { weight_kg: kg, logged_at: today() }),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['body-stats'] });
    queryClient.invalidateQueries({ queryKey: ['user', 'stats'] });
  },
});
```

---

### 5.12 Progress Screen — Volume Tab

```typescript
// Weekly volume per muscle group
const { data: volume } = useQuery({
  queryKey: ['volume', currentWeekISO()],
  queryFn: () => apiClient.get('/progress/volume'),
  staleTime: 1000 * 60 * 15,   // 15 min
});

// volume.data shape:
// [{ muscle_group: 'chest', total_sets: 12, total_volume_kg: 4800, week_start: '2026-04-07' }, ...]
```

**Muscle Heatmap:**
Map `total_sets` to color intensity: low sets = `rgba(59,130,246,0.2)`, high = `rgba(59,130,246,1.0)`.
Use target ranges from PRD (strength: 5–10 sets min, hypertrophy: 10–20) to color warning bars.

```typescript
const getVolumeColor = (sets: number, goal: string) => {
  const min = { strength: 5, hypertrophy: 10, fat_loss: 8, general_fitness: 6 }[goal];
  if (sets < min) return colors.warning;       // --accent-orange
  if (sets > min * 2) return colors.success;   // --accent-green
  return colors.primary;                        // --accent-blue
};
```

---

### 5.13 Notes Hub & Search

**Route:** `NotesTab`

```typescript
// All notes (paginated)
const { data: notes, fetchNextPage } = useInfiniteQuery({
  queryKey: ['notes', activeFilter],
  queryFn: ({ pageParam = undefined }) =>
    apiClient.get('/notes', {
      params: {
        level: activeFilter !== 'all' ? activeFilter : undefined,
        before: pageParam,
        limit: 20,
      },
    }),
  getNextPageParam: (last) => last.data.next_cursor,
});

// Search (debounced 300ms)
const { data: searchResults } = useQuery({
  queryKey: ['notes', 'search', debouncedQ],
  queryFn: () => apiClient.get('/notes/search', { params: { q: debouncedQ } }),
  enabled: debouncedQ.length >= 2,
  staleTime: 1000 * 60 * 5,
});
```

**Pin a note:**
```typescript
await apiClient.patch(`/notes/${noteId}`, { is_pinned: true });
queryClient.invalidateQueries({ queryKey: ['notes'] });
```

**Delete a note (swipe left):**
```typescript
const deleteNote = useMutation({
  mutationFn: (noteId: string) => apiClient.delete(`/notes/${noteId}`),
  onMutate: async (noteId) => {
    // Optimistic remove
    queryClient.setQueryData(['notes', activeFilter], (old) =>
      old.filter(n => n.id !== noteId)
    );
  },
  onError: () => queryClient.invalidateQueries({ queryKey: ['notes'] }),
});
```

---

### 5.14 Note Detail & Edit

```typescript
// Load full note (usually already in list cache, use select)
const { data: note } = useQuery({
  queryKey: ['note', noteId],
  queryFn: () => apiClient.get(`/notes/${noteId}`),
  initialData: () =>
    queryClient.getQueryData<Note[]>(['notes'])?.find(n => n.id === noteId),
});

// Save edits
const saveNote = useMutation({
  mutationFn: (body: Partial<Note>) => apiClient.patch(`/notes/${noteId}`, body),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['notes'] });
    queryClient.invalidateQueries({ queryKey: ['note', noteId] });
  },
});
```

**Character limits enforced on client:**
- Session note: 2000 chars
- Exercise note: 500 chars
- Set note: 150 chars

---

### 5.15 Plan Screen — Weekly Planner

**Route:** `PlanTab`

```typescript
// Current week plan
const { data: weekPlan } = useQuery({
  queryKey: ['plan', 'week', weekISO],
  queryFn: () =>
    apiClient.get('/plan/week', {
      params: weekISO !== currentWeekISO() ? { date: weekISO } : undefined,
    }),
  staleTime: 1000 * 60 * 60,   // 1hr
});

// Current program enrollment
const { data: enrollment } = useQuery({
  queryKey: ['enrollment'],
  queryFn: () => apiClient.get('/programs/enrollment'),
  staleTime: 1000 * 60 * 30,
});

// Check deload recommendation
const { data: deload } = useQuery({
  queryKey: ['deload-status'],
  queryFn: () => apiClient.get('/plan/deload-status'),
  staleTime: 1000 * 60 * 60,
});
```

**UI Data Mapping:**

| UI Row | API Field |
|---|---|
| Day label (MON, TUE…) | Computed from `scheduled_date` |
| Workout name | `scheduled_workout.routine.name` |
| ✅ status | `scheduled_workout.status === 'completed'` |
| `─` rest day | `scheduled_workout.is_rest_day === true` |
| `[Plan]` unscheduled | `scheduled_workout === null` for that date |
| ⚠️ conflict warning | Returned in `GET /plan/validate` violations |
| Program name | `enrollment.program.name` |
| Week progress | `enrollment.current_week / program.duration_weeks` |

**Assign workout to a day (bottom sheet):**
```typescript
await apiClient.post('/plan/schedule', {
  routine_id: selectedRoutineId,
  scheduled_date: targetDate,
});
queryClient.invalidateQueries({ queryKey: ['plan', 'week'] });
```

**Mark as skipped:**
```typescript
await apiClient.post(`/plan/schedule/${scheduledWorkoutId}/skip`);
queryClient.invalidateQueries({ queryKey: ['plan', 'week'] });
queryClient.invalidateQueries({ queryKey: ['user', 'stats'] });
```

**Navigation: prev/next week:**
```typescript
const [weekISO, setWeekISO] = useState(currentWeekISO());

const goNextWeek = () => setWeekISO(addWeeksISO(weekISO, 1));
const goPrevWeek = () => setWeekISO(addWeeksISO(weekISO, -1));

// weekISO change triggers React Query to fetch that week's plan
```

---

### 5.16 Program Browser

**Route:** `ProgramBrowser` (from Plan tab)

```typescript
// All system programs
const { data: programs } = useQuery({
  queryKey: ['programs'],
  queryFn: () => apiClient.get('/programs'),
  staleTime: 1000 * 60 * 60 * 12,   // 12h — programs rarely change
});

// Enroll in a program
const enroll = useMutation({
  mutationFn: (programId: string) =>
    apiClient.post(`/programs/${programId}/enroll`),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['enrollment'] });
    queryClient.invalidateQueries({ queryKey: ['plan', 'week'] });
    showToast({ type: 'success', message: 'Program started! Your first week is ready.' });
  },
});
```

---

### 5.17 Profile Screen

**Route:** `ProfileTab`

```typescript
// User identity + lifetime stats
const { data: user } = useQuery({
  queryKey: ['user', 'me'],
  queryFn: () => apiClient.get('/users/me'),
  staleTime: 1000 * 60 * 30,
});

const { data: stats } = useQuery({
  queryKey: ['user', 'stats'],
  queryFn: () => apiClient.get('/users/me/stats'),
  staleTime: 1000 * 60 * 5,
});

// Goals
const { data: goals } = useQuery({
  queryKey: ['goals'],
  queryFn: () => apiClient.get('/goals'),
});

// Achievements
const { data: achievements } = useQuery({
  queryKey: ['achievements'],
  queryFn: () => apiClient.get('/achievements'),
  staleTime: 1000 * 60 * 30,
});
```

**UI Data Mapping:**

| UI Element | Source Field |
|---|---|
| Avatar | `user.avatar_url` |
| Name | `user.display_name` |
| "Member since" | `user.created_at` (format: 'Jan '26') |
| 🔥 Streak | `stats.current_streak` |
| 🏆 PRs lifetime | `stats.pr_count_lifetime` |
| 💪 Workouts logged | `stats.sessions_total` |
| Goal progress bars | `goals[].{ target_value, current_value }` (%) |
| Achievement badges | `achievements.earned[].icon` (first 8 shown) |

---

### 5.18 Settings Screen

**Route:** `Settings` (from Profile)

**Load user preferences:**
```typescript
const { data: profile } = useQuery({
  queryKey: ['user', 'profile'],
  queryFn: () => apiClient.get('/users/me'),
  select: (d) => d.profile,
});
```

**Save preference change:**
```typescript
// Unit system toggle
const updateUnit = useMutation({
  mutationFn: (unit: 'metric' | 'imperial') =>
    apiClient.patch('/users/me/profile', { unit_system: unit }),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['user', 'profile'] });
    // Also update all cached exercise history weight display
    queryClient.invalidateQueries({ queryKey: ['prs'] });
    queryClient.invalidateQueries({ queryKey: ['progression'] });
  },
});
```

**Export data:**
```typescript
// Triggers server to generate CSV/JSON export
// (v1 can be a simple mailto or share-sheet with data from local SQLite)
const exportData = async () => {
  const sessions = await db.getAllSessions();
  const sets = await db.getAllSets();
  const csv = convertToCSV({ sessions, sets });
  await Share.share({ title: 'IronLog Export', message: csv });
};
```

**Delete account:**
```typescript
await apiClient.delete('/users/me');
await db.clearAll();
await SecureStore.deleteItemAsync('access_token');
await SecureStore.deleteItemAsync('refresh_token');
navigation.replace('Welcome');
```

---

### 5.19 Plate Calculator

**Route:** `PlateCalculator` (utility, accessible from active workout and exercise detail)

**No API calls.** This is a fully local, stateless utility screen.

```typescript
// Pure function — no network
function calculatePlates(targetKg: number, barKg: number, availablePlates: number[]): number[] {
  let remaining = (targetKg - barKg) / 2;  // per side
  const platesPerSide: number[] = [];

  for (const plate of availablePlates.sort((a, b) => b - a)) {
    while (remaining >= plate) {
      platesPerSide.push(plate);
      remaining -= plate;
    }
  }
  return platesPerSide;
}
```

**Available plates preference** stored in `AsyncStorage` (not server — device-local user pref):
```typescript
const savedPlates = await AsyncStorage.getItem('available_plates');
```

---

## 6. Global State Management

### 6.1 Auth Store (Zustand)

```typescript
// Persisted to SecureStore
interface AuthStore {
  accessToken: string | null;
  userId: string | null;
  setTokens: (access: string, refresh: string) => void;
  logout: () => Promise<void>;
}
```

### 6.2 Active Session Store (Zustand — in-memory only)

```typescript
// NOT persisted. If app crashes mid-session, SQLite is the source of truth.
interface SessionStore {
  sessionId: string | null;
  routineId: string | null;
  currentExerciseIndex: number;
  loggedSets: Record<string, LoggedSet[]>;   // keyed by session_exercise_id
  localPRs: Record<string, PersonalRecord>; // keyed by exerciseId:prType
  isActive: boolean;

  startSession: (routineId: string, scheduledId?: string) => Promise<string>;
  logSet: (data: SetPayload) => Promise<void>;
  finishSession: () => Promise<SessionSummary>;
  abandonSession: () => Promise<void>;
}
```

### 6.3 UI Store (Zustand — in-memory)

```typescript
interface UIStore {
  restTimer: {
    isRunning: boolean;
    remainingSec: number;
    totalSec: number;
  };
  prBanner: PRBannerData | null;
  toasts: Toast[];
  showPRBanner: (data: PRBannerData) => void;
  dismissPRBanner: () => void;
  addToast: (toast: Toast) => void;
}
```

### 6.4 Sync Store (Zustand)

```typescript
interface SyncStore {
  isOnline: boolean;
  queueDepth: number;         // number of unsynced records in SQLite
  lastSyncedAt: string | null;
  isSyncing: boolean;
  setOffline: (offline: boolean) => void;
  triggerSync: () => Promise<void>;
}
```

---

## 7. Offline & Sync Strategy

### 7.1 Network Detection

```typescript
import NetInfo from '@react-native-community/netinfo';

NetInfo.addEventListener(state => {
  const isOnline = state.isConnected && state.isInternetReachable;
  syncStore.setOffline(!isOnline);

  if (isOnline && syncStore.queueDepth > 0) {
    syncStore.triggerSync();          // flush queue immediately on reconnect
  }
});
```

### 7.2 Sync Trigger Points

| Trigger | Action |
|---|---|
| App comes online | Flush entire sync queue |
| App goes to background | Flush sync queue if wifi connected |
| Background fetch (every 60s) | Flush any pending records |
| User manually pulls to refresh | `GET /sync/pull?since=lastSyncedAt` |
| Workout session completed | Immediate flush attempt |

### 7.3 Conflict Resolution

The backend uses **last-write-wins** by `updated_at` timestamp. The frontend should:
1. Always include `updated_at` in sync payload
2. On sync conflict response, show a toast: *"Some data was updated from another device"*
3. Refetch affected queries to pull server state

---

## 8. Error Handling Patterns

### 8.1 Error Code → User Message Map

```typescript
const errorMessages: Record<string, string> = {
  UNAUTHORIZED:              'Please sign in again.',
  TOKEN_EXPIRED:             'Your session expired. Signing in again...',
  SCHEDULE_CONFLICT:         'A workout is already scheduled for this day.',
  SESSION_ALREADY_COMPLETED: 'This session was already finished.',
  PLAN_CONSTRAINT_VIOLATION: 'This schedule breaks your recovery plan.',
  RATE_LIMIT_EXCEEDED:       'Too many requests. Please slow down.',
  SYNC_CONFLICT:             'Some data was updated from another device.',
  VALIDATION_ERROR:          'Please check your input and try again.',
  INTERNAL_ERROR:            'Something went wrong. Please try again.',
  SERVICE_UNAVAILABLE:       'Server is temporarily down. Working offline.',
};
```

### 8.2 Global Error Handler

```typescript
// In QueryClientProvider
queryClient.setMutationDefaults([], {
  onError: (error: any) => {
    const code = error.response?.data?.error?.code;
    const message = errorMessages[code] ?? 'Something went wrong.';
    uiStore.addToast({ type: 'error', message });
  },
});
```

### 8.3 Offline-Aware Mutations

```typescript
// Pattern: Optimistic update → write to SQLite → queue for sync → best-effort server call
const optimisticMutation = <T>(
  localWrite: () => Promise<void>,
  serverCall: () => Promise<T>,
  invalidationKeys: string[][]
) => useMutation({
  mutationFn: async () => {
    await localWrite();                  // always succeeds
    return serverCall().catch(() => {    // fire-and-forget if offline
      addToSyncQueue(...);
    });
  },
  onSettled: () => {
    invalidationKeys.forEach(key =>
      queryClient.invalidateQueries({ queryKey: key })
    );
  },
});
```

---

## 9. Push Notifications & Real-Time Events

### 9.1 Notification Types from Backend

| Notification | BullMQ Job | Trigger |
|---|---|---|
| 🏆 PR achieved | `pr-notification` | Set logged + new PR detected |
| 🔄 Deload suggestion | `deload-suggestion` | Weekly deload check |
| 📊 Weekly summary | `send-weekly-summaries` | Every Monday 06:00 UTC |
| 🎯 Goal achieved | `goal-achieved` | Achievement unlocked |
| ⏰ Workout reminder | Scheduled cron | User-configured time |
| ⚠️ Missed session | `handle-missed-session` | Daily missed-session check |

### 9.2 Push Token Registration

```typescript
// On app first launch and after login
import * as Notifications from 'expo-notifications';

const registerPushToken = async () => {
  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') return;

  const token = (await Notifications.getExpoPushTokenAsync()).data;

  // Send to server
  await apiClient.patch('/users/me/profile', {
    push_token: token,
    push_platform: Platform.OS,
  });
};
```

### 9.3 In-App Notification Handling

```typescript
Notifications.addNotificationReceivedListener(notification => {
  const { type, data } = notification.request.content.data;

  switch (type) {
    case 'pr_achieved':
      uiStore.showPRBanner(data);
      queryClient.invalidateQueries({ queryKey: ['prs'] });
      break;
    case 'deload_suggestion':
      queryClient.invalidateQueries({ queryKey: ['deload-status'] });
      break;
    case 'weekly_summary':
      queryClient.invalidateQueries({ queryKey: ['user', 'stats'] });
      break;
  }
});
```

---

## 10. Performance Contracts & Loading States

### 10.1 Target Response Times (from PRD)

| Action | Target | Implementation |
|---|---|---|
| App cold start | < 2s | Load from SQLite, no blocking API on critical path |
| Tap ✓ to complete set | < 100ms | Write SQLite only; server call fire-and-forget |
| Charts / history load | < 1s | React Query cache + server Redis cache (30min TTL) |
| Exercise search | < 300ms | Debounce 300ms + Redis search cache (15min) |
| Sync flush | < 3s (background) | Non-blocking; never on main thread |

### 10.2 Loading State Pattern

Every data-fetching screen should implement three states:

```typescript
// 1. Skeleton (initial load — no cached data)
if (isLoading && !data) return <SkeletonScreen />;

// 2. Stale data (data exists but refetching)
// Show data immediately, add subtle refresh indicator top-right
// Never show a blocking spinner if stale data exists

// 3. Error state (network error + no local data)
if (isError && !data) return <ErrorState onRetry={refetch} />;

// 4. Empty state
if (!isLoading && data?.length === 0) return <EmptyState />;
```

### 10.3 Prefetch Strategy

```typescript
// Prefetch on tab hover/press (before navigation completes)
const prefetchProgressData = () => {
  queryClient.prefetchQuery({ queryKey: ['prs'], queryFn: fetchPRs });
  queryClient.prefetchQuery({ queryKey: ['volume', currentWeekISO()], queryFn: fetchVolume });
};

// Bottom tab bar
<Tab.Screen
  name="Progress"
  listeners={{ tabPress: prefetchProgressData }}
/>
```

---

## 11. Environment Variables Checklist

```env
# API
API_BASE_URL=                    # REST API base URL (no trailing slash)
API_TIMEOUT_MS=10000             # default 10 seconds

# Auth
JWT_REFRESH_BEFORE_EXPIRY_SEC=300  # Refresh token 5 min before expiry

# Sync
SYNC_INTERVAL_SEC=60             # Background sync frequency
SYNC_BATCH_MAX=100               # Max records per sync batch

# Push Notifications
EXPO_PROJECT_ID=                 # From expo.dev project settings

# SQLite
SQLITE_DB_NAME=ironlog.db
SQLITE_SCHEMA_VERSION=1

# Feature Flags
ENABLE_PLATE_CALCULATOR=true
ENABLE_ACHIEVEMENTS=true         # Phase 2 feature
ENABLE_GOALS=true
ENABLE_BODY_STATS=true
ENABLE_NOTES_SEARCH=true
```

---

## 12. API Response Type Reference

```typescript
// src/types/api.types.ts

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: User;
}

export interface User {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
  profile: UserProfile;
}

export interface UserProfile {
  primary_goal: 'strength' | 'hypertrophy' | 'fat_loss' | 'general_fitness';
  experience_level: 'beginner' | 'intermediate' | 'advanced';
  days_per_week: number;
  equipment_access: string[];
  unit_system: 'metric' | 'imperial';
  rest_timer_default_sec: number;
  injuries: string[];
  bodyweight_kg: number | null;
  adherence_rate: number;
  performance_trend: 'improving' | 'stable' | 'declining';
}

export interface UserStats {
  current_streak: number;
  longest_streak: number;
  sessions_total: number;
  pr_count_lifetime: number;
  total_volume_kg_lifetime: number;
  sessions_this_week: number;
  sessions_target_this_week: number;
}

export interface Exercise {
  id: string;
  name: string;
  muscles_primary: string[];
  muscles_secondary: string[];
  movement_pattern: string;
  equipment_required: string[];
  is_compound: boolean;
  difficulty: 1 | 2 | 3 | 4 | 5;
  suitable_for_levels: string[];
  typical_rep_range: string;
  instructions: string[];
  form_cues: string[];
  thumbnail_url: string | null;
  video_url: string | null;
  user_coaching_cue?: string;    // resolved priority: user pin > routine note > system cue
}

export interface ExerciseSuggestion {
  suggested_weight_kg: number | null;
  suggested_reps: number | null;
  basis: 'increase_weight' | 'hold_weight' | 'deload_exercise' | null;
  message: string | null;
}

export interface ScheduledWorkout {
  id: string;
  scheduled_date: string;        // 'YYYY-MM-DD'
  is_rest_day: boolean;
  status: 'planned' | 'completed' | 'skipped' | 'rescheduled';
  routine: Routine | null;
  session_id: string | null;
  estimated_duration_min: number | null;
}

export interface Routine {
  id: string;
  name: string;
  description: string | null;
  tags: string[];
  exercises: RoutineExercise[];
}

export interface RoutineExercise {
  id: string;                    // routine_exercise id
  exercise_id: string;
  exercise: Exercise;
  position: number;
  target_sets: number;
  target_reps: number | null;
  target_duration_sec: number | null;
  rest_sec: number;
  superset_group: number | null;
  coach_note: string | null;
}

export interface WorkoutSession {
  id: string;
  routine_id: string | null;
  routine: Routine | null;
  started_at: string;
  completed_at: string | null;
  duration_sec: number | null;
  session_note: string | null;
  mood_tag: 'great' | 'good' | 'okay' | 'tired' | 'poor' | null;
  total_volume_kg: number;
  total_sets: number;
  pr_count: number;
  is_completed: boolean;
  exercises: SessionExercise[];
}

export interface SessionSet {
  id: string;
  set_number: number;
  weight_kg: number | null;
  reps_completed: number | null;
  rpe: number | null;
  set_type: 'warmup' | 'working' | 'dropset' | 'failure' | 'amrap';
  rest_taken_sec: number | null;
  is_pr: boolean;
  pr_type: '1rm' | '3rm' | '5rm' | '10rm' | 'volume' | null;
  volume_kg: number;
  logged_at: string;
}

export interface PersonalRecord {
  id: string;
  exercise_id: string;
  exercise_name: string;
  pr_type: '1rm' | '3rm' | '5rm' | '10rm' | 'volume';
  weight_kg: number;
  reps: number;
  estimated_1rm: number;
  achieved_at: string;
  previous_weight_kg: number | null;
  delta_kg: number | null;        // computed: weight_kg - previous_weight_kg
}

export interface LiftProgression {
  performed_at: string;
  best_weight_kg: number;
  best_reps: number;
  estimated_1rm: number;
  total_volume_kg: number;
}

export interface MuscleVolume {
  muscle_group: string;
  total_sets: number;
  total_volume_kg: number;
  week_start: string;
}

export interface Note {
  id: string;
  note_level: 'session' | 'exercise' | 'set';
  session_id: string | null;
  body: string;
  mood_tag: 'great' | 'good' | 'okay' | 'tired' | 'poor' | null;
  is_pinned: boolean;
  is_coaching_cue: boolean;
  created_at: string;
  session_date?: string;         // from join
  routine_name?: string;         // from join
  exercise_name?: string;        // from join
  excerpt?: string;              // for search results
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    status: number;
    request_id: string;
    fields?: { field: string; message: string }[];   // for VALIDATION_ERROR
    violations?: { name: string; muscles?: string[] }[];  // for PLAN_CONSTRAINT_VIOLATION
  };
}
```

---

## Quick Reference: Screen → API Calls

| Screen | API Calls Made | Caching |
|---|---|---|
| Splash | None (SQLite only) | N/A |
| Welcome / Login | `POST /auth/login` or `POST /auth/register` | None |
| Onboarding | `GET /programs/suggest`, `PATCH /users/me/profile`, `POST /programs/:id/enroll` | None |
| Home Dashboard | `GET /users/me/stats`, `GET /plan/week`, `GET /sessions` (recent 5) | 5m, 1h, 5m |
| Workout List | `GET /routines`, `GET /sessions` (paginated) | 10m, 5m |
| Workout Builder | `GET /routines/:id` (edit), `POST /routines`, `POST /routines/:id/exercises` | 10m |
| Exercise Picker | `GET /exercises`, `GET /exercises/search` | 6h, 15m |
| Active Workout | `POST /sessions`, `GET /routines/:id`, `GET /exercises/:id/suggestion` × N | ∞ (session-scoped) |
| Set Logging | Local SQLite only + fire-and-forget `POST /sessions/:id/exercises/:seId/sets` | N/A |
| Finish Workout | `POST /sessions/:id/complete`, `PATCH /sessions/:id` (note/mood) | Invalidates stats, plan |
| Exercise Library | `GET /exercises` (filtered) | 6h |
| Exercise Detail | `GET /exercises/:id`, `GET /exercises/:id/history` | 6h, 5m |
| Progress — Lifts | `GET /progress/prs`, `GET /progress/lifts/:id` | 10m, 30m |
| Progress — Body | `GET /progress/body` | 30m |
| Progress — Volume | `GET /progress/volume` | 15m |
| Notes Hub | `GET /notes` | 5m |
| Notes Search | `GET /notes/search?q=` | 5m |
| Note Detail | `GET /notes/:id`, `PATCH /notes/:id` | From list cache |
| Plan — Weekly | `GET /plan/week`, `GET /programs/enrollment`, `GET /plan/deload-status` | 1h, 30m, 1h |
| Program Browser | `GET /programs`, `POST /programs/:id/enroll` | 12h |
| Profile | `GET /users/me`, `GET /users/me/stats`, `GET /goals`, `GET /achievements` | 30m, 5m, -, 30m |
| Settings | `GET /users/me`, `PATCH /users/me/profile` | 30m |
| Plate Calculator | None | N/A |

---

*Last updated: April 2026 · Version 1.0 · Iron Log Frontend Integration Guide*
