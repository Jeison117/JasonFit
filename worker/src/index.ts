import {
  getOrCreateSettings,
  mapRoutine,
  mapWeeklyPlan,
  mapWorkoutLog,
  nowISO,
  sanitizeCompletedExercises,
  sanitizeExercises,
  toFiniteNumber,
  toNullableString,
} from './db.ts';
import {
  handleDeleteMedia,
  handleGetMedia,
  handleUploadMedia,
} from './media.ts';
import { handleTts } from './tts.ts';
import type {
  EntryType,
  Env,
  FoodLog,
  Ingredient,
  MealType,
  Recipe,
  RecipeIngredient,
  RecipeInput,
  RecipeInputItem,
  RoutineRow,
  UserSettings,
  WeeklyPlanRow,
  WorkoutLogRow,
} from './types.ts';

const DEFAULT_ALLOWED_ORIGINS =
  'https://jasonfit.vercel.app,http://localhost:5173,http://localhost:4173';

const VALID_MEAL_TYPES = new Set<string>([
  'desayuno',
  'almuerzo',
  'cena',
  'snack',
]);

const VALID_ENTRY_TYPES = new Set<string>(['ingredient', 'recipe', 'quick']);

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function buildCorsHeaders(request: Request, env: Env): HeadersInit {
  const origin = request.headers.get('Origin');
  const rawList = env.ALLOWED_ORIGINS || DEFAULT_ALLOWED_ORIGINS;
  const allowed = rawList
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-API-Key, X-Filename',
    'Vary': 'Origin',
  };

  if (origin && allowed.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
}

function createJsonResponder(corsHeaders: HeadersInit) {
  return (data: unknown, status = 200): Response => {
    const headers = new Headers(corsHeaders);
    headers.set('Content-Type', 'application/json; charset=utf-8');
    return new Response(JSON.stringify(data), { status, headers });
  };
}

function noContent(corsHeaders: HeadersInit): Response {
  return new Response(null, { status: 204, headers: corsHeaders });
}

async function verifyApiKey(request: Request, env: Env): Promise<boolean> {
  const provided = request.headers.get('X-API-Key');
  const expected = env.API_KEY;
  if (!provided || !expected) return false;

  const encoder = new TextEncoder();
  const [providedHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(provided)),
    crypto.subtle.digest('SHA-256', encoder.encode(expected)),
  ]);

  return crypto.subtle.timingSafeEqual(providedHash, expectedHash);
}

async function readJsonBody(
  request: Request
): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await request.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function safeDecodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

async function handleRequest(request: Request, env: Env): Promise<Response> {
  const corsHeaders = buildCorsHeaders(request, env);
  const json = createJsonResponder(corsHeaders);

  if (request.method === 'OPTIONS') {
    return noContent(corsHeaders);
  }

  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method;

  // Public routes
  if (method === 'GET' && pathname === '/api/health') {
    return json({ ok: true, service: 'jasonfit-api' }, 200);
  }

  if (method === 'GET' && pathname.startsWith('/api/media/')) {
    const rawKey = pathname.slice('/api/media/'.length);
    const key = safeDecodeSegment(rawKey);
    if (key === null) {
      return json({ error: 'Clave de archivo inválida.' }, 400);
    }
    return handleGetMedia(key, env, corsHeaders, json);
  }

  // Protected API routes
  if (!pathname.startsWith('/api/')) {
    return json({ error: 'Ruta no encontrada' }, 404);
  }

  const authorized = await verifyApiKey(request, env);
  if (!authorized) {
    return json({ error: 'No autorizado' }, 401);
  }

  // Text-to-Speech (Workers AI + R2 cache)
  if (method === 'POST' && pathname === '/api/tts') {
    return handleTts(request, env, corsHeaders, json);
  }

  // Media write/delete
  if (method === 'POST' && pathname === '/api/media') {
    return handleUploadMedia(request, env, json);
  }

  if (method === 'DELETE' && pathname.startsWith('/api/media/')) {
    const rawKey = pathname.slice('/api/media/'.length);
    const key = safeDecodeSegment(rawKey);
    if (key === null) {
      return json({ error: 'Clave de archivo inválida.' }, 400);
    }
    return handleDeleteMedia(key, env, corsHeaders, json);
  }

  // Settings
  if (method === 'GET' && pathname === '/api/settings') {
    const settings = await getOrCreateSettings(env.DB);
    return json(settings, 200);
  }

  const settingsMatch = pathname.match(/^\/api\/settings\/([^/]+)$/);
  if (method === 'PATCH' && settingsMatch) {
    const id = safeDecodeSegment(settingsMatch[1]);
    if (!id) return json({ error: 'ID inválido' }, 400);

    const existing = await env.DB.prepare(
      'SELECT * FROM user_settings WHERE id = ?'
    )
      .bind(id)
      .first<UserSettings>();

    if (!existing) {
      return json({ error: 'Configuración no encontrada' }, 404);
    }

    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const updatedAt = nowISO();
    const dailyCalories =
      body.daily_calories_goal !== undefined
        ? Math.round(toFiniteNumber(body.daily_calories_goal, existing.daily_calories_goal))
        : existing.daily_calories_goal;
    const dailyProtein =
      body.daily_protein_goal !== undefined
        ? Math.round(toFiniteNumber(body.daily_protein_goal, existing.daily_protein_goal))
        : existing.daily_protein_goal;
    const dailyCarbs =
      body.daily_carbs_goal !== undefined
        ? Math.round(toFiniteNumber(body.daily_carbs_goal, existing.daily_carbs_goal))
        : existing.daily_carbs_goal;
    const dailyFat =
      body.daily_fat_goal !== undefined
        ? Math.round(toFiniteNumber(body.daily_fat_goal, existing.daily_fat_goal))
        : existing.daily_fat_goal;
    const weeklyWorkout =
      body.weekly_workout_goal !== undefined
        ? Math.round(toFiniteNumber(body.weekly_workout_goal, existing.weekly_workout_goal))
        : existing.weekly_workout_goal;

    await env.DB.prepare(
      `UPDATE user_settings
       SET daily_calories_goal = ?,
           daily_protein_goal = ?,
           daily_carbs_goal = ?,
           daily_fat_goal = ?,
           weekly_workout_goal = ?,
           updated_at = ?
       WHERE id = ?`
    )
      .bind(
        dailyCalories,
        dailyProtein,
        dailyCarbs,
        dailyFat,
        weeklyWorkout,
        updatedAt,
        id
      )
      .run();

    const updated: UserSettings = {
      id,
      daily_calories_goal: dailyCalories,
      daily_protein_goal: dailyProtein,
      daily_carbs_goal: dailyCarbs,
      daily_fat_goal: dailyFat,
      weekly_workout_goal: weeklyWorkout,
      updated_at: updatedAt,
    };

    return json(updated, 200);
  }

  // Training aggregate
  if (method === 'GET' && pathname === '/api/training') {
    const from = url.searchParams.get('from');
    const logsStmt = from
      ? env.DB.prepare(
          'SELECT * FROM workout_logs WHERE log_date >= ? ORDER BY log_date DESC, completed_at DESC'
        ).bind(from)
      : env.DB.prepare(
          'SELECT * FROM workout_logs ORDER BY log_date DESC, completed_at DESC'
        );

    const [routinesRes, weeklyPlanRes, workoutLogsRes] = await env.DB.batch([
      env.DB.prepare('SELECT * FROM routines ORDER BY created_at ASC'),
      env.DB.prepare('SELECT * FROM weekly_plan ORDER BY day_of_week ASC'),
      logsStmt,
    ]);

    const routines = (routinesRes.results as unknown as RoutineRow[]).map(
      mapRoutine
    );
    const weeklyPlan = (
      weeklyPlanRes.results as unknown as WeeklyPlanRow[]
    ).map(mapWeeklyPlan);
    const workoutLogs = (
      workoutLogsRes.results as unknown as WorkoutLogRow[]
    ).map(mapWorkoutLog);

    return json({ routines, weeklyPlan, workoutLogs }, 200);
  }

  // Routines CRUD
  if (method === 'POST' && pathname === '/api/routines') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const name = toNullableString(body.name);
    if (!name) return json({ error: 'El nombre de la rutina es obligatorio' }, 400);

    const id = crypto.randomUUID();
    const now = nowISO();
    const description = toNullableString(body.description);
    const category = toNullableString(body.category);
    const estimatedMinutes = Math.max(
      1,
      Math.round(toFiniteNumber(body.estimated_minutes, 45))
    );
    const videoUrl = toNullableString(body.video_url);
    const exercises = sanitizeExercises(body.exercises);

    await env.DB.prepare(
      `INSERT INTO routines (
        id, name, description, category, estimated_minutes, video_url, exercises, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        name,
        description,
        category,
        estimatedMinutes,
        videoUrl,
        JSON.stringify(exercises),
        now,
        now
      )
      .run();

    const row = await env.DB.prepare('SELECT * FROM routines WHERE id = ?')
      .bind(id)
      .first<RoutineRow>();

    if (!row) {
      throw new Error('No se pudo leer la rutina recién creada.');
    }

    return json(mapRoutine(row), 201);
  }

  const routineMatch = pathname.match(/^\/api\/routines\/([^/]+)$/);
  if (routineMatch) {
    const id = safeDecodeSegment(routineMatch[1]);
    if (!id) return json({ error: 'ID inválido' }, 400);

    if (method === 'PATCH') {
      const existing = await env.DB.prepare(
        'SELECT * FROM routines WHERE id = ?'
      )
        .bind(id)
        .first<RoutineRow>();

      if (!existing) {
        return json({ error: 'Rutina no encontrada' }, 404);
      }

      const body = await readJsonBody(request);
      if (!body) return json({ error: 'JSON inválido' }, 400);

      const name =
        body.name !== undefined
          ? toNullableString(body.name) ?? existing.name
          : existing.name;
      const estimatedMinutes =
        body.estimated_minutes !== undefined
          ? Math.max(
              1,
              Math.round(
                toFiniteNumber(body.estimated_minutes, existing.estimated_minutes)
              )
            )
          : existing.estimated_minutes;
      const videoUrl =
        body.video_url !== undefined
          ? toNullableString(body.video_url)
          : existing.video_url;
      const exercisesJson =
        body.exercises !== undefined
          ? JSON.stringify(sanitizeExercises(body.exercises))
          : existing.exercises;
      const updatedAt = nowISO();

      await env.DB.prepare(
        `UPDATE routines
         SET name = ?, estimated_minutes = ?, video_url = ?, exercises = ?, updated_at = ?
         WHERE id = ?`
      )
        .bind(name, estimatedMinutes, videoUrl, exercisesJson, updatedAt, id)
        .run();

      const updated = await env.DB.prepare(
        'SELECT * FROM routines WHERE id = ?'
      )
        .bind(id)
        .first<RoutineRow>();

      if (!updated) {
        return json({ error: 'Rutina no encontrada' }, 404);
      }

      return json(mapRoutine(updated), 200);
    }

    if (method === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare(
          'UPDATE weekly_plan SET routine_id = NULL WHERE routine_id = ?'
        ).bind(id),
        env.DB.prepare(
          'UPDATE workout_logs SET routine_id = NULL WHERE routine_id = ?'
        ).bind(id),
        env.DB.prepare('DELETE FROM routines WHERE id = ?').bind(id),
      ]);
      return noContent(corsHeaders);
    }
  }

  // Weekly plan
  const weeklyPlanMatch = pathname.match(/^\/api\/weekly-plan\/([^/]+)$/);
  if (method === 'PUT' && weeklyPlanMatch) {
    const rawDay = safeDecodeSegment(weeklyPlanMatch[1]);
    if (rawDay === null || !/^[0-6]$/.test(rawDay)) {
      return json({ error: 'dayOfWeek debe ser un entero entre 0 y 6' }, 400);
    }
    const dayOfWeek = Number(rawDay);

    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const isRestDay = Boolean(body.is_rest_day);
    const routineId = isRestDay ? null : toNullableString(body.routine_id);
    const notes = toNullableString(body.notes);
    const id = `plan-day-${dayOfWeek}`;

    await env.DB.prepare(
      `INSERT INTO weekly_plan (id, day_of_week, routine_id, is_rest_day, notes)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(day_of_week) DO UPDATE SET
         routine_id = excluded.routine_id,
         is_rest_day = excluded.is_rest_day,
         notes = excluded.notes`
    )
      .bind(id, dayOfWeek, routineId, isRestDay ? 1 : 0, notes)
      .run();

    const row = await env.DB.prepare(
      'SELECT * FROM weekly_plan WHERE day_of_week = ?'
    )
      .bind(dayOfWeek)
      .first<WeeklyPlanRow>();

    if (!row) {
      throw new Error('No se pudo leer el plan semanal actualizado.');
    }

    return json(mapWeeklyPlan(row), 200);
  }

  // Workout logs
  if (method === 'POST' && pathname === '/api/workout-logs') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const logDate = toNullableString(body.log_date);
    const routineName = toNullableString(body.routine_name);
    if (!logDate || !DATE_REGEX.test(logDate)) {
      return json({ error: 'log_date debe tener formato YYYY-MM-DD' }, 400);
    }
    if (!routineName) {
      return json({ error: 'routine_name es obligatorio' }, 400);
    }

    const id = crypto.randomUUID();
    const routineId = toNullableString(body.routine_id);
    const durationMinutes = Math.max(
      1,
      Math.round(toFiniteNumber(body.duration_minutes, 45))
    );
    const notes = toNullableString(body.notes);
    const completedAt = toNullableString(body.completed_at) ?? nowISO();
    const exercisesCompleted = sanitizeCompletedExercises(
      body.exercises_completed
    );

    await env.DB.prepare(
      `INSERT INTO workout_logs (
        id, log_date, routine_id, routine_name, duration_minutes, exercises_completed, notes, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        logDate,
        routineId,
        routineName,
        durationMinutes,
        JSON.stringify(exercisesCompleted),
        notes,
        completedAt
      )
      .run();

    const row = await env.DB.prepare('SELECT * FROM workout_logs WHERE id = ?')
      .bind(id)
      .first<WorkoutLogRow>();

    if (!row) {
      throw new Error('No se pudo leer el entrenamiento recién creado.');
    }

    return json(mapWorkoutLog(row), 201);
  }

  const workoutLogMatch = pathname.match(/^\/api\/workout-logs\/([^/]+)$/);
  if (method === 'DELETE' && workoutLogMatch) {
    const id = safeDecodeSegment(workoutLogMatch[1]);
    if (!id) return json({ error: 'ID inválido' }, 400);

    await env.DB.prepare('DELETE FROM workout_logs WHERE id = ?')
      .bind(id)
      .run();
    return noContent(corsHeaders);
  }

  // Nutrition catalog
  if (method === 'GET' && pathname === '/api/nutrition/catalog') {
    const [ingredientsRes, recipesRes, recipeIngredientsRes] =
      await env.DB.batch([
        env.DB.prepare('SELECT * FROM ingredients ORDER BY name ASC'),
        env.DB.prepare('SELECT * FROM recipes ORDER BY name ASC'),
        env.DB.prepare('SELECT * FROM recipe_ingredients'),
      ]);

    return json(
      {
        ingredients: ingredientsRes.results as unknown as Ingredient[],
        recipes: recipesRes.results as unknown as Recipe[],
        recipeIngredients:
          recipeIngredientsRes.results as unknown as RecipeIngredient[],
      },
      200
    );
  }

  // Food logs
  if (method === 'GET' && pathname === '/api/food-logs') {
    const date = url.searchParams.get('date');
    if (!date || !DATE_REGEX.test(date)) {
      return json({ error: 'El parámetro date (YYYY-MM-DD) es obligatorio' }, 400);
    }

    const res = await env.DB.prepare(
      'SELECT * FROM food_logs WHERE log_date = ? ORDER BY logged_at ASC'
    )
      .bind(date)
      .all<FoodLog>();

    return json(res.results, 200);
  }

  if (method === 'POST' && pathname === '/api/food-logs') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const logDate = toNullableString(body.log_date);
    const mealType = toNullableString(body.meal_type);
    const entryType = toNullableString(body.entry_type);
    const name = toNullableString(body.name);

    if (!logDate || !DATE_REGEX.test(logDate)) {
      return json({ error: 'log_date debe tener formato YYYY-MM-DD' }, 400);
    }
    if (!mealType || !VALID_MEAL_TYPES.has(mealType)) {
      return json({ error: 'meal_type inválido' }, 400);
    }
    if (!entryType || !VALID_ENTRY_TYPES.has(entryType)) {
      return json({ error: 'entry_type inválido' }, 400);
    }
    if (!name) {
      return json({ error: 'name es obligatorio' }, 400);
    }

    const id = crypto.randomUUID();
    const loggedAt = toNullableString(body.logged_at) ?? nowISO();

    const row: FoodLog = {
      id,
      log_date: logDate,
      meal_type: mealType as MealType,
      entry_type: entryType as EntryType,
      ingredient_id: toNullableString(body.ingredient_id),
      recipe_id: toNullableString(body.recipe_id),
      name,
      quantity: toFiniteNumber(body.quantity, 1),
      calories: toFiniteNumber(body.calories, 0),
      protein: toFiniteNumber(body.protein, 0),
      fat: toFiniteNumber(body.fat, 0),
      carbs: toFiniteNumber(body.carbs, 0),
      image_url: toNullableString(body.image_url),
      logged_at: loggedAt,
    };

    await env.DB.prepare(
      `INSERT INTO food_logs (
        id, log_date, meal_type, entry_type, ingredient_id, recipe_id,
        name, quantity, calories, protein, fat, carbs, image_url, logged_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        row.id,
        row.log_date,
        row.meal_type,
        row.entry_type,
        row.ingredient_id,
        row.recipe_id,
        row.name,
        row.quantity,
        row.calories,
        row.protein,
        row.fat,
        row.carbs,
        row.image_url,
        row.logged_at
      )
      .run();

    return json(row, 201);
  }

  const foodLogMatch = pathname.match(/^\/api\/food-logs\/([^/]+)$/);
  if (method === 'DELETE' && foodLogMatch) {
    const id = safeDecodeSegment(foodLogMatch[1]);
    if (!id) return json({ error: 'ID inválido' }, 400);

    await env.DB.prepare('DELETE FROM food_logs WHERE id = ?').bind(id).run();
    return noContent(corsHeaders);
  }

  // Ingredients CRUD
  if (method === 'POST' && pathname === '/api/ingredients') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const name = toNullableString(body.name);
    if (!name) return json({ error: 'name es obligatorio' }, 400);

    const id = crypto.randomUUID();
    const createdAt = nowISO();

    const row: Ingredient = {
      id,
      name,
      brand: toNullableString(body.brand),
      serving_size: toFiniteNumber(body.serving_size, 100),
      serving_unit: toNullableString(body.serving_unit) ?? 'g',
      calories: toFiniteNumber(body.calories, 0),
      protein: toFiniteNumber(body.protein, 0),
      fat: toFiniteNumber(body.fat, 0),
      carbs: toFiniteNumber(body.carbs, 0),
      image_url: toNullableString(body.image_url),
      image_key: toNullableString(body.image_key),
      created_at: createdAt,
    };

    await env.DB.prepare(
      `INSERT INTO ingredients (
        id, name, brand, serving_size, serving_unit, calories, protein, fat, carbs, image_url, image_key, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        row.id,
        row.name,
        row.brand,
        row.serving_size,
        row.serving_unit,
        row.calories,
        row.protein,
        row.fat,
        row.carbs,
        row.image_url,
        row.image_key,
        row.created_at
      )
      .run();

    return json(row, 201);
  }

  const ingredientMatch = pathname.match(/^\/api\/ingredients\/([^/]+)$/);
  if (ingredientMatch) {
    const id = safeDecodeSegment(ingredientMatch[1]);
    if (!id) return json({ error: 'ID inválido' }, 400);

    if (method === 'PUT') {
      const existing = await env.DB.prepare(
        'SELECT * FROM ingredients WHERE id = ?'
      )
        .bind(id)
        .first<Ingredient>();

      if (!existing) {
        return json({ error: 'Ingrediente no encontrado' }, 404);
      }

      const body = await readJsonBody(request);
      if (!body) return json({ error: 'JSON inválido' }, 400);

      const updated: Ingredient = {
        id,
        name: toNullableString(body.name) ?? existing.name,
        brand:
          body.brand !== undefined
            ? toNullableString(body.brand)
            : existing.brand,
        serving_size:
          body.serving_size !== undefined
            ? toFiniteNumber(body.serving_size, existing.serving_size)
            : existing.serving_size,
        serving_unit:
          body.serving_unit !== undefined
            ? toNullableString(body.serving_unit) ?? existing.serving_unit
            : existing.serving_unit,
        calories:
          body.calories !== undefined
            ? toFiniteNumber(body.calories, existing.calories)
            : existing.calories,
        protein:
          body.protein !== undefined
            ? toFiniteNumber(body.protein, existing.protein)
            : existing.protein,
        fat:
          body.fat !== undefined
            ? toFiniteNumber(body.fat, existing.fat)
            : existing.fat,
        carbs:
          body.carbs !== undefined
            ? toFiniteNumber(body.carbs, existing.carbs)
            : existing.carbs,
        image_url:
          body.image_url !== undefined
            ? toNullableString(body.image_url)
            : existing.image_url,
        image_key:
          body.image_key !== undefined
            ? toNullableString(body.image_key)
            : existing.image_key,
        created_at: existing.created_at,
      };

      await env.DB.prepare(
        `UPDATE ingredients
         SET name = ?, brand = ?, serving_size = ?, serving_unit = ?,
             calories = ?, protein = ?, fat = ?, carbs = ?,
             image_url = ?, image_key = ?
         WHERE id = ?`
      )
        .bind(
          updated.name,
          updated.brand,
          updated.serving_size,
          updated.serving_unit,
          updated.calories,
          updated.protein,
          updated.fat,
          updated.carbs,
          updated.image_url,
          updated.image_key,
          id
        )
        .run();

      return json(updated, 200);
    }

    if (method === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare(
          'DELETE FROM recipe_ingredients WHERE ingredient_id = ?'
        ).bind(id),
        env.DB.prepare(
          'UPDATE food_logs SET ingredient_id = NULL WHERE ingredient_id = ?'
        ).bind(id),
        env.DB.prepare('DELETE FROM ingredients WHERE id = ?').bind(id),
      ]);
      return noContent(corsHeaders);
    }
  }

  // Recipes CRUD
  if (method === 'POST' && pathname === '/api/recipes') {
    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const recipeInput = body.recipe as RecipeInput | undefined;
    const rawItems = Array.isArray(body.items)
      ? (body.items as RecipeInputItem[])
      : [];

    const name = toNullableString(recipeInput?.name);
    if (!name) return json({ error: 'recipe.name es obligatorio' }, 400);

    const recipeId = crypto.randomUUID();
    const createdAt = nowISO();

    const recipe: Recipe = {
      id: recipeId,
      name,
      description: toNullableString(recipeInput?.description),
      servings: toFiniteNumber(recipeInput?.servings, 1),
      total_calories: toFiniteNumber(recipeInput?.total_calories, 0),
      total_protein: toFiniteNumber(recipeInput?.total_protein, 0),
      total_fat: toFiniteNumber(recipeInput?.total_fat, 0),
      total_carbs: toFiniteNumber(recipeInput?.total_carbs, 0),
      image_url: toNullableString(recipeInput?.image_url),
      image_key: toNullableString(recipeInput?.image_key),
      created_at: createdAt,
    };

    const items: RecipeIngredient[] = rawItems
      .filter(
        (item) =>
          item &&
          typeof item.ingredient_id === 'string' &&
          item.ingredient_id.trim().length > 0
      )
      .map((item) => ({
        id: crypto.randomUUID(),
        recipe_id: recipeId,
        ingredient_id: item.ingredient_id,
        quantity: toFiniteNumber(item.quantity, 1),
      }));

    const statements: D1PreparedStatement[] = [
      env.DB.prepare(
        `INSERT INTO recipes (
          id, name, description, servings, total_calories, total_protein, total_fat, total_carbs, image_url, image_key, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        recipe.id,
        recipe.name,
        recipe.description,
        recipe.servings,
        recipe.total_calories,
        recipe.total_protein,
        recipe.total_fat,
        recipe.total_carbs,
        recipe.image_url,
        recipe.image_key,
        recipe.created_at
      ),
      ...items.map((item) =>
        env.DB.prepare(
          'INSERT INTO recipe_ingredients (id, recipe_id, ingredient_id, quantity) VALUES (?, ?, ?, ?)'
        ).bind(item.id, item.recipe_id, item.ingredient_id, item.quantity)
      ),
    ];

    await env.DB.batch(statements);
    return json({ recipe, items }, 201);
  }

  const recipeTotalsMatch = pathname.match(/^\/api\/recipes\/([^/]+)\/totals$/);
  if (method === 'PATCH' && recipeTotalsMatch) {
    const id = safeDecodeSegment(recipeTotalsMatch[1]);
    if (!id) return json({ error: 'ID inválido' }, 400);

    const existing = await env.DB.prepare('SELECT * FROM recipes WHERE id = ?')
      .bind(id)
      .first<Recipe>();

    if (!existing) {
      return json({ error: 'Receta no encontrada' }, 404);
    }

    const body = await readJsonBody(request);
    if (!body) return json({ error: 'JSON inválido' }, 400);

    const updated: Recipe = {
      ...existing,
      total_calories:
        body.total_calories !== undefined
          ? toFiniteNumber(body.total_calories, existing.total_calories)
          : existing.total_calories,
      total_protein:
        body.total_protein !== undefined
          ? toFiniteNumber(body.total_protein, existing.total_protein)
          : existing.total_protein,
      total_carbs:
        body.total_carbs !== undefined
          ? toFiniteNumber(body.total_carbs, existing.total_carbs)
          : existing.total_carbs,
      total_fat:
        body.total_fat !== undefined
          ? toFiniteNumber(body.total_fat, existing.total_fat)
          : existing.total_fat,
    };

    await env.DB.prepare(
      `UPDATE recipes
       SET total_calories = ?, total_protein = ?, total_carbs = ?, total_fat = ?
       WHERE id = ?`
    )
      .bind(
        updated.total_calories,
        updated.total_protein,
        updated.total_carbs,
        updated.total_fat,
        id
      )
      .run();

    return json(updated, 200);
  }

  const recipeMatch = pathname.match(/^\/api\/recipes\/([^/]+)$/);
  if (recipeMatch) {
    const id = safeDecodeSegment(recipeMatch[1]);
    if (!id) return json({ error: 'ID inválido' }, 400);

    if (method === 'PUT') {
      const existing = await env.DB.prepare(
        'SELECT * FROM recipes WHERE id = ?'
      )
        .bind(id)
        .first<Recipe>();

      if (!existing) {
        return json({ error: 'Receta no encontrada' }, 404);
      }

      const body = await readJsonBody(request);
      if (!body) return json({ error: 'JSON inválido' }, 400);

      const recipeInput = body.recipe as RecipeInput | undefined;
      const rawItems = Array.isArray(body.items)
        ? (body.items as RecipeInputItem[])
        : [];

      const recipe: Recipe = {
        id,
        name: toNullableString(recipeInput?.name) ?? existing.name,
        description:
          recipeInput?.description !== undefined
            ? toNullableString(recipeInput.description)
            : existing.description,
        servings:
          recipeInput?.servings !== undefined
            ? toFiniteNumber(recipeInput.servings, existing.servings)
            : existing.servings,
        total_calories:
          recipeInput?.total_calories !== undefined
            ? toFiniteNumber(recipeInput.total_calories, existing.total_calories)
            : existing.total_calories,
        total_protein:
          recipeInput?.total_protein !== undefined
            ? toFiniteNumber(recipeInput.total_protein, existing.total_protein)
            : existing.total_protein,
        total_fat:
          recipeInput?.total_fat !== undefined
            ? toFiniteNumber(recipeInput.total_fat, existing.total_fat)
            : existing.total_fat,
        total_carbs:
          recipeInput?.total_carbs !== undefined
            ? toFiniteNumber(recipeInput.total_carbs, existing.total_carbs)
            : existing.total_carbs,
        image_url:
          recipeInput?.image_url !== undefined
            ? toNullableString(recipeInput.image_url)
            : existing.image_url,
        image_key:
          recipeInput?.image_key !== undefined
            ? toNullableString(recipeInput.image_key)
            : existing.image_key,
        created_at: existing.created_at,
      };

      const items: RecipeIngredient[] = rawItems
        .filter(
          (item) =>
            item &&
            typeof item.ingredient_id === 'string' &&
            item.ingredient_id.trim().length > 0
        )
        .map((item) => ({
          id: crypto.randomUUID(),
          recipe_id: id,
          ingredient_id: item.ingredient_id,
          quantity: toFiniteNumber(item.quantity, 1),
        }));

      const statements: D1PreparedStatement[] = [
        env.DB.prepare(
          `UPDATE recipes
           SET name = ?, description = ?, servings = ?,
               total_calories = ?, total_protein = ?, total_fat = ?, total_carbs = ?,
               image_url = ?, image_key = ?
           WHERE id = ?`
        ).bind(
          recipe.name,
          recipe.description,
          recipe.servings,
          recipe.total_calories,
          recipe.total_protein,
          recipe.total_fat,
          recipe.total_carbs,
          recipe.image_url,
          recipe.image_key,
          id
        ),
        env.DB.prepare(
          'DELETE FROM recipe_ingredients WHERE recipe_id = ?'
        ).bind(id),
        ...items.map((item) =>
          env.DB.prepare(
            'INSERT INTO recipe_ingredients (id, recipe_id, ingredient_id, quantity) VALUES (?, ?, ?, ?)'
          ).bind(item.id, item.recipe_id, item.ingredient_id, item.quantity)
        ),
      ];

      await env.DB.batch(statements);
      return json({ recipe, items }, 200);
    }

    if (method === 'DELETE') {
      await env.DB.batch([
        env.DB.prepare(
          'DELETE FROM recipe_ingredients WHERE recipe_id = ?'
        ).bind(id),
        env.DB.prepare(
          'UPDATE food_logs SET recipe_id = NULL WHERE recipe_id = ?'
        ).bind(id),
        env.DB.prepare('DELETE FROM recipes WHERE id = ?').bind(id),
      ]);
      return noContent(corsHeaders);
    }
  }

  return json({ error: 'Ruta no encontrada' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handleRequest(request, env);
    } catch (err) {
      const url = new URL(request.url);
      console.error(
        JSON.stringify({
          event: 'unhandled_error',
          path: url.pathname,
          method: request.method,
          error: err instanceof Error ? err.message : String(err),
        })
      );
      const corsHeaders = buildCorsHeaders(request, env);
      const json = createJsonResponder(corsHeaders);
      return json({ error: 'Error interno del servidor' }, 500);
    }
  },
};
