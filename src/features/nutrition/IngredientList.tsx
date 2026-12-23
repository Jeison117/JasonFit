import { useId, useMemo, useState } from 'react';
import { Apple, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Button, EmptyState, Input } from '../../components/ui';
import type { Ingredient } from '../../types/database';
import { formatMacroValue } from './constants';

export interface IngredientListProps {
  ingredients: Ingredient[];
  onCreate: () => void;
  onEdit: (ingredient: Ingredient) => void;
  onDelete: (ingredient: Ingredient) => void;
  onQuickLog: (ingredient: Ingredient) => void;
  busy?: boolean;
}

export function IngredientList({
  ingredients,
  onCreate,
  onEdit,
  onDelete,
  onQuickLog,
  busy = false,
}: IngredientListProps) {
  const searchId = useId();
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ingredients;
    return ingredients.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.brand && item.brand.toLowerCase().includes(q))
    );
  }, [ingredients, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <search className="relative flex-1">
          <label htmlFor={searchId} className="sr-only">
            Buscar ingredientes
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
            placeholder="Buscar alimento…"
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
          Nuevo
        </Button>
      </div>

      {ingredients.length === 0 ? (
        <EmptyState
          icon={<Apple className="h-6 w-6" strokeWidth={1.75} />}
          title="Sin ingredientes guardados"
          description="Crea tu catálogo de alimentos con sus macros y foto para registrarlos rápido."
          action={
            <Button variant="accent" onClick={onCreate}>
              Crear primer ingrediente
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <div className="rounded-card border border-hairline bg-surface px-4 py-8 text-center text-sm text-stone">
          No se encontraron alimentos para «{search}».
        </div>
      ) : (
        <div className="rounded-card border border-hairline bg-surface divide-y divide-hairline overflow-hidden">
          {filtered.map((item) => {
            const isConfirming = confirmDeleteId === item.id;
            return (
              <div key={item.id} className="pl-3.5 pr-1.5 py-2.5 space-y-2">
                <div className="flex items-center gap-3">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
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
                      <Apple className="h-5 w-5" strokeWidth={1.75} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {item.name}
                    </p>
                    <p className="truncate text-xs text-stone">
                      <span className="font-mono tabular-nums">
                        {item.serving_size} {item.serving_unit}
                      </span>
                      {item.brand ? ` · ${item.brand}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs font-mono tabular-nums text-stone">
                      <span className="font-semibold text-ink">
                        {item.calories} kcal
                      </span>{' '}
                      · <span className="text-protein">P {formatMacroValue(item.protein)}g</span>{' '}
                      · <span className="text-carbs">C {formatMacroValue(item.carbs)}g</span>{' '}
                      · <span className="text-fat">G {formatMacroValue(item.fat)}g</span>
                    </p>
                  </div>

                  {!isConfirming && (
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        onClick={() => onQuickLog(item)}
                        disabled={busy}
                        aria-label={`Registrar ${item.name} en comida`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-terracotta hover:bg-subtle transition-colors disabled:opacity-50"
                      >
                        <Plus className="h-5 w-5" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        disabled={busy}
                        aria-label={`Editar ${item.name}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-ink hover:bg-subtle transition-colors disabled:opacity-50"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        disabled={busy}
                        aria-label={`Eliminar ${item.name}`}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-subtle transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>

                {isConfirming && (
                  <div className="flex items-center justify-end gap-2 pr-2 pt-1">
                    <span className="text-xs text-stone mr-auto">¿Eliminar alimento?</span>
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
                        onDelete(item);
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
