import { useId, useMemo, useState } from 'react';
import { BookOpen, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button, EmptyState, Input } from '../../components/ui';
import type { Recipe, RecipeIngredient } from '../../types/database';
import { formatMacroValue } from './constants';

export interface RecipeListProps {
  recipes: Recipe[];
  recipeIngredients: RecipeIngredient[];
  onCreate: () => void;
  onEdit: (recipe: Recipe) => void;
  onDelete: (recipe: Recipe) => void;
  onQuickLog: (recipe: Recipe) => void;
  busy?: boolean;
}

export function RecipeList({
  recipes,
  recipeIngredients,
  onCreate,
  onEdit,
  onDelete,
  onQuickLog,
  busy = false,
}: RecipeListProps) {
  const searchId = useId();
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const itemCountByRecipe = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ri of recipeIngredients) {
      counts.set(ri.recipe_id, (counts.get(ri.recipe_id) ?? 0) + 1);
    }
    return counts;
  }, [recipeIngredients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.description && r.description.toLowerCase().includes(q))
    );
  }, [recipes, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <search className="relative flex-1">
          <label htmlFor={searchId} className="sr-only">
            Buscar recetas
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-stone"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            id={searchId}
            type="search"
            enterKeyHint="search"
            autoCorrect="off"
            placeholder="Buscar receta…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 border-[#62626C]"
          />
        </search>
        <Button
          variant="primary"
          onClick={onCreate}
          leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
        >
          Nueva
        </Button>
      </div>

      {recipes.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" strokeWidth={1.75} />}
          title="Sin recetas guardadas"
          description="Combina tus ingredientes en recetas con cálculo automático por porción."
          action={
            <Button variant="accent" onClick={onCreate}>
              Crear primera receta
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <div className="rounded-card border border-hairline bg-surface px-4 py-8 text-center text-sm text-stone">
          No se encontraron recetas para «{search}».
        </div>
      ) : (
        <div className="rounded-card border border-hairline bg-surface divide-y divide-hairline overflow-hidden">
          {filtered.map((recipe) => {
            const servings = Math.max(1, recipe.servings || 1);
            const perCal = Math.round(recipe.total_calories / servings);
            const perPro = recipe.total_protein / servings;
            const perCarbs = recipe.total_carbs / servings;
            const perFat = recipe.total_fat / servings;
            const ingCount = itemCountByRecipe.get(recipe.id) ?? 0;
            const isConfirming = confirmDeleteId === recipe.id;

            return (
              <div key={recipe.id} className="pl-3.5 pr-1.5 py-2.5 space-y-2">
                <div className="flex items-center gap-3">
                  {recipe.image_url ? (
                    <img
                      src={recipe.image_url}
                      alt={recipe.name}
                      width={48}
                      height={48}
                      loading="lazy"
                      decoding="async"
                      className="h-12 w-12 shrink-0 rounded-lg object-cover border border-hairline"
                    />
                  ) : (
                    <div
                      className="h-12 w-12 shrink-0 rounded-lg bg-subtle flex items-center justify-center text-stone"
                      aria-hidden="true"
                    >
                      <BookOpen className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {recipe.name}
                    </p>
                    <p className="truncate text-xs text-stone font-mono tabular-nums">
                      {servings} porc. · {ingCount} ing.
                    </p>
                    <p className="mt-0.5 text-xs font-mono tabular-nums text-stone">
                      <span className="font-semibold text-ink">
                        {perCal} kcal/porc.
                      </span>{' '}
                      · <span className="text-protein">P {formatMacroValue(perPro)}g</span>{' '}
                      · <span className="text-carbs">C {formatMacroValue(perCarbs)}g</span>{' '}
                      · <span className="text-fat">G {formatMacroValue(perFat)}g</span>
                    </p>
                  </div>

                  {!isConfirming && (
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => onQuickLog(recipe)}
                        disabled={busy}
                        aria-label={`Registrar ${recipe.name} en comida`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-terracotta hover:bg-subtle transition-colors disabled:opacity-50"
                      >
                        <Plus className="h-5 w-5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(recipe)}
                        disabled={busy}
                        aria-label={`Editar ${recipe.name}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors disabled:opacity-50"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(recipe.id)}
                        disabled={busy}
                        aria-label={`Eliminar ${recipe.name}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-subtle transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>

                {isConfirming && (
                  <div className="flex items-center justify-end gap-2 pr-2 pt-1">
                    <span className="text-xs text-stone mr-auto">¿Eliminar receta?</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setConfirmDeleteId(null)}
                      disabled={busy}
                    >
                      Cancelar
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      loading={busy}
                      onClick={() => {
                        onDelete(recipe);
                        setConfirmDeleteId(null);
                      }}
                    >
                      Eliminar
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
