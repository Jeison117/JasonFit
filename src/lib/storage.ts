import { insforge } from './insforge';

const MAX_IMAGE_DIMENSION = 1080;
const WEBP_QUALITY = 0.82;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface UploadedMedia {
  url: string;
  key: string;
}

/**
 * Compress and resize large camera/gallery photos to WebP (<= 1080px)
 * so uploads over mobile connections are fast and storage stays lean.
 */
async function compressImageFile(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return file;
  }

  // Skip compression for already-small files (< 120 KB)
  if (file.size < 120 * 1024) {
    return file;
  }

  try {
    const bitmap = await createImageBitmap(file);
    const maxSide = Math.max(bitmap.width, bitmap.height);
    const scale = maxSide > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / maxSide : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return file;
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY)
    );

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
  } catch {
    return file;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) {
        reject(new Error('No se pudo leer la imagen seleccionada.'));
        return;
      }
      resolve(result.slice(commaIdx + 1));
    };
    reader.onerror = () => {
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Upload an image file to the public `media` bucket via the `media-storage` Edge Function.
 * Always returns both `url` (for display) and `key` (for deletion).
 */
export async function uploadMedia(file: File): Promise<UploadedMedia> {
  const optimizedFile = await compressImageFile(file);

  if (optimizedFile.size > MAX_UPLOAD_BYTES) {
    throw new Error('La imagen supera el límite máximo de 5 MB.');
  }

  const base64 = await fileToBase64(optimizedFile);

  const { data, error } = await insforge.functions.invoke<{
    url: string;
    key: string;
  }>('media-storage', {
    body: {
      action: 'upload',
      filename: optimizedFile.name,
      mimeType: optimizedFile.type || 'image/webp',
      base64,
    },
  });

  if (error || !data?.url || !data?.key) {
    throw new Error(error?.message ?? 'Error al subir la imagen');
  }

  return {
    url: data.url,
    key: data.key,
  };
}

/**
 * Remove a media object from the `media` bucket by its storage key via `media-storage`.
 */
export async function deleteMedia(key: string): Promise<void> {
  if (!key) return;
  const { error } = await insforge.functions.invoke('media-storage', {
    body: {
      action: 'delete',
      key,
    },
  });
  if (error) {
    throw new Error(error.message ?? 'Error al eliminar la imagen');
  }
}
