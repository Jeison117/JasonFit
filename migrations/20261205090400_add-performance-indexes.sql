-- Performance indexes for JasonFit frequent queries
CREATE INDEX IF NOT EXISTS workout_logs_date_completed_idx
  ON public.workout_logs (log_date DESC, completed_at DESC);

CREATE INDEX IF NOT EXISTS food_logs_date_logged_idx
  ON public.food_logs (log_date, logged_at ASC);

CREATE INDEX IF NOT EXISTS ingredients_name_idx
  ON public.ingredients (name);

CREATE INDEX IF NOT EXISTS recipes_name_idx
  ON public.recipes (name);
