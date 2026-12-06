import { createAdminClient } from 'npm:@insforge/sdk';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const MEDIA_BUCKET = 'media';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/webp',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/avif',
]);

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

function sanitizeFilename(raw: unknown): string {
  if (typeof raw !== 'string') return 'photo.webp';
  const base = raw.split(/[/\\]/).pop() ?? '';
  const cleaned = base.replace(/\.\.+/g, '.').replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return 'photo.webp';
  }
  return cleaned.slice(0, 128);
}

function decodeBase64(raw: string): Uint8Array | null {
  try {
    const normalized = raw.replace(/\s+/g, '');
    if (!normalized) return null;
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function isValidKey(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  if (raw.length === 0 || raw.length > 256) return false;
  if (raw.startsWith('/') || raw.includes('\\') || raw.includes('..')) {
    return false;
  }
  return true;
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const baseUrl = Deno.env.get('INSFORGE_BASE_URL');
  const apiKey = Deno.env.get('API_KEY');
  if (!baseUrl || !apiKey) {
    return jsonResponse({ error: 'Storage service misconfigured' }, 500);
  }

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return jsonResponse({ error: 'Invalid request' }, 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid request' }, 400);
  }

  const admin = createAdminClient({
    baseUrl,
    apiKey,
  });

  if (payload.action === 'upload') {
    const mimeType = payload.mimeType;
    if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
      return jsonResponse({ error: 'Unsupported media type' }, 400);
    }

    const base64 = payload.base64;
    if (typeof base64 !== 'string' || !base64.trim()) {
      return jsonResponse({ error: 'Invalid base64 payload' }, 400);
    }

    const bytes = decodeBase64(base64);
    if (!bytes || bytes.byteLength === 0) {
      return jsonResponse({ error: 'Invalid base64 payload' }, 400);
    }

    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
      return jsonResponse({ error: 'File exceeds 5 MB limit' }, 413);
    }

    const safeName = sanitizeFilename(payload.filename);
    const file = new File([bytes], safeName, { type: mimeType });

    const { data, error } = await admin.storage
      .from(MEDIA_BUCKET)
      .uploadAuto(file);

    if (error || !data) {
      return jsonResponse({ error: error?.message ?? 'Upload failed' }, 500);
    }

    return jsonResponse({ url: data.url, key: data.key }, 200);
  }

  if (payload.action === 'delete') {
    if (!isValidKey(payload.key)) {
      return jsonResponse({ error: 'Invalid storage key' }, 400);
    }

    const { error } = await admin.storage
      .from(MEDIA_BUCKET)
      .remove(payload.key);

    if (error) {
      return jsonResponse({ error: error.message ?? 'Delete failed' }, 500);
    }

    return jsonResponse({ deleted: true, key: payload.key }, 200);
  }

  return jsonResponse({ error: 'Invalid request' }, 400);
}
