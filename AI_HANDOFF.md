# AI HANDOFF — JasonFit

> Documento de transferencia técnica y funcional para cualquier agente IA o desarrollador que retome **JasonFit**. Contiene la arquitectura completa, esquema de base de datos, sistema de diseño, flujo de estado, despliegue y restricciones clave.

---

## 1. Visión General del Producto

**JasonFit** es una **PWA personal mobile-first** en español para el seguimiento diario de **entrenamiento** (rutinas con video de YouTube, plan semanal, rachas y cumplimiento) y **nutrición** (calorías, macros, catálogo de ingredientes con fotos y constructor de recetas con cálculo automático por porción).

### Principios y Restricciones Innegociables
- **Acceso personal directo (sin login)**: no existe pantalla de autenticación; las políticas RLS en InsForge permiten acceso completo al rol `anon`.
- **Modo oscuro total (dark-mode only)**: no existe tema claro. Canvas `#0B0B0C`, superficies `#141416`, texto `#F4F4F5`.
- **Estilo minimalista y moderno** inspirado en `pbakaus/impeccable`: sin tarjetas redundantes, tipografía limpia **Inter** (`JetBrains Mono` con `tabular-nums` para cifras), objetivos táctiles mínimos de `44×44 px`.
- **Idioma**: toda la interfaz, etiquetas, errores y fechas están en **español**.
- **Sin datos de ejemplo**: la base de datos arranca limpia para uso real.

---

## 2. Stack Tecnológico

| Capa | Tecnología | Versión / Detalle |
| :--- | :--- | :--- |
| **Framework UI** | React + TypeScript | React `19.3.1`, TypeScript `~7.0.2` |
| **Bundler** | Vite | `8.4.0` con `manualChunks` (`insforge`, `icons`) |
| **Estilos** | Tailwind CSS | `3.4.19` + PostCSS + Autoprefixer |
| **Iconos** | `lucide-react` | `1.83.0` (`strokeWidth={1.75}` estándar) |
| **Linter** | `oxlint` | `1.94.0` (`npm run lint`) |
| **Backend / DB / Storage** | InsForge (`@insforge/sdk`) | `1.5.2` (PostgreSQL + Storage público `media`) |
| **Hosting / CI-CD** | Vercel + GitHub | Auto-deploy desde rama `main` |

---

## 3. Arquitectura de Frontend y Flujo de Datos

```mermaid
flowchart TD
    UI["AppShell (4 tabs: Hoy, Entreno, Nutrición, Ajustes)"]
    APP["App.tsx (Única fuente de verdad)"]
    S["useSettings()"]
    T["useTraining()"]
    N["useNutrition()"]
    CACHE["src/lib/cache.ts (localStorage jasonfit:v1:*)"]
    STORAGE["src/lib/storage.ts (Compresión WebP ≤1080px)"]
    DB[("InsForge PostgreSQL (8 tablas)")]
    BUCKET[("InsForge Storage (bucket: media)")]

    APP --> UI
    APP --> S & T & N
    S & T & N <--> CACHE
    S & T & N <--> DB
    UI --> STORAGE --> BUCKET
```

### Decisiones Clave de Rendimiento
1. **Única fuente de verdad en `App.tsx`**: `useSettings`, `useTraining` y `useNutrition` se instancian **una sola vez** en `App.tsx` y se pasan por props a `DashboardView`, `TrainingView` y `NutritionView`. Cambiar de pestaña produce **0 peticiones HTTP** y **0 parpadeos de esqueletos**.
2. **Hidratación instantánea (`stale-while-revalidate`)**: `src/lib/cache.ts` guarda snapshots en `localStorage` bajo el prefijo `jasonfit:v1:*` (`settings`, `training`, `nutrition:catalog`, `nutrition:todayLogs`). Al abrir la app se pinta en `0 ms` y sincroniza en segundo plano.
3. **Catálogo separado del diario en `useNutrition.ts`**:
   - `ingredients`, `recipes` y `recipe_ingredients` se cargan **una sola vez** al iniciar.
   - Cambiar `selectedDate` (ayer/mañana) consulta **únicamente** `food_logs` para esa fecha y lo cachea en memoria (`Map<dateStr, FoodLog[]>`).
   - `todayFoodLogs` se mantiene siempre sincronizado con el día actual para que `Hoy` no pierda sus calorías si en `Nutrición` se consulta otra fecha.
4. **Actualizaciones optimistas (Optimistic UI)**: editar un día del plan semanal, guardar metas, o eliminar rutinas, sesiones o registros de comida actualiza el estado local y el caché al instante (`< 16 ms`) con rollback automático si falla la petición.
5. **Integridad de macros en recetas**: al editar o eliminar un `Ingredient`, `useNutrition.ts` recalcula y persiste automáticamente `total_calories`, `total_protein`, `total_carbs` y `total_fat` en todas las recetas que lo contienen.
6. **Compresión de imágenes en cliente**: `src/lib/storage.ts` convierte y redimensiona fotos (`> 120 KB`) mediante `<canvas>` a **WebP** (`≤ 1080px`, calidad `0.82`) antes de subirlas a InsForge Storage.

---

## 4. Estructura del Repositorio

```text
fit-track-pwa/
├── index.html                          # PWA meta tags, Google Fonts (Inter + JetBrains Mono), favicon/apple-touch-icon PNG
├── vite.config.ts                      # Code-splitting manualChunks (insforge, icons)
├── tailwind.config.js                  # Tokens de color oscuro, radios y sombras
├── package.json                        # Scripts: dev, build, lint, preview
├── .env                                # VITE_INSFORGE_URL y VITE_INSFORGE_ANON_KEY (no commitear secretos)
├── public/
│   ├── manifest.webmanifest            # PWA standalone dark (#0B0B0C)
│   ├── icon-512.png                    # Icono PWA 512×512
│   ├── icon-192.png                    # Icono PWA 192×192
│   ├── apple-touch-icon.png            # Icono iOS 180×180
│   └── favicon.png                     # Favicon 64×64
├── migrations/
│   ├── 20261129044943_init-pulso-schema.sql      # 8 tablas, RLS, grants, triggers, seeds base
│   ├── 20261204032059_add-routine-video-url.sql  # Columna video_url TEXT en routines
│   └── 20261205090400_add-performance-indexes.sql # Índices compuestos de rendimiento
└── src/
    ├── main.tsx                        # Entrada React
    ├── index.css                       # Variables CSS dark-mode, safe-area y animaciones de Sheet
    ├── App.tsx                         # Shell principal, estado compartido y modales globales desde Hoy
    ├── types/database.ts               # Interfaces TypeScript de las 8 tablas
    ├── lib/
    │   ├── insforge.ts                 # Cliente createClient(@insforge/sdk)
    │   ├── cache.ts                    # Helper localStorage (readCache / writeCache)
    │   └── storage.ts                  # uploadMedia (con compresión WebP) y deleteMedia
    ├── hooks/
    │   ├── useSettings.ts              # Metas diarias y meta semanal de sesiones
    │   ├── useTraining.ts              # Rutinas, plan semanal, workout_logs, rachas y cumplimiento
    │   └── useNutrition.ts             # Catálogo (alimentos/recetas) + diario por fecha + todayFoodLogs
    ├── components/
    │   ├── layout/AppShell.tsx         # Top bar "JasonFit" + Bottom nav de 4 pestañas
    │   └── ui/                         # Button, EmptyState, Input, PhotoUpload, ProgressBar, Sheet, Tabs
    └── features/
        ├── dashboard/
        │   ├── DashboardView.tsx       # Inicio: Racha + calendario GitHub, Entreno de hoy, Nutrición de hoy (+ botón)
        │   └── StreakContributionGrid.tsx # Matriz compacta estilo GitHub del mes actual (verde/rojo/negro)
        ├── training/
        │   ├── TrainingView.tsx        # Cabecera, barra de cumplimiento semanal y sub-tabs (Plan/Rutinas/Historial)
        │   ├── StreakBanner.tsx        # Barra compacta de cumplimiento semanal (%)
        │   ├── WeeklyPlanner.tsx       # Plan Lunes–Domingo con editor en Sheet
        │   ├── RoutineList.tsx         # Lista de rutinas con enlace directo a YouTube y confirmación de borrado
        │   ├── RoutineFormSheet.tsx    # Formulario minimalista de 3 campos (nombre, minutos, URL YouTube)
        │   ├── WorkoutLoggerSheet.tsx  # Registro rápido de sesión (rutina o libre, fecha, duración, notas)
        │   ├── ComplianceCalendar.tsx  # Calendario mensual en Historial (verde/rojo/negro) + sesiones recientes
        │   └── constants.ts            # Días de semana, nombres de meses y formateo corto
        ├── nutrition/
        │   ├── NutritionView.tsx       # Sub-tabs Diario / Alimentos / Recetas + selector de fecha
        │   ├── DailyCaloriesSummary.tsx # Calorías del día + barras de Proteína, Carbs y Grasas
        │   ├── MealLogList.tsx         # Comidas agrupadas (Desayuno, Almuerzo, Cena, Snack)
        │   ├── QuickAddFoodSheet.tsx   # Modal para registrar Alimento, Receta o Entrada Rápida
        │   ├── IngredientList.tsx      # Catálogo buscable con fotos y confirmación inline de borrado
        │   ├── IngredientFormSheet.tsx # CRUD de ingredientes con foto y macros por porción
        │   ├── RecipeList.tsx          # Lista de recetas con calorías/macros por porción y confirmación de borrado
        │   ├── RecipeBuilderSheet.tsx  # Constructor de recetas con suma automática de ingredientes y foto
        │   └── constants.ts            # MEAL_OPTIONS, SERVING_UNITS, getSuggestedMealType, formateo
        └── settings/
            └── SettingsView.tsx        # Formulario de metas diarias (kcal, P/C/G) y meta semanal de entreno
```

---

## 5. Base de Datos y Storage (InsForge)

- **Proyecto InsForge**: `pulso-fit-app` (`c76ddcea-39ba-4738-86cf-c7145e2901e5`)
- **Bucket Storage**: `media` (público, con políticas RLS `SELECT/INSERT/UPDATE/DELETE` para `anon`).

### Tablas (`public.*`)
1. **`user_settings`**: 1 fila de metas personales (`daily_calories_goal`, `daily_protein_goal`, `daily_carbs_goal`, `daily_fat_goal`, `weekly_workout_goal`).
2. **`routines`**: rutinas simplificadas (`name`, `estimated_minutes`, `video_url`; columnas heredadas `description`, `category`, `exercises` se guardan nulas/vacías por compatibilidad).
3. **`weekly_plan`**: 7 filas fijas (`day_of_week` `0 = Lunes` .. `6 = Domingo`, `routine_id` FK `ON DELETE SET NULL`, `is_rest_day`, `notes`).
4. **`workout_logs`**: historial de sesiones (`log_date`, `routine_id`, `routine_name`, `duration_minutes`, `notes`, `completed_at`). La app consulta los últimos 365 días.
5. **`ingredients`**: catálogo de alimentos (`name`, `brand`, `serving_size`, `serving_unit`, `calories`, `protein`, `fat`, `carbs`, `image_url`, `image_key`).
6. **`recipes`**: recetas con totales agregados (`name`, `description`, `servings`, `total_calories`, `total_protein`, `total_fat`, `total_carbs`, `image_url`, `image_key`).
7. **`recipe_ingredients`**: tabla pivote (`recipe_id` `ON DELETE CASCADE`, `ingredient_id` `ON DELETE CASCADE`, `quantity`).
8. **`food_logs`**: diario diario por fecha (`log_date`, `meal_type` in `desayuno|almuerzo|cena|snack`, `entry_type` in `ingredient|recipe|quick`, `ingredient_id`, `recipe_id`, `name`, `quantity`, `calories`, `protein`, `fat`, `carbs`, `image_url`, `logged_at`).

### Índices Activos
- `workout_logs_log_date_idx (log_date DESC)` y `workout_logs_date_completed_idx (log_date DESC, completed_at DESC)`
- `food_logs_log_date_idx (log_date DESC)` y `food_logs_date_logged_idx (log_date, logged_at ASC)`
- `recipe_ingredients_recipe_id_idx (recipe_id)`
- `ingredients_name_idx (name)` y `recipes_name_idx (name)`

---

## 6. Sistema de Diseño

### Tokens Principales (`tailwind.config.js` y `src/index.css`)
- **Fondos**: `canvas` `#0B0B0C` · `surface` `#141416` · `subtle` `#1C1C20`
- **Bordes**: `hairline` `#26262B`
- **Texto**: `ink` `#F4F4F5` · `stone` `#9A9AA3`
- **Acentos**: `terracotta` `#E8613C` (acción principal) · `success` `#3EA363` · `danger` `#E05A4F`
- **Macros**: `protein` `#4E8CC2` · `carbs` `#DCA048` · `fat` `#9A7EC2`
- **Tipografía**: `Inter` para interfaz y encabezados; `JetBrains Mono` con `tabular-nums` para números y fechas.
- **Radios**: `rounded-card` (`14px`), `rounded-sheet` (`20px`).

### Semántica del Calendario de Racha (Estilo GitHub)
En `StreakContributionGrid.tsx` (Inicio) y `ComplianceCalendar.tsx` (Historial):
- **Verde (`#39D353`)**: día con entrenamiento registrado.
- **Rojo (`#EF4444`)**: día pasado sin entrenar que no era día de descanso.
- **Negro (`#050506` con borde `#242429`)**: día marcado como descanso en `weekly_plan` (no rompe la racha).
- **Gris oscuro (`#161B22`)**: días futuros del mes actual (con borde destacado para `Hoy` si aún no se registra).

---

## 7. Funcionalidades por Pestaña

1. **`Hoy` (`DashboardView.tsx`)**:
   - Sin título de fecha ni cabecera "Hoy" (para maximizar espacio vertical).
   - **Racha actual**: layout horizontal compacto con racha actual, mejor racha y cuadrícula estilo GitHub del mes actual (`11×11 px`, etiquetas `Lun / Mié / Vie`, sin números internos).
   - **Entreno de hoy**: muestra rutina asignada con minutos, botón directo al enlace de YouTube (`Ir al entrenamiento`) y botón `Registrar` que abre `WorkoutLoggerSheet` directamente desde Inicio.
   - **Nutrición de hoy**: resumen de calorías restantes/excedidas (barra roja si excede), macros (`Proteína`, `Carbs`, `Grasas`) y botón `+` en el encabezado que abre `QuickAddFoodSheet` con sugerencia horaria automática (`getSuggestedMealType`).
2. **`Entreno` (`TrainingView.tsx`)**:
   - Barra compacta de **Cumplimiento semanal** (solo porcentaje `%`, sin textos largos).
   - Sub-pestañas: **Plan semanal** (7 días editables en Sheet), **Rutinas** (formulario de solo 3 campos: nombre, minutos, enlace YouTube) e **Historial** (calendario mensual + sesiones recientes).
3. **`Nutrición` (`NutritionView.tsx`)**:
   - Sub-pestañas: **Diario** (selector de fecha, resumen calórico y bloques por comida), **Alimentos** (CRUD con foto y macros) y **Recetas** (constructor multi-ingrediente con foto y cálculo por porción).
4. **`Ajustes` (`SettingsView.tsx`)**:
   - Configuración de metas diarias de calorías, proteína, carbohidratos, grasas (con equivalencia calórica en vivo) y meta semanal de sesiones (`1–7`).

---

## 8. Comandos, Variables de Entorno y Despliegue

### Variables de Entorno (`.env` local y Vercel Environment Variables)
```env
VITE_INSFORGE_URL=<URL del proyecto InsForge>
VITE_INSFORGE_ANON_KEY=<Anon Key del proyecto InsForge>
```

### Comandos Frecuentes (Windows PowerShell)
```powershell
# Desarrollo local (http://localhost:5173)
npm run dev

# Linter y compilación estricta de producción
npm run lint
npm run build

# Aplicar migraciones SQL en InsForge
npx -y @insforge/cli db migrations up --all
```

### Despliegue
- **Repositorio GitHub**: `https://github.com/Jeison117/JasonFit.git` (rama `main`).
- **Vercel**: proyecto `jasonfit` (`prj_EAaJ3KFu92rSoCfpIvH5XUDnWdfp`), URL de producción `https://jasonfit.vercel.app`. Cada `git push origin main` despliega automáticamente.

---

## 9. Reglas y Trampas Conocidas (Gotchas) para el Siguiente Agente IA

1. **Formato de inserts en InsForge SDK**: usar siempre formato de arreglo `insforge.database.from('tabla').insert([payload])`, nunca un objeto suelto.
2. **Nombres de migraciones InsForge**: solo minúsculas, números y guiones (`add-performance-indexes`, nunca guiones bajos en el nombre base) y ejecutar siempre vía `npx -y @insforge/cli db migrations up --all`.
3. **Reseteo de Sheets**: nunca incluir arrays de catálogo (`ingredients`, `recipes`, `existingItems`) en las dependencias del `useEffect` de inicialización de un formulario modal (`QuickAddFoodSheet`, `RecipeBuilderSheet`), o los refrescos en segundo plano borrarán lo que el usuario esté escribiendo.
4. **Zoom en Safari iOS**: mantener `text-base` (`16px`) en todos los `<input>` y `<select>` de formularios para evitar auto-zoom móvil sin bloquear la accesibilidad del viewport.
5. **Fechas locales**: usar siempre `toLocalDateString()` / `getTodayISO()` (zona horaria local `YYYY-MM-DD`) y **nunca** `new Date().toISOString().slice(0, 10)`, que desplaza el día en zonas horarias negativas (UTC-5).
6. **Imágenes en Storage**: al reemplazar o eliminar un ingrediente o receta con foto, eliminar el objeto antiguo usando `deleteMedia(image_key)` (siempre guardar ambos: `image_url` e `image_key`).
