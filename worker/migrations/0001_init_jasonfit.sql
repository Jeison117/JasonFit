-- JasonFit initial D1 schema (8 tables + indexes + clean seed)

CREATE TABLE IF NOT EXISTS user_settings (
  id TEXT PRIMARY KEY,
  daily_calories_goal INTEGER NOT NULL DEFAULT 2200,
  daily_protein_goal INTEGER NOT NULL DEFAULT 150,
  daily_carbs_goal INTEGER NOT NULL DEFAULT 220,
  daily_fat_goal INTEGER NOT NULL DEFAULT 70,
  weekly_workout_goal INTEGER NOT NULL DEFAULT 4,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS routines (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT,
  estimated_minutes INTEGER NOT NULL DEFAULT 45,
  video_url TEXT,
  exercises TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS weekly_plan (
  id TEXT PRIMARY KEY,
  day_of_week INTEGER NOT NULL UNIQUE CHECK (day_of_week BETWEEN 0 AND 6),
  routine_id TEXT REFERENCES routines(id) ON DELETE SET NULL,
  is_rest_day INTEGER NOT NULL DEFAULT 0 CHECK (is_rest_day IN (0, 1)),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS workout_logs (
  id TEXT PRIMARY KEY,
  log_date TEXT NOT NULL,
  routine_id TEXT REFERENCES routines(id) ON DELETE SET NULL,
  routine_name TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  exercises_completed TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  completed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS ingredients (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT,
  serving_size REAL NOT NULL DEFAULT 100,
  serving_unit TEXT NOT NULL DEFAULT 'g',
  calories REAL NOT NULL DEFAULT 0,
  protein REAL NOT NULL DEFAULT 0,
  fat REAL NOT NULL DEFAULT 0,
  carbs REAL NOT NULL DEFAULT 0,
  image_url TEXT,
  image_key TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS recipes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  servings REAL NOT NULL DEFAULT 1,
  total_calories REAL NOT NULL DEFAULT 0,
  total_protein REAL NOT NULL DEFAULT 0,
  total_fat REAL NOT NULL DEFAULT 0,
  total_carbs REAL NOT NULL DEFAULT 0,
  image_url TEXT,
  image_key TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id TEXT PRIMARY KEY,
  recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
  ingredient_id TEXT NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  quantity REAL NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS food_logs (
  id TEXT PRIMARY KEY,
  log_date TEXT NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('desayuno', 'almuerzo', 'cena', 'snack')),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('ingredient', 'recipe', 'quick')),
  ingredient_id TEXT REFERENCES ingredients(id) ON DELETE SET NULL,
  recipe_id TEXT REFERENCES recipes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 1,
  calories REAL NOT NULL DEFAULT 0,
  protein REAL NOT NULL DEFAULT 0,
  fat REAL NOT NULL DEFAULT 0,
  carbs REAL NOT NULL DEFAULT 0,
  image_url TEXT,
  logged_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Indexes
CREATE INDEX IF NOT EXISTS workout_logs_date_completed_idx
  ON workout_logs (log_date DESC, completed_at DESC);

CREATE INDEX IF NOT EXISTS food_logs_date_logged_idx
  ON food_logs (log_date, logged_at ASC);

CREATE INDEX IF NOT EXISTS recipe_ingredients_recipe_id_idx
  ON recipe_ingredients (recipe_id);

CREATE INDEX IF NOT EXISTS ingredients_name_idx
  ON ingredients (name);

CREATE INDEX IF NOT EXISTS recipes_name_idx
  ON recipes (name);

-- Clean initial seed (idempotent)
INSERT OR IGNORE INTO user_settings (
  id,
  daily_calories_goal,
  daily_protein_goal,
  daily_carbs_goal,
  daily_fat_goal,
  weekly_workout_goal
) VALUES (
  'default-settings',
  2200,
  150,
  220,
  70,
  4
);

INSERT OR IGNORE INTO weekly_plan (id, day_of_week, routine_id, is_rest_day, notes) VALUES
  ('plan-day-0', 0, NULL, 0, NULL),
  ('plan-day-1', 1, NULL, 0, NULL),
  ('plan-day-2', 2, NULL, 0, NULL),
  ('plan-day-3', 3, NULL, 0, NULL),
  ('plan-day-4', 4, NULL, 0, NULL),
  ('plan-day-5', 5, NULL, 0, NULL),
  ('plan-day-6', 6, NULL, 1, NULL);
