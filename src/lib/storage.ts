import { insforge } from './insforge';

const MEDIA_BUCKET = 'media';

export interface UploadedMedia {
  url: string;
  key: string;
}

/**
 * Upload an image/media file to the public `media` bucket.
 * Always returns both `url` (for display) and `key` (for deletion).
 */
export async function uploadMedia(file: File): Promise<UploadedMedia> {
  const { data, error } = await insforge.storage
    .from(MEDIA_BUCKET)
    .uploadAuto(file);

  if (error || !data) {
    throw new Error(error?.message ?? 'Error al subir archivo a storage');
  }

  return {
    url: data.url,
    key: data.key,
  };
}

/**
 * Remove a media object from the `media` bucket by its storage key.
 */
export async function deleteMedia(key: string): Promise<void> {
  if (!key) return;
  const { error } = await insforge.storage.from(MEDIA_BUCKET).remove(key);
  if (error) {
    throw new Error(error.message ?? 'Error al eliminar archivo de storage');
  }
}
