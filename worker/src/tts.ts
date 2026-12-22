import type { Env } from './types.ts';

const TTS_MODEL = '@cf/deepgram/aura-2-es';
const DEFAULT_SPEAKER = 'alvaro';
const ALLOWED_SPEAKERS = new Set([
  'aquila',
  'sirio',
  'nestor',
  'carina',
  'celeste',
  'alvaro',
  'diana',
  'selena',
  'estrella',
  'javier',
]);
const MAX_TEXT_LENGTH = 160;

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export async function handleTts(
  request: Request,
  env: Env,
  corsHeaders: HeadersInit,
  json: (data: unknown, status?: number) => Response
): Promise<Response> {
  let body: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = await request.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    body = null;
  }

  if (!body) {
    return json({ error: 'Cuerpo JSON inválido.' }, 400);
  }

  const normalizedText =
    typeof body.text === 'string'
      ? body.text.trim().replace(/\s+/g, ' ')
      : '';

  if (!normalizedText) {
    return json({ error: 'El texto es obligatorio.' }, 400);
  }

  if (normalizedText.length > MAX_TEXT_LENGTH) {
    return json({ error: 'El texto excede el máximo de 160 caracteres.' }, 400);
  }

  const speaker =
    typeof body.speaker === 'string' && ALLOWED_SPEAKERS.has(body.speaker)
      ? body.speaker
      : DEFAULT_SPEAKER;

  const hashHex = await sha256Hex(
    `aura-2-es:${speaker}:${normalizedText.toLowerCase()}`
  );
  const cacheKey = `tts/${hashHex}.mp3`;

  const cached = await env.MEDIA.get(cacheKey);
  if (cached && cached.body) {
    const headers = new Headers(corsHeaders);
    headers.set(
      'Content-Type',
      cached.httpMetadata?.contentType || 'audio/mpeg'
    );
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    headers.set('X-TTS-Cache', 'HIT');
    return new Response(cached.body, { status: 200, headers });
  }

  let aiResult: unknown;
  try {
    aiResult = await env.AI.run(
      TTS_MODEL,
      {
        text: normalizedText,
        speaker,
        encoding: 'mp3',
      },
      { returnRawResponse: true }
    );
  } catch {
    return json({ error: 'Error al sintetizar voz.' }, 502);
  }

  let audioBuffer: ArrayBuffer | null = null;
  let contentType = 'audio/mpeg';

  if (aiResult instanceof Response) {
    if (!aiResult.ok) {
      return json({ error: 'No se pudo generar el audio TTS.' }, 502);
    }
    contentType = aiResult.headers.get('content-type') || 'audio/mpeg';
    audioBuffer = await aiResult.arrayBuffer();
  } else if (aiResult instanceof ReadableStream) {
    audioBuffer = await new Response(aiResult).arrayBuffer();
  } else if (aiResult instanceof ArrayBuffer) {
    audioBuffer = aiResult;
  } else if (ArrayBuffer.isView(aiResult)) {
    const bytes = new Uint8Array(
      aiResult.buffer,
      aiResult.byteOffset,
      aiResult.byteLength
    );
    audioBuffer = bytes.slice().buffer;
  }

  if (!audioBuffer || audioBuffer.byteLength === 0) {
    return json({ error: 'Respuesta de audio vacía.' }, 502);
  }

  try {
    await env.MEDIA.put(cacheKey, audioBuffer, {
      httpMetadata: { contentType },
    });
  } catch {
    // Do not block TTS response if R2 cache write fails
  }

  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', contentType);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('X-TTS-Cache', 'MISS');

  return new Response(audioBuffer, { status: 200, headers });
}
