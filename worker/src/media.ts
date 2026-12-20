import type { Env } from './types.ts';

const MAX_MEDIA_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Readonly<Record<string, string>> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MEDIA_KEY_REGEX = /^[a-zA-Z0-9._-]{1,120}$/;

export function isValidMediaKey(key: string): boolean {
  return MEDIA_KEY_REGEX.test(key) && !key.includes('..');
}

function normalizeContentType(raw: string | null): string {
  if (!raw) return '';
  return raw.split(';')[0].trim().toLowerCase();
}

export async function handleUploadMedia(
  request: Request,
  env: Env,
  json: (data: unknown, status?: number) => Response
): Promise<Response> {
  const headerType = normalizeContentType(request.headers.get('Content-Type'));
  let contentType = '';
  let bodyBuffer: ArrayBuffer;

  if (headerType === 'multipart/form-data') {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return json({ error: 'Cuerpo multipart/form-data inválido.' }, 400);
    }

    const file = formData.get('file');
    if (!(file instanceof File)) {
      return json({ error: 'El campo "file" es obligatorio.' }, 400);
    }

    contentType = normalizeContentType(file.type);
    if (!(contentType in MIME_TO_EXT)) {
      return json(
        { error: 'Tipo de imagen no permitido. Usa WebP, JPEG, PNG, GIF o AVIF.' },
        400
      );
    }

    if (file.size === 0) {
      return json({ error: 'El archivo está vacío.' }, 400);
    }

    if (file.size > MAX_MEDIA_BYTES) {
      return json({ error: 'La imagen supera el límite máximo de 5 MB.' }, 413);
    }

    bodyBuffer = await file.arrayBuffer();
  } else {
    contentType = headerType;
    if (!(contentType in MIME_TO_EXT)) {
      return json(
        { error: 'Tipo de imagen no permitido. Usa WebP, JPEG, PNG, GIF o AVIF.' },
        400
      );
    }

    const contentLengthHeader = request.headers.get('Content-Length');
    if (contentLengthHeader) {
      const declaredLength = Number(contentLengthHeader);
      if (Number.isFinite(declaredLength) && declaredLength > MAX_MEDIA_BYTES) {
        return json({ error: 'La imagen supera el límite máximo de 5 MB.' }, 413);
      }
    }

    bodyBuffer = await request.arrayBuffer();
    if (bodyBuffer.byteLength === 0) {
      return json({ error: 'El archivo está vacío.' }, 400);
    }

    if (bodyBuffer.byteLength > MAX_MEDIA_BYTES) {
      return json({ error: 'La imagen supera el límite máximo de 5 MB.' }, 413);
    }
  }

  const ext = MIME_TO_EXT[contentType];
  const key = `media-${crypto.randomUUID()}.${ext}`;

  await env.MEDIA.put(key, bodyBuffer, {
    httpMetadata: {
      contentType,
    },
  });

  const origin = new URL(request.url).origin;
  return json({ key, url: `${origin}/api/media/${key}` }, 201);
}

export async function handleGetMedia(
  key: string,
  env: Env,
  corsHeaders: HeadersInit,
  json: (data: unknown, status?: number) => Response
): Promise<Response> {
  if (!isValidMediaKey(key)) {
    return json({ error: 'Clave de archivo inválida.' }, 400);
  }

  const object = await env.MEDIA.get(key);
  if (!object) {
    return json({ error: 'Archivo no encontrado' }, 404);
  }

  const headers = new Headers(corsHeaders);
  object.writeHttpMetadata(headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/octet-stream');
  }
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');

  return new Response(object.body, {
    status: 200,
    headers,
  });
}

export async function handleDeleteMedia(
  key: string,
  env: Env,
  corsHeaders: HeadersInit,
  json: (data: unknown, status?: number) => Response
): Promise<Response> {
  if (!isValidMediaKey(key)) {
    return json({ error: 'Clave de archivo inválida.' }, 400);
  }

  await env.MEDIA.delete(key);
  return new Response(null, { status: 204, headers: corsHeaders });
}
