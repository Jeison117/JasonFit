const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

interface NavigatorWithAudioSession {
  audioSession?: {
    type: string;
  };
}

interface WindowWithWebkitAudioContext {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

type AudioStateListener = (unlocked: boolean) => void;

let sharedAudioCtx: AudioContext | null = null;
let sharedAudioEl: HTMLAudioElement | null = null;
let htmlAudioUnlocked = false;
let htmlAudioPlaying = false;
let currentObjectUrl: string | null = null;
let stateListenerAttached = false;

const listeners = new Set<AudioStateListener>();

function notifyListeners(): void {
  const unlocked = isAudioUnlocked();
  listeners.forEach((listener) => {
    try {
      listener(unlocked);
    } catch {
      // Ignore listener errors
    }
  });
}

function ensureSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  if (!sharedAudioEl) {
    const el = new Audio() as HTMLAudioElement & { playsInline?: boolean };
    el.playsInline = true;
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.preload = 'auto';
    sharedAudioEl = el;
  }
  return sharedAudioEl;
}

function revokeCurrentObjectUrl(): void {
  if (currentObjectUrl) {
    try {
      URL.revokeObjectURL(currentObjectUrl);
    } catch {
      // Ignore revoke errors
    }
    currentObjectUrl = null;
  }
}

export function isAudioUnlocked(): boolean {
  return sharedAudioCtx?.state === 'running';
}

export function subscribeAudioState(listener: AudioStateListener): () => void {
  listeners.add(listener);
  listener(isAudioUnlocked());
  return () => {
    listeners.delete(listener);
  };
}

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  try {
    const win = window as unknown as WindowWithWebkitAudioContext;
    const AudioCtx = win.AudioContext || win.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
      stateListenerAttached = false;
    }

    if (!stateListenerAttached) {
      sharedAudioCtx.onstatechange = () => {
        notifyListeners();
      };
      stateListenerAttached = true;
    }

    // Covers both 'suspended' and iOS Safari's 'interrupted' state
    if ((sharedAudioCtx.state as string) !== 'running') {
      void sharedAudioCtx.resume().catch(() => {});
    }

    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockIosAudio(): AudioContext | null {
  // 1. Force iOS 17+ Safari audioSession category to 'playback' so audio plays with silent switch on
  try {
    if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
      const nav = navigator as unknown as NavigatorWithAudioSession;
      if (nav.audioSession) {
        nav.audioSession.type = 'playback';
      }
    }
  } catch {
    // Ignore unsupported audioSession API errors
  }

  // 2. Resume Web AudioContext and play a 1-sample silent buffer synchronously in user gesture
  const ctx = getSharedAudioContext();
  if (ctx) {
    try {
      if ((ctx.state as string) !== 'running') {
        void ctx.resume().catch(() => {});
      }
      const silentBuffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = silentBuffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // Ignore silent buffer unlock errors
    }
  }

  // 3. Unlock persistent <audio playsInline> element without interrupting active TTS playback
  const el = ensureSharedAudioElement();
  if (el && (!htmlAudioUnlocked || (el.paused && !htmlAudioPlaying))) {
    try {
      if (!htmlAudioPlaying) {
        el.src = SILENT_WAV_DATA_URI;
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === 'function') {
          void playPromise
            .then(() => {
              if (!htmlAudioPlaying) {
                el.pause();
                el.currentTime = 0;
              }
              htmlAudioUnlocked = true;
            })
            .catch(() => {
              // Ignore unlock play rejection
            });
        } else {
          el.pause();
          el.currentTime = 0;
          htmlAudioUnlocked = true;
        }
      }
    } catch {
      // Ignore HTMLAudioElement unlock errors
    }
  }

  notifyListeners();
  return ctx;
}

export async function playMp3ViaHtmlAudio(
  buffer: ArrayBuffer
): Promise<boolean> {
  const el = ensureSharedAudioElement();
  if (!el) return false;

  try {
    stopHtmlAudioPlayback();

    const blob = new Blob([buffer], { type: 'audio/mpeg' });
    const objectUrl = URL.createObjectURL(blob);
    currentObjectUrl = objectUrl;
    htmlAudioPlaying = true;

    const cleanup = () => {
      if (currentObjectUrl === objectUrl) {
        htmlAudioPlaying = false;
        revokeCurrentObjectUrl();
      }
    };

    el.onended = cleanup;
    el.onerror = cleanup;
    el.src = objectUrl;
    el.currentTime = 0;

    await el.play();
    htmlAudioUnlocked = true;
    return true;
  } catch {
    htmlAudioPlaying = false;
    revokeCurrentObjectUrl();
    return false;
  }
}

export function stopHtmlAudioPlayback(): void {
  if (!htmlAudioPlaying && !currentObjectUrl) {
    return;
  }
  htmlAudioPlaying = false;
  if (sharedAudioEl) {
    try {
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.pause();
      sharedAudioEl.removeAttribute('src');
      sharedAudioEl.load();
    } catch {
      // Ignore stop errors
    }
  }
  revokeCurrentObjectUrl();
}
