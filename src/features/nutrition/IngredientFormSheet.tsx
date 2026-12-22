import { useState, type FormEvent } from 'react';
import { Button, Input, PhotoUpload, Sheet } from '../../components/ui';
import type { IngredientInput } from '../../hooks/useNutrition';
import { deleteMedia, uploadMedia } from '../../lib/storage';
import type { Ingredient } from '../../types/database';
import { SERVING_UNITS } from './constants';

export interface IngredientFormSheetProps {
  open: boolean;
  onClose: () => void;
  ingredient?: Ingredient | null;
  onSave: (
    input: IngredientInput,
    existingId?: string,
    previousImageKey?: string | null
  ) => Promise<void>;
  saving?: boolean;
}

export function IngredientFormSheet({
  open,
  onClose,
  ingredient = null,
  onSave,
  saving = false,
}: IngredientFormSheetProps) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [servingSize, setServingSize] = useState('100');
  const [servingUnit, setServingUnit] = useState('g');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('0');
  const [carbs, setCarbs] = useState('0');
  const [fat, setFat] = useState('0');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [prevOpen, setPrevOpen] = useState(open);
  const [prevIngredient, setPrevIngredient] = useState<Ingredient | null>(
    ingredient
  );

  if (open !== prevOpen || ingredient !== prevIngredient) {
    setPrevOpen(open);
    setPrevIngredient(ingredient);
    if (open) {
      setFormError(null);
      setUploadError(null);

      if (ingredient) {
        setName(ingredient.name);
        setBrand(ingredient.brand ?? '');
        setServingSize(String(ingredient.serving_size));
        setServingUnit(ingredient.serving_unit || 'g');
        setCalories(String(ingredient.calories));
        setProtein(String(ingredient.protein));
        setCarbs(String(ingredient.carbs));
        setFat(String(ingredient.fat));
        setImageUrl(ingredient.image_url);
        setImageKey(ingredient.image_key);
      } else {
        setName('');
        setBrand('');
        setServingSize('100');
        setServingUnit('g');
        setCalories('');
        setProtein('0');
        setCarbs('0');
        setFat('0');
        setImageUrl(null);
        setImageKey(null);
      }
    }
  }

  const handlePhotoSelect = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    const oldUnsavedKey =
      imageKey && imageKey !== ingredient?.image_key ? imageKey : null;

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
      imageKey && imageKey !== ingredient?.image_key ? imageKey : null;
    setImageUrl(null);
    setImageKey(null);
    if (unsavedKey) {
      void deleteMedia(unsavedKey).catch(() => {});
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('El nombre es obligatorio.');
      return;
    }

    const sizeNum = Number(servingSize);
    const calNum = Number(calories);
    if (!Number.isFinite(sizeNum) || sizeNum <= 0) {
      setFormError('La porción debe ser mayor a 0.');
      return;
    }
    if (!Number.isFinite(calNum) || calNum < 0 || calories === '') {
      setFormError('Ingresa las calorías por porción.');
      return;
    }

    const payload: IngredientInput = {
      name: name.trim(),
      brand: brand.trim() ? brand.trim() : null,
      serving_size: sizeNum,
      serving_unit: servingUnit,
      calories: Math.round(calNum),
      protein: Math.max(0, Number(protein) || 0),
      carbs: Math.max(0, Number(carbs) || 0),
      fat: Math.max(0, Number(fat) || 0),
      image_url: imageUrl,
      image_key: imageKey,
    };

    try {
      await onSave(payload, ingredient?.id, ingredient?.image_key);
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar el ingrediente.'
      );
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={ingredient ? 'Editar ingrediente' : 'Nuevo ingrediente'}
      description="Valores nutricionales por porción."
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
            form="ingredient-form"
            variant="primary"
            fullWidth
            loading={saving}
            disabled={uploading}
          >
            {ingredient ? 'Guardar cambios' : 'Crear ingrediente'}
          </Button>
        </div>
      }
    >
      <form id="ingredient-form" onSubmit={handleSubmit} className="space-y-3">
        <PhotoUpload
          compact
          label="Foto (opcional)"
          value={imageUrl}
          onFileSelect={handlePhotoSelect}
          onRemove={handlePhotoRemove}
          loading={uploading}
          error={uploadError ?? undefined}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <Input
            label="Nombre"
            placeholder="Ej. Pechuga de pollo"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Marca (opc.)"
            placeholder="Ej. Quaker, Genérico"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Input
            label="Porción"
            type="number"
            min="0.1"
            step="0.1"
            numeric
            value={servingSize}
            onChange={(e) => setServingSize(e.target.value)}
            required
          />
          <div className="space-y-1">
            <label
              htmlFor="ingredient-unit"
              className="block text-xs font-medium text-ink/90"
            >
              Unidad
            </label>
            <select
              id="ingredient-unit"
              value={servingUnit}
              onChange={(e) => setServingUnit(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-hairline bg-surface px-2.5 py-2 text-base text-ink focus:border-ink focus:outline-none"
            >
              {SERVING_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Calorías"
            type="number"
            min="0"
            step="1"
            numeric
            unit="kcal"
            placeholder="0"
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Input
            label="Proteína"
            type="number"
            min="0"
            step="0.1"
            numeric
            unit="g"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
          />
          <Input
            label="Carbs"
            type="number"
            min="0"
            step="0.1"
            numeric
            unit="g"
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
          />
          <Input
            label="Grasas"
            type="number"
            min="0"
            step="0.1"
            numeric
            unit="g"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
          />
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
