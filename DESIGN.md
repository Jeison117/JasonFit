# JasonFit — Design System (`DESIGN.md`)

**JasonFit** is a personal, mobile-first fitness & nutrition PWA built in Spanish (`lang="es"`). Its visual language follows an **Operate** register grounded in pure dark-mode clarity, precision, and restraint: obsidian surfaces, crisp hairline structure, `Inter` UI typography, tabular monospace metrics, and zero decorative clutter.

---

## 1. Color Tokens (Dark Mode Only)

| Token | Hex | Usage |
|---|---|---|
| `--bg-canvas` (`canvas`) | `#0B0B0C` | Obsidian app background |
| `--bg-surface` (`surface`) | `#141416` | Elevated surface for cards, sheets, inputs, and bottom nav |
| `--bg-subtle` (`subtle`) | `#1C1C20` | Soft recessed surface (segmented tab track, secondary button hover, photo dropzone) |
| `--border-hairline` (`hairline`) | `#26262B` | `1px solid` structural dividers, borders, and progress tracks |
| `--text-ink` (`ink`) | `#F4F4F5` | Crisp off-white primary text, active labels, primary button fill |
| `--text-stone` (`stone`) | `#9A9AA3` | Muted stone secondary labels, units, metadata (high contrast on `#0B0B0C` and `#141416`) |
| `--accent-terracotta` (`terracotta`) | `#E8613C` | Training actions, active streaks, primary CTA highlights |
| `--accent-protein` (`protein`) | `#4E8CC2` | Protein macro indicator & progress bar |
| `--accent-carbs` (`carbs`) | `#DCA048` | Carbohydrates macro indicator & progress bar |
| `--accent-fat` (`fat`) | `#9A7EC2` | Fat macro indicator & progress bar |
| `--status-success` (`success`) | `#3EA363` | Completed workouts, goal reached |
| `--status-danger` (`danger`) | `#E05A4F` | Destructive actions, validation errors |

### Color Rules
- **Total dark mode**: `color-scheme: dark` with `#0B0B0C` canvas and `#141416` surfaces.
- **No purple/blue SaaS gradients.** Surfaces are flat `#0B0B0C` or `#141416`.
- **Contrast on fills**: On `#F4F4F5` (`bg-ink`) primary buttons, use `#0B0B0C` text (`text-[#0B0B0C]`). On `#E8613C` (`bg-terracotta`) or `#E05A4F` (`bg-danger`), use `#FFFFFF` text.
- **Semantic macro colors** are used strictly for data encoding (macro bars, compact badges, numeric dots) — never as decorative page backgrounds.

---

## 2. Typography

Loaded via Google Fonts in `index.html`:

- **Body / UI & Headings (`font-sans`)**: `Inter` (400, 500, 600, 700). Used for all headings (`font-semibold tracking-[-0.02em]`), controls, labels, lists, sheet headers, and body copy.
- **Metrics / Tabular Data (`font-mono`)**: `JetBrains Mono` (500, 600) with `font-variant-numeric: tabular-nums`. Used strictly for quantities, calories, macros (`g`), weights (`kg`), sets/reps, durations (`min`), and streak counts.

---

## 3. Layout, Elevation & Rhythm

- **Mobile-First Shell**: Centered `max-w-md mx-auto` (`448px`) column on `#0B0B0C` canvas, `min-h-[100dvh]`, with safe-area padding (`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`) for iOS/Android PWA standalone mode.
- **Elevation Once**: Use either a `1px solid #26262B` hairline border **or** a subtle shadow (for floating bottom sheets/nav) — never both on the same element.
- **No Nested Cards**: Group related items with `1px solid #26262B` hairline dividers (`divide-y divide-hairline`) inside a single surface rather than placing cards inside cards.
- **Touch Targets**: Every interactive control (`Button`, tab item, icon button, list row action, photo picker) enforces a minimum `44px × 44px` hit area (`min-h-[44px]`).
- **Spacing**: Tight internal grouping (`gap-2` / `8px`), generous section separation (`space-y-6` / `24px`).

---

## 4. Anti-Slop Rules (Strict)

1. **No nested cards** or identical icon+heading+text card grids.
2. **No kickers/eyebrows** above every section heading. Let the heading speak.
3. **No icon tiles** (rounded colored squares with icons) above headings.
4. **No gradient text**, glassmorphism blur, side-stripe borders, or hard offset shadows.
5. **No emoji** standing in for UI icons — use `lucide-react` with consistent `1.75` stroke width.
6. **No modal-by-reflex**: Use bottom `Sheet` drawers for creation/editing flows on mobile so thumb reach stays natural.
7. **Theme browser surfaces**: Custom `::selection` (`#E8613C` / `#FFFFFF`), `caret-color: #E8613C`, clean `:focus-visible` ring (`2px solid #E8613C` with `2px` offset), and dark scrollbars.

---

## 5. Core UI Primitives (`src/components/ui/`)

- `Button` — Variants: `primary` (`#F4F4F5` ink fill with `#0B0B0C` text), `accent` (`#E8613C` terracotta with `#FFFFFF` text), `secondary` (`#141416` + hairline), `ghost`, `danger`. Sizes: `sm` (`min-h-[44px]` touch target), `md`, `lg`.
- `Input` — Labeled text/number input with optional unit suffix (`g`, `kcal`, `kg`, `min`), helper/error text, `44px+` height, `tabular-nums` option for numeric inputs.
- `Sheet` — Mobile-first bottom sheet (with drag handle, backdrop, ESC/backdrop close, `max-h-[90dvh]` scrollable body, sticky header, optional footer).
- `Tabs` — Crisp segmented control on `#1C1C20` track with `#141416` active pill and `44px` touch height.
- `ProgressBar` — Hairline `6px` or `8px` horizontal track (`#26262B`) with smooth fill in `terracotta`, `ink`, `protein`, `carbs`, `fat`, or `success`.
- `PhotoUpload` — `44px+` accessible file picker (`accept="image/*"`) with live image preview, remove/replace controls, loading state, and `lucide-react` camera icon.
- `EmptyState` — Clean empty state with optional icon, `Inter` semibold title, concise description, and primary action button.

---

## 6. Navigation Shell (`src/components/layout/AppShell.tsx`)

Fixed bottom navigation bar (`max-w-md mx-auto`, `border-t border-hairline`, `#141416` surface with safe-area bottom inset) featuring 4 tabs:
- **Hoy** (`hoy`) — Daily dashboard: streak, today's scheduled workout, calorie & macro progress.
- **Entreno** (`entreno`) — Routines, weekly planner, active workout logging, history.
- **Nutrición** (`nutricion`) — Daily food log, ingredient catalog, recipes with photos.
- **Ajustes** (`ajustes`) — Daily calorie/macro goals & weekly workout target.
