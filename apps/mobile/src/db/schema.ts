import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

const DB_NAME = 'ironlog.db';

// Using async database init
let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (Platform.OS === 'web') {
    throw new Error('SQLite is not strictly supported on the web without polyfills.');
  }

  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME);
  }
  const db = await dbPromise;

  // Initialize Schema
  await initializeSchema(db);

  return db;
}

async function initializeSchema(db: SQLite.SQLiteDatabase) {
  // Use execAsync for bulk setup
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    -- Local sync queue: Stores pending writes to the server
    CREATE TABLE IF NOT EXISTS sync_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      record_id TEXT NOT NULL,
      operation TEXT NOT NULL CHECK(operation IN ('INSERT', 'UPDATE', 'DELETE')),
      payload TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      synced_at INTEGER,
      retry_count INTEGER DEFAULT 0
    );

    -- User Profiles
    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY NOT NULL,
      display_name TEXT,
      primary_goal TEXT,
      experience_level TEXT,
      days_per_week INTEGER,
      equipment_access TEXT, -- JSON Array
      adherence_rate REAL,
      performance_trend TEXT,
      updated_at TEXT NOT NULL
    );

    -- Exercise Catalog (Read-Only Mirror from Server)
    CREATE TABLE IF NOT EXISTS exercises (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      muscles_primary TEXT, -- JSON Array
      muscles_secondary TEXT, -- JSON Array
      movement_pattern TEXT,
      equipment_required TEXT, -- JSON Array
      suitable_for_levels TEXT, -- JSON Array
      suitable_for_goals TEXT, -- JSON Array
      is_custom INTEGER DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    -- Workout Sessions
    CREATE TABLE IF NOT EXISTS workout_sessions (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      routine_id TEXT,
      scheduled_workout_id TEXT,
      started_at TEXT NOT NULL,
      completed_at TEXT,
      duration_sec INTEGER,
      total_volume_kg REAL,
      total_sets INTEGER,
      pr_count INTEGER,
      is_completed INTEGER DEFAULT 0,
      mood_tag TEXT,
      body_weight_kg REAL,
      note TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      server_id TEXT -- populated once synced
    );

    -- Session Exercises
    CREATE TABLE IF NOT EXISTS session_exercises (
      id TEXT PRIMARY KEY NOT NULL,
      session_id TEXT NOT NULL,
      exercise_id TEXT NOT NULL,
      planned_sets INTEGER,
      planned_reps INTEGER,
      planned_weight_kg REAL,
      position INTEGER NOT NULL,
      rest_timer_sec INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      server_id TEXT,
      FOREIGN KEY(session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE
    );

    -- Session Sets (Core atomic unit of progress)
    CREATE TABLE IF NOT EXISTS session_sets (
      id TEXT PRIMARY KEY NOT NULL,
      session_exercise_id TEXT NOT NULL,
      set_number INTEGER NOT NULL,
      weight_kg REAL,
      reps_completed INTEGER,
      rpe REAL,
      set_type TEXT DEFAULT 'working',
      rest_taken_sec INTEGER,
      volume_kg REAL,
      set_note TEXT,
      logged_at TEXT NOT NULL,
      server_id TEXT,
      FOREIGN KEY(session_exercise_id) REFERENCES session_exercises(id) ON DELETE CASCADE
    );

    -- Personal Records Cache
    CREATE TABLE IF NOT EXISTS personal_records (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      exercise_id TEXT NOT NULL,
      pr_type TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      reps INTEGER NOT NULL,
      achieved_at TEXT NOT NULL
    );
  `);
}

export async function resetDatabase() {
  const db = await getDatabase();
  await db.execAsync(`
    DROP TABLE IF EXISTS session_sets;
    DROP TABLE IF EXISTS session_exercises;
    DROP TABLE IF EXISTS workout_sessions;
    DROP TABLE IF EXISTS personal_records;
    DROP TABLE IF EXISTS exercises;
    DROP TABLE IF EXISTS user_profiles;
    DROP TABLE IF EXISTS sync_queue;
  `);
  await initializeSchema(db);
}
