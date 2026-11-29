-- Pulso Fit App initial schema, RLS policies, grants, and seed data

-- 1. user_settings
CREATE TABLE public.user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_calories_goal INT NOT NULL DEFAULT 2200,
  daily_protein_goal INT NOT NULL DEFAULT 150,
  daily_carbs_goal INT NOT NULL DEFAULT 220,
  daily_fat_goal INT NOT NULL DEFAULT 70,
  weekly_workout_goal INT NOT NULL DEFAULT 4,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. routines
CREATE TABLE public.routines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT,
  estimated_minutes INT NOT NULL DEFAULT 45,
  exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. weekly_plan (0 = Lunes .. 6 = Domingo)
CREATE TABLE public.weekly_plan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_of_week INT NOT NULL UNIQUE CHECK (day_of_week BETWEEN 0 AND 6),
  routine_id UUID REFERENCES public.routines(id) ON DELETE SET NULL,
  is_rest_day BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT
);

-- 4. workout_logs
CREATE TABLE public.workout_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_date DATE NOT NULL,
  routine_id UUID REFERENCES public.routines(id) ON DELETE SET NULL,
  routine_name TEXT NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 45,
  exercises_completed JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  completed_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. ingredients
CREATE TABLE public.ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  brand TEXT,
  serving_size NUMERIC NOT NULL DEFAULT 100,
  serving_unit TEXT NOT NULL DEFAULT 'g',
  calories NUMERIC NOT NULL DEFAULT 0,
  protein NUMERIC NOT NULL DEFAULT 0,
  fat NUMERIC NOT NULL DEFAULT 0,
  carbs NUMERIC NOT NULL DEFAULT 0,
  image_url TEXT,
  image_key TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. recipes
CREATE TABLE public.recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  servings NUMERIC NOT NULL DEFAULT 1,
  total_calories NUMERIC NOT NULL DEFAULT 0,
  total_protein NUMERIC NOT NULL DEFAULT 0,
  total_fat NUMERIC NOT NULL DEFAULT 0,
  total_carbs NUMERIC NOT NULL DEFAULT 0,
  image_url TEXT,
  image_key TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. recipe_ingredients
CREATE TABLE public.recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipe_id UUID NOT NULL REFERENCES public.recipes(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
  quantity NUMERIC NOT NULL DEFAULT 1
);

-- 8. food_logs
CREATE TABLE public.food_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  log_date DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('desayuno', 'almuerzo', 'cena', 'snack')),
  entry_type TEXT NOT NULL CHECK (entry_type IN ('ingredient', 'recipe', 'quick')),
  ingredient_id UUID REFERENCES public.ingredients(id) ON DELETE SET NULL,
  recipe_id UUID REFERENCES public.recipes(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  quantity NUMERIC NOT NULL DEFAULT 1,
  calories NUMERIC NOT NULL DEFAULT 0,
  protein NUMERIC NOT NULL DEFAULT 0,
  fat NUMERIC NOT NULL DEFAULT 0,
  carbs NUMERIC NOT NULL DEFAULT 0,
  image_url TEXT,
  logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX workout_logs_log_date_idx ON public.workout_logs (log_date DESC);
CREATE INDEX food_logs_log_date_idx ON public.food_logs (log_date DESC);
CREATE INDEX recipe_ingredients_recipe_id_idx ON public.recipe_ingredients (recipe_id);

-- Auto-update updated_at triggers
CREATE TRIGGER user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW
  EXECUTE FUNCTION system.update_updated_at();

CREATE TRIGGER routines_updated_at
  BEFORE UPDATE ON public.routines
  FOR EACH ROW
  EXECUTE FUNCTION system.update_updated_at();

-- Enable RLS on all 8 tables
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_logs ENABLE ROW LEVEL SECURITY;

-- Permissive anon policies (personal access without login)
CREATE POLICY "anon_all_user_settings" ON public.user_settings
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_routines" ON public.routines
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_weekly_plan" ON public.weekly_plan
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_workout_logs" ON public.workout_logs
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_ingredients" ON public.ingredients
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_recipes" ON public.recipes
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_recipe_ingredients" ON public.recipe_ingredients
  FOR ALL TO anon USING (true) WITH CHECK (true);

CREATE POLICY "anon_all_food_logs" ON public.food_logs
  FOR ALL TO anon USING (true) WITH CHECK (true);

-- Grant DML privileges to anon
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.user_settings,
  public.routines,
  public.weekly_plan,
  public.workout_logs,
  public.ingredients,
  public.recipes,
  public.recipe_ingredients,
  public.food_logs
TO anon;

-- Storage RLS policies for public bucket 'media'
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA storage TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO anon;

CREATE POLICY "media_anon_select" ON storage.objects
  FOR SELECT TO anon
  USING (bucket = 'media');

CREATE POLICY "media_anon_insert" ON storage.objects
  FOR INSERT TO anon
  WITH CHECK (bucket = 'media');

CREATE POLICY "media_anon_update" ON storage.objects
  FOR UPDATE TO anon
  USING (bucket = 'media')
  WITH CHECK (bucket = 'media');

CREATE POLICY "media_anon_delete" ON storage.objects
  FOR DELETE TO anon
  USING (bucket = 'media');

-- Seed default user_settings (1 row)
INSERT INTO public.user_settings (
  daily_calories_goal,
  daily_protein_goal,
  daily_carbs_goal,
  daily_fat_goal,
  weekly_workout_goal
) VALUES (2200, 150, 220, 70, 4);

-- Seed 7 rows in weekly_plan (0 = Lunes .. 6 = Domingo)
INSERT INTO public.weekly_plan (day_of_week, is_rest_day) VALUES
  (0, false),
  (1, false),
  (2, false),
  (3, false),
  (4, false),
  (5, false),
  (6, true);
