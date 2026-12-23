import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, Input, PhotoUpload, Sheet } from '../../components/ui';
import type {
  RecipeIngredientDraft,
  RecipeInput,
} from '../../hooks/useNutrition';
import { deleteMedia, uploadMedia } from '../../lib/storage';
import type { Ingredient, Recipe, RecipeIngredient } from '../../types/database';
import { formatMacroValue } from './constants';

export interface RecipeBuilderSheetProps {
  open: boolean;
  onClose: () => void;
  recipe?: Recipe | null;
  existingItems?: RecipeIngredient[];
  ingredients: Ingredient[];
  onSave: (
    input: RecipeInput,
    items: RecipeIngredientDraft[],
    existingId?: string,
    previousImageKey?: string | null
  ) => Promise<void>;
  saving?: boolean;
}

interface DraftRow {
  ingredient_id: string;
  quantity: string;
}

export function RecipeBuilderSheet({
  open,
  onClose,
  recipe = null,
  existingItems = [],
  ingredients,
  onSave,
  saving = false,
}: RecipeBuilderSheetProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [servings, setServings] = useState('1');
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [pickerIngredientId, setPickerIngredientId] = useState('');

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const recipeId = recipe?.id ?? null;
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevRecipeId, setPrevRecipeId] = useState<string | null>(recipeId);

  const ingredientMap = useMemo(() => {
    const map = new Map<string, Ingredient>();
    for (const ing of ingredients) {
      map.set(ing.id, ing);
    }
    return map;
  }, [ingredients]);

  if (open !== prevOpen || recipeId !== prevRecipeId) {
    setPrevOpen(open);
    setPrevRecipeId(recipeId);
    if (open) {
      setFormError(null);
      setUploadError(null);

      if (recipe) {
        setName(recipe.name);
        setDescription(recipe.description ?? '');
        setServings(String(recipe.servings || 1));
        setImageUrl(recipe.image_url);
        setImageKey(recipe.image_key);
        setRows(
          existingItems.map((ri) => ({
            ingredient_id: ri.ingredient_id,
            quantity: String(ri.quantity),
          }))
        );
      } else {
        setName('');
        setDescription('');
        setServings('1');
        setImageUrl(null);
        setImageKey(null);
        setRows([]);
      }

      setPickerIngredientId(ingredients[0]?.id ?? '');
    }
  }

  const totals = useMemo(() => {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;

    for (const row of rows) {
      const ing = ingredientMap.get(row.ingredient_id);
      if (!ing) continue;
      const qty = Math.max(0, Number(row.quantity) || 0);
      calories += Number(ing.calories) * qty;
      protein += Number(ing.protein) * qty;
      carbs += Number(ing.carbs) * qty;
      fat += Number(ing.fat) * qty;
    }

    const roundOne = (n: number) => Math.round(n * 10) / 10;
    return {
      calories: Math.round(calories),
      protein: roundOne(protein),
      carbs: roundOne(carbs),
      fat: roundOne(fat),
    };
  }, [rows, ingredientMap]);

  const servingsCount = Math.max(1, Number(servings) || 1);
  const perServing = {
    calories: Math.round(totals.calories / servingsCount),
    protein: totals.protein / servingsCount,
    carbs: totals.carbs / servingsCount,
    fat: totals.fat / servingsCount,
  };

  const handlePhotoSelect = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    const oldUnsavedKey =
      imageKey && imageKey !== recipe?.image_key ? imageKey : null;

    try {
      const uploaded = await uploadMedia(file);
      setImageUrl(uploaded.url);
      setImageKey(uploaded.key);
      if (oldUnsavedKey) {
        void deleteMedia(oldUnsavedKey).catch(() => {});
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Error al subir la foto'
      );
    } finally {
      setUploading(false);
    }
  };

  const handlePhotoRemove = () => {
    const unsavedKey =
      imageKey && imageKey !== recipe?.image_key ? imageKey : null;
    setImageUrl(null);
    setImageKey(null);
    if (unsavedKey) {
      void deleteMedia(unsavedKey).catch(() => {});
    }
  };

  const handleAddIngredient = () => {
    if (!pickerIngredientId) return;
    setRows((prev) => {
      const existingIdx = prev.findIndex(
        (r) => r.ingredient_id === pickerIngredientId
      );
      if (existingIdx >= 0) {
        return prev.map((r, idx) =>
          idx === existingIdx
            ? { ...r, quantity: String((Number(r.quantity) || 0) + 1) }
            : r
        );
      }
      return [...prev, { ingredient_id: pickerIngredientId, quantity: '1' }];
    });
  };

  const handleQuantityChange = (ingredientId: string, nextQty: string) => {
    setRows((prev) =>
      prev.map((r) =>
        r.ingredient_id === ingredientId ? { ...r, quantity: nextQty } : r
      )
    );
  };

  const handleRemoveRow = (ingredientId: string) => {
    setRows((prev) => prev.filter((r) => r.ingredient_id !== ingredientId));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('El nombre de la receta es obligatorio.');
      return;
    }

    const parsedServings = Math.round(Number(servings));
    if (!Number.isFinite(parsedServings) || parsedServings < 1) {
      setFormError('Las porciones deben ser al menos 1.');
      return;
    }

    if (rows.length === 0) {
      setFormError('Agrega al menos un ingrediente a la receta.');
      return;
    }

    const validItems: RecipeIngredientDraft[] = [];
    for (const row of rows) {
      const qty = Number(row.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        setFormError('Todas las cantidades de ingredientes deben ser mayores a 0.');
        return;
      }
      validItems.push({
        ingredient_id: row.ingredient_id,
        quantity: qty,
      });
    }

    const payload: RecipeInput = {
      name: name.trim(),
      description: description.trim() ? description.trim() : null,
      servings: parsedServings,
      total_calories: totals.calories,
      total_protein: totals.protein,
      total_carbs: totals.carbs,
      total_fat: totals.fat,
      image_url: imageUrl,
      image_key: imageKey,
    };

    try {
      await onSave(payload, validItems, recipe?.id, recipe?.image_key);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar la receta.'
      );
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={recipe ? 'Editar receta' : 'Nueva receta'}
      description="Combina ingredientes y calcula macros por porción."
      footer={
        <div className="flex gap-2.5">
          <Button
            type="button"
            variant="secondary"
            fullWidth
            onClick={onClose}
            disabled={saving || uploading}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            form="recipe-builder-form"
            variant="accent"
            fullWidth
            loading={saving}
            disabled={uploading}
          >
            {recipe ? 'Guardar receta' : 'Crear receta'}
          </Button>
        </div>
      }
    >
      <form
        id="recipe-builder-form"
        onSubmit={handleSubmit}
        className="space-y-3"
      >
        <PhotoUpload
          compact
          label="Foto (opcional)"
          value={imageUrl}
          onFileSelect={handlePhotoSelect}
          onRemove={handlePhotoRemove}
          loading={uploading}
          error={uploadError ?? undefined}
        />

        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2">
            <Input
              label="Nombre de la receta"
              placeholder="Ej. Bowl de pollo y arroz"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <Input
            label="Porciones"
            type="number"
            min="1"
            step="1"
            numeric
            value={servings}
            onChange={(e) => setServings(e.target.value)}
            required
          />
        </div>

        <Input
          label="Descripción (opcional)"
          placeholder="Notas o preparación breve"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <div className="space-y-2">
          <span className="block text-sm font-medium text-ink">
            Ingredientes
          </span>

          {ingredients.length === 0 ? (
            <p className="rounded-card border border-hairline bg-subtle/50 px-3.5 py-3 text-xs text-stone">
              Primero crea ingredientes en la pestaña Alimentos para armar tu
              receta.
            </p>
          ) : (
            <div className="flex items-center gap-2">
              <select
                aria-label="Seleccionar ingrediente"
                value={pickerIngredientId}
                onChange={(e) => setPickerIngredientId(e.target.value)}
                className="flex-1 min-h-[44px] rounded-xl border border-hairline bg-surface px-3 py-2 text-base text-ink focus:border-ink focus:outline-none"
              >
                {ingredients.map((ing) => (
                  <option key={ing.id} value={ing.id}>
                    {ing.name} ({ing.serving_size} {ing.serving_unit} ·{' '}
                    {ing.calories} kcal)
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="secondary"
                onClick={handleAddIngredient}
                leftIcon={<Plus className="h-4 w-4" strokeWidth={1.75} />}
              >
                Añadir
              </Button>
            </div>
          )}

          {rows.length > 0 && (
            <div className="rounded-card border border-hairline bg-surface divide-y divide-hairline overflow-hidden">
              {rows.map((row) => {
                const ing = ingredientMap.get(row.ingredient_id);
                if (!ing) return null;
                const qty = Math.max(0, Number(row.quantity) || 0);
                return (
                  <div
                    key={row.ingredient_id}
                    className="flex items-center gap-2.5 pl-3.5 pr-1.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {ing.name}
                      </p>
                      <p className="text-xs text-stone font-mono tabular-nums">
                        {ing.serving_size} {ing.serving_unit} × ·{' '}
                        {Math.round(ing.calories * qty)} kcal
                      </p>
                    </div>

                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      aria-label={`Cantidad de ${ing.name}`}
                      value={row.quantity}
                      onChange={(e) =>
                        handleQuantityChange(row.ingredient_id, e.target.value)
                      }
                      className="w-20 min-h-[44px] rounded-xl border border-hairline bg-surface px-2.5 text-center font-mono tabular-nums text-base text-ink focus:border-ink focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.ingredient_id)}
                      aria-label={`Quitar ${ing.name}`}
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-stone hover:text-danger hover:bg-subtle transition-colors"
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-card border border-hairline bg-subtle/50 divide-y divide-hairline">
          <div className="flex items-center justify-between px-3.5 py-2.5">
            <span className="text-xs font-medium text-stone">
              Total receta ({servingsCount} porc.)
            </span>
            <span className="font-mono tabular-nums text-sm font-semibold text-ink">
              {totals.calories} kcal
            </span>
          </div>
          <div className="flex items-center justify-between px-3.5 py-2.5 text-xs font-mono tabular-nums">
            <span className="text-stone">Por porción</span>
            <div className="flex items-center gap-2.5">
              <span className="font-semibold text-ink">
                {perServing.calories} kcal
              </span>
              <span className="text-protein">
                P {formatMacroValue(perServing.protein)}g
              </span>
              <span className="text-carbs">
                C {formatMacroValue(perServing.carbs)}g
              </span>
              <span className="text-fat">
                G {formatMacroValue(perServing.fat)}g
              </span>
            </div>
          </div>
        </div>

        {formError && (
          <p className="text-xs font-medium text-danger" role="alert">
            {formError}
          </p>
        )}
      </form>
    </Sheet>
  );
}
