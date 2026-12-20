import { apiRequest } from './api';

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

/**
 * Upload an image file to Cloudflare R2 via the Worker API (`POST /api/media`).
 * Always returns both `url` (for display) and `key` (for deletion).
 */
export async function uploadMedia(file: File): Promise<UploadedMedia> {
  const optimizedFile = await compressImageFile(file);

  if (optimizedFile.size > MAX_UPLOAD_BYTES) {
    throw new Error('La imagen supera el límite máximo de 5 MB.');
  }

  const formData = new FormData();
  formData.append('file', optimizedFile);

  const data = await apiRequest<UploadedMedia>('/api/media', {
    method: 'POST',
    body: formData,
  });

  if (!data?.url || !data?.key) {
    throw new Error('Error al subir la imagen');
  }

  return {
    url: data.url,
    key: data.key,
  };
}

/**
 * Remove a media object from Cloudflare R2 by its storage key (`DELETE /api/media/:key`).
 */
export async function deleteMedia(key: string): Promise<void> {
  if (!key) return;
  await apiRequest<void>(`/api/media/${encodeURIComponent(key)}`, {
    method: 'DELETE',
  });
}
