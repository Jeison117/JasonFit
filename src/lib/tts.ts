import { getApiBaseUrl, getApiKey } from './api';

const audioCache = new Map<string, ArrayBuffer>();
const inflightRequests = new Map<string, Promise<ArrayBuffer | null>>();
let activeSource: AudioBufferSourceNode | null = null;

function normalizePhrase(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

export async function fetchTtsAudio(text: string): Promise<ArrayBuffer | null> {
  const normalized = normalizePhrase(text);
  if (!normalized) return null;

  const key = normalized.toLowerCase();
  const cached = audioCache.get(key);
  if (cached) return cached;

  const inflight = inflightRequests.get(key);
  if (inflight) return inflight;

  const baseUrl = getApiBaseUrl();
  const apiKey = getApiKey();
  if (!baseUrl || !apiKey) return null;

  const requestPromise = (async (): Promise<ArrayBuffer | null> => {
    try {
      const response = await fetch(`${baseUrl}/api/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
        },
        body: JSON.stringify({ text: normalized }),
      });

      if (!response.ok) return null;

      const buf = await response.arrayBuffer();
      if (buf.byteLength === 0) return null;

      audioCache.set(key, buf);
      return buf;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(key);
    }
  })();

  inflightRequests.set(key, requestPromise);
  return requestPromise;
}

export function preloadVoiceCues(phrases: string[]): void {
  const seen = new Set<string>();
  const queue: string[] = [];

  for (const raw of phrases) {
    const normalized = normalizePhrase(raw);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (seen.has(key) || audioCache.has(key)) continue;
    seen.add(key);
    queue.push(normalized);
  }

  if (queue.length === 0) return;

  const concurrency = Math.min(3, queue.length);
  let cursor = 0;

  const runWorker = async () => {
    while (cursor < queue.length) {
      const index = cursor;
      cursor += 1;
      try {
        await fetchTtsAudio(queue[index]);
      } catch {
        // Ignore preload errors
      }
    }
  };

  for (let i = 0; i < concurrency; i += 1) {
    void runWorker();
  }
}

export function stopVoicePlayback(): void {
  if (activeSource) {
    const source = activeSource;
    activeSource = null;
    try {
      source.stop();
    } catch {
      // Ignore if already stopped
    }
    try {
      source.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis cancel errors
    }
  }
}

function speakWithWebSpeechFallback(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'es-ES';
    utterance.rate = 1.02;

    const voices = window.speechSynthesis.getVoices();
    const spanishVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith('es')
    );
    if (spanishVoice) {
      utterance.voice = spanishVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speechSynthesis errors
  }
}

export async function speakVoiceCue(
  text: string,
  audioCtx: AudioContext | null
): Promise<void> {
  const normalized = normalizePhrase(text);
  if (!normalized) return;

  stopVoicePlayback();

  const buffer = await fetchTtsAudio(normalized);
  if (buffer && audioCtx) {
    try {
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      const decoded = await audioCtx.decodeAudioData(buffer.slice(0));
      const source = audioCtx.createBufferSource();
      source.buffer = decoded;
      source.connect(audioCtx.destination);
      activeSource = source;
      source.onended = () => {
        if (activeSource === source) {
          activeSource = null;
        }
      };
      source.start(0);
      return;
    } catch {
      // Fallback to Web Speech API
    }
  }

  speakWithWebSpeechFallback(normalized);
}
