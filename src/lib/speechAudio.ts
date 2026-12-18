export type ParentVoiceId = 'Kore' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Puck';

export type MuftiVoiceId = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export const DEFAULT_PARENT_VOICE: ParentVoiceId = 'Kore';
export const DEFAULT_MUFTI_VOICE: MuftiVoiceId = 'Charon';

export const PARENT_VOICE_OPTIONS: Array<{
  id: ParentVoiceId;
  label: string;
  description: string;
}> = [
  { id: 'Kore', label: 'Kore (Warm & Clear)', description: 'Balanced family default' },
  { id: 'Charon', label: 'Charon (Deep & Reverent)', description: 'Calm Qari-style scholar' },
  { id: 'Fenrir', label: 'Fenrir (Warm Baritone)', description: 'Measured & dignified' },
  { id: 'Zephyr', label: 'Zephyr (Soft & Soothing)', description: 'Gentle & tranquil' },
  { id: 'Puck', label: 'Puck (Bright & Friendly)', description: 'Crisp & encouraging' },
];

export const MUFTI_VOICE_OPTIONS: Array<{
  id: MuftiVoiceId;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'Charon',
    label: 'Deep & Reverent (Charon)',
    subtitle: 'Calm Qari-style scholar',
  },
  {
    id: 'Fenrir',
    label: 'Warm & Measured (Fenrir)',
    subtitle: 'Resonant baritone',
  },
  {
    id: 'Puck',
    label: 'Clear & Serene (Puck)',
    subtitle: 'Crisp & scholarly',
  },
  {
    id: 'Zephyr',
    label: 'Gentle & Calm (Zephyr)',
    subtitle: 'Unhurried guidance',
  },
  {
    id: 'Kore',
    label: 'Balanced & Clear (Kore)',
    subtitle: 'Poised narration',
  },
];

const PARENT_VOICE_STORAGE_KEY = 'hikmora_parent_voice_v1';

// 1-sample silent PCM WAV (46 bytes) used to unlock HTMLAudioElement inside a user click gesture
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRioAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQYAAAAAAAA=';

export function isValidParentVoice(val: unknown): val is ParentVoiceId {
  return PARENT_VOICE_OPTIONS.some((v) => v.id === val);
}

export function normalizeParentVoice(val: unknown): ParentVoiceId {
  if (isValidParentVoice(val)) return val;
  if (val === 'Sulafat') return 'Kore';
  if (val === 'Achernar') return 'Zephyr';
  return DEFAULT_PARENT_VOICE;
}

export function getSavedParentVoice(): ParentVoiceId {
  try {
    const raw = localStorage.getItem(PARENT_VOICE_STORAGE_KEY);
    if (raw) return normalizeParentVoice(raw);
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_PARENT_VOICE;
}

export function saveParentVoice(voice: ParentVoiceId): void {
  try {
    localStorage.setItem(PARENT_VOICE_STORAGE_KEY, normalizeParentVoice(voice));
  } catch {
    // Ignore storage write errors
  }
}

export function getParentVoiceLabel(voice: ParentVoiceId): string {
  const normalized = normalizeParentVoice(voice);
  return (
    PARENT_VOICE_OPTIONS.find((v) => v.id === normalized)?.label ||
    'Kore (Warm & Clear)'
  );
}

export function qariIdToVoiceId(qariId: string): MuftiVoiceId {
  if (qariId === 'ar.husary' || qariId === 'ar.abdulbasitmurattal') {
    return 'Fenrir';
  }
  return 'Charon';
}

/**
 * Must be called synchronously inside a user interaction handler (before any await)
 * so the returned HTMLAudioElement retains browser autoplay activation across async fetches.
 */
export function preparePlayableAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  try {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.src = SILENT_WAV_DATA_URI;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.catch(() => {
        // Ignore silent unlock rejection in restricted headless environments
      });
    }
    return audio;
  } catch {
    return null;
  }
}

export function base64ToAudioBlobUrl(
  base64: string,
  mimeType = 'audio/wav'
): string {
  const clean = base64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}

export interface PlayAudioPayloadOptions {
  unlockedAudio?: HTMLAudioElement | null;
  audioBase64: string;
  mimeType?: string | null;
  onPlay?: () => void;
  onEnded?: () => void;
  onError?: () => void;
}

export interface ActiveAudioHandle {
  stop: () => void;
}

export async function playAudioPayload({
  unlockedAudio,
  audioBase64,
  mimeType,
  onPlay,
  onEnded,
  onError,
}: PlayAudioPayloadOptions): Promise<ActiveAudioHandle> {
  const resolvedMime = mimeType || 'audio/wav';
  const objectUrl = base64ToAudioBlobUrl(audioBase64, resolvedMime);
  const audio = unlockedAudio || new Audio();

  let cleaned = false;
  let started = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    audio.onplaying = null;
    audio.onended = null;
    audio.onerror = null;
    try {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    } catch {
      // Ignore cleanup errors
    }
    URL.revokeObjectURL(objectUrl);
  };

  audio.onplaying = null;
  audio.onended = null;
  audio.onerror = null;
  try {
    audio.pause();
  } catch {
    // Ignore pause before swap
  }

  audio.src = objectUrl;
  audio.currentTime = 0;
  audio.load();

  audio.onplaying = () => {
    if (cleaned || started) return;
    started = true;
    onPlay?.();
  };

  audio.onended = () => {
    if (cleaned) return;
    cleanup();
    onEnded?.();
  };

  audio.onerror = () => {
    if (cleaned) return;
    if (audio.getAttribute('src') !== objectUrl) return;
    cleanup();
    onError?.();
  };

  try {
    await audio.play();
    if (!cleaned && !started) {
      started = true;
      onPlay?.();
    }
  } catch {
    if (!cleaned) {
      cleanup();
      onError?.();
    }
  }

  return {
    stop: () => {
      cleanup();
    },
  };
}

export interface SequentialAudioOptions {
  unlockedAudio?: HTMLAudioElement | null;
  resolveUrl?: (
    url: string
  ) => Promise<{ src: string; isObjectUrl: boolean; cachedOffline?: boolean }>;
  onPlay?: (index: number) => void;
  onEnded?: () => void;
  onError?: () => void;
}

/**
 * Plays one or more remote/cached MP3 URLs sequentially using the same HTML5 Audio engine
 * as the Quran player (e.g. multi-ayah Quranic Duas or paired Ruku/Sujood recordings).
 */
export function playSequentialAudioUrls(
  urls: string[],
  options: SequentialAudioOptions = {}
): ActiveAudioHandle {
  const { unlockedAudio, resolveUrl, onPlay, onEnded, onError } = options;
  const cleanUrls = urls.map((u) => u.trim()).filter(Boolean);

  let stopped = false;
  let currentAudio: HTMLAudioElement | null = null;
  let currentObjectUrl: string | null = null;

  const releaseCurrent = () => {
    if (currentAudio) {
      currentAudio.onplaying = null;
      currentAudio.onended = null;
      currentAudio.onerror = null;
      try {
        currentAudio.pause();
        currentAudio.removeAttribute('src');
        currentAudio.load();
      } catch {
        // Ignore cleanup errors
      }
      currentAudio = null;
    }
    if (currentObjectUrl) {
      URL.revokeObjectURL(currentObjectUrl);
      currentObjectUrl = null;
    }
  };

  const stop = () => {
    if (stopped) return;
    stopped = true;
    releaseCurrent();
  };

  const playAt = async (index: number) => {
    if (stopped) return;
    if (index >= cleanUrls.length) {
      releaseCurrent();
      onEnded?.();
      return;
    }

    const rawUrl = cleanUrls[index];
    try {
      const resolved = resolveUrl
        ? await resolveUrl(rawUrl)
        : { src: rawUrl, isObjectUrl: false };

      if (stopped) {
        if (resolved.isObjectUrl) URL.revokeObjectURL(resolved.src);
        return;
      }

      releaseCurrent();
      const audio = index === 0 && unlockedAudio ? unlockedAudio : new Audio();
      currentAudio = audio;
      if (resolved.isObjectUrl) currentObjectUrl = resolved.src;

      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
      } catch {
        // Ignore
      }

      let startedThisClip = false;
      audio.src = resolved.src;
      audio.currentTime = 0;
      audio.load();

      audio.onplaying = () => {
        if (stopped || startedThisClip) return;
        startedThisClip = true;
        onPlay?.(index);
      };

      audio.onended = () => {
        if (stopped) return;
        releaseCurrent();
        void playAt(index + 1);
      };

      audio.onerror = () => {
        if (stopped) return;
        if (audio.getAttribute('src') !== resolved.src) return;
        stop();
        onError?.();
      };

      await audio.play();
      if (!stopped && !startedThisClip) {
        startedThisClip = true;
        onPlay?.(index);
      }
    } catch {
      if (!stopped) {
        stop();
        onError?.();
      }
    }
  };

  if (cleanUrls.length === 0) {
    queueMicrotask(() => onError?.());
  } else {
    void playAt(0);
  }

  return { stop };
}

interface BrowserVoiceProfile {
  preferMale: boolean;
  slotIndex: number;
  rate: number;
  pitch: number;
}

const PARENT_BROWSER_PROFILES: Record<ParentVoiceId, BrowserVoiceProfile> = {
  Kore: { preferMale: false, slotIndex: 0, rate: 0.96, pitch: 1.00 },
  Charon: { preferMale: true, slotIndex: 0, rate: 0.85, pitch: 0.80 },
  Fenrir: { preferMale: true, slotIndex: 1, rate: 0.89, pitch: 0.86 },
  Zephyr: { preferMale: false, slotIndex: 1, rate: 0.90, pitch: 1.06 },
  Puck: { preferMale: true, slotIndex: 2, rate: 0.98, pitch: 1.02 },
};

const MUFTI_BROWSER_PROFILES: Record<MuftiVoiceId, BrowserVoiceProfile> = {
  Charon: { preferMale: true, slotIndex: 0, rate: 0.82, pitch: 0.78 },
  Fenrir: { preferMale: true, slotIndex: 1, rate: 0.86, pitch: 0.84 },
  Puck: { preferMale: true, slotIndex: 2, rate: 0.90, pitch: 0.94 },
  Zephyr: { preferMale: true, slotIndex: 3, rate: 0.82, pitch: 0.88 },
  Kore: { preferMale: true, slotIndex: 4, rate: 0.88, pitch: 0.90 },
};

let activeSpeechToken = 0;

export function stopAllBrowserSpeech(): void {
  activeSpeechToken += 1;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore synthesis cancel error
    }
  }
}

function getVoicesAsync(): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener('voiceschanged', finish);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', finish);
    window.setTimeout(finish, 260);
  });
}

function classifyVoiceGender(voiceName: string): 'male' | 'female' | 'unknown' {
  const n = voiceName.toLowerCase();
  if (
    /(male|\bman\b|daniel|george|rishi|david|mark|alex|arthur|oliver|tariq|omar|yusuf|hamza|hamed|naayf|majed|ravi|hemant|prabhat|madhur|mohan|valluvar|asad|salman|andrew|brian|guy|christopher|eric|ryan|william|aaron|fred|thomas|james)/i.test(
      n
    )
  ) {
    return 'male';
  }
  if (
    /(female|woman|google us english|google uk english female|google हिन्दी|google తెలుగు|google اردو|samantha|karen|victoria|tessa|moira|veena|lekha|heera|kalpana|neerja|swara|shruti|uzma|gul|aria|jenny|zira|ava|allison|serena|fiona|kate|susan|hazel|libby|sonia|natasha|zariyah|salma)/i.test(
      n
    )
  ) {
    return 'female';
  }
  return 'unknown';
}

function scoreBrowserVoice(
  voice: SpeechSynthesisVoice,
  locale: string,
  preferMale: boolean
): number {
  const vLang = voice.lang.toLowerCase();
  const target = locale.toLowerCase();
  const prefix = target.split('-')[0];
  let score = 0;

  if (vLang === target) score += 45;
  else if (vLang.startsWith(prefix)) score += 30;
  else return -1;

  const name = voice.name.toLowerCase();
  if (/(natural|neural|online|enhanced|premium)/i.test(name)) {
    score += 22;
  }
  if (/(google|microsoft|apple|samantha|karen|daniel|rishi|tessa|moira|veena|lekha|heera|kalpana|ravi|hemant|andrew|brian|aria|hamed|madhur|mohan)/i.test(name)) {
    score += 14;
  }
  if (/(espeak|festival|mbrola|flite)/i.test(name)) {
    score -= 35;
  }

  const gender = classifyVoiceGender(name);
  if (preferMale) {
    if (gender === 'male') score += 35;
    else if (gender === 'female') score -= 22;
  } else {
    if (gender === 'female') score += 26;
    else if (gender === 'male') score -= 12;
  }

  return score;
}

function selectDistinctBrowserVoice(
  voices: SpeechSynthesisVoice[],
  locale: string,
  profile: BrowserVoiceProfile
): SpeechSynthesisVoice | undefined {
  const scored = voices
    .map((voice) => ({
      voice,
      score: scoreBrowserVoice(voice, locale, profile.preferMale),
      gender: classifyVoiceGender(voice.name),
    }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return undefined;

  const preferredGenderMatches = scored.filter((item) =>
    profile.preferMale ? item.gender === 'male' : item.gender === 'female'
  );
  const pool =
    preferredGenderMatches.length > 0 ? preferredGenderMatches : scored;

  const chosen = pool[profile.slotIndex % pool.length] || scored[0];
  return chosen.voice;
}

function sanitizeSpeechText(raw: string): string {
  return raw
    .replace(/\[SAW\]|\(SAW\)|ﷺ/gi, ' Sallallahu Alayhi Wasallam ')
    .replace(/\[RA\]|\(RA\)/gi, ' RadiAllahu Anhu ')
    .replace(/[*_`~#]+/g, ' ')
    .replace(/\s*[·|•]+\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoSpeechChunks(text: string, maxLen = 145): string[] {
  const clean = sanitizeSpeechText(text);
  if (!clean) return [];
  const rawSentences = clean
    .split(/(?<=[.!?।۔؟])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const sentence of rawSentences) {
    if (sentence.length <= maxLen) {
      chunks.push(sentence);
      continue;
    }
    const subParts = sentence.split(/(?<=[,;،])\s+/);
    let current = '';
    for (const part of subParts) {
      if (!current) {
        current = part;
      } else if (current.length + 1 + part.length <= maxLen) {
        current = `${current} ${part}`;
      } else {
        chunks.push(current);
        current = part;
      }
    }
    if (current) chunks.push(current);
  }
  return chunks.length > 0 ? chunks : [clean];
}

export interface BrowserSpeechSegment {
  text: string;
  locale: string;
}

export async function speakSegmentedBrowserVoice(options: {
  segments: BrowserSpeechSegment[];
  voiceId?: ParentVoiceId | MuftiVoiceId;
  isMufti?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): Promise<boolean> {
  const {
    segments,
    voiceId = DEFAULT_PARENT_VOICE,
    isMufti = false,
    onStart,
    onEnd,
    onError,
  } = options;

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onError?.();
    return false;
  }

  const token = ++activeSpeechToken;

  try {
    const wasBusy =
      window.speechSynthesis.speaking || window.speechSynthesis.pending;
    window.speechSynthesis.cancel();
    if (wasBusy) {
      await new Promise((r) => setTimeout(r, 75));
    }
    if (token !== activeSpeechToken) return false;

    const voices = await getVoicesAsync();
    if (token !== activeSpeechToken) return false;

    const hasArabicVoice = voices.some((v) =>
      v.lang.toLowerCase().startsWith('ar')
    );

    const chunkQueue: Array<{ text: string; locale: string }> = [];
    for (const seg of segments) {
      // Never feed Arabic script to a non-Arabic browser voice (prevents garbled/harsh speech)
      if (seg.locale.toLowerCase().startsWith('ar') && !hasArabicVoice) {
        continue;
      }
      for (const chunk of splitIntoSpeechChunks(seg.text)) {
        chunkQueue.push({ text: chunk, locale: seg.locale });
      }
    }
    if (chunkQueue.length === 0) {
      onError?.();
      return false;
    }

    const normalizedId = normalizeParentVoice(voiceId);
    const profile: BrowserVoiceProfile = isMufti
      ? MUFTI_BROWSER_PROFILES[normalizedId] || MUFTI_BROWSER_PROFILES.Charon
      : PARENT_BROWSER_PROFILES[normalizedId] || PARENT_BROWSER_PROFILES.Kore;

    let startedNotified = false;
    const notifyStarted = () => {
      if (!startedNotified && token === activeSpeechToken) {
        startedNotified = true;
        onStart?.();
      }
    };

    const speakNext = (index: number) => {
      if (token !== activeSpeechToken) return;
      if (index >= chunkQueue.length) {
        onEnd?.();
        return;
      }

      const item = chunkQueue[index];
      const utter = new SpeechSynthesisUtterance(item.text);
      utter.lang = item.locale;
      utter.rate = item.locale.startsWith('ar')
        ? Math.min(profile.rate, 0.80)
        : profile.rate;
      utter.pitch = item.locale.startsWith('ar')
        ? Math.min(profile.pitch, 0.85)
        : profile.pitch;

      const selectedVoice = selectDistinctBrowserVoice(
        voices,
        item.locale,
        profile
      );
      if (selectedVoice) {
        utter.voice = selectedVoice;
      }

      let finishedChunk = false;
      const resumeTimer = window.setTimeout(() => {
        if (token === activeSpeechToken && !finishedChunk) {
          try {
            window.speechSynthesis.resume();
          } catch {
            // Ignore resume error
          }
          notifyStarted();
        }
      }, 350);

      const watchdogTimer = window.setTimeout(() => {
        if (token === activeSpeechToken && !finishedChunk) {
          finishedChunk = true;
          speakNext(index + 1);
        }
      }, Math.max(12000, item.text.length * 140));

      const clearTimers = () => {
        window.clearTimeout(resumeTimer);
        window.clearTimeout(watchdogTimer);
      };

      utter.onstart = () => {
        notifyStarted();
      };

      utter.onend = () => {
        if (finishedChunk) return;
        finishedChunk = true;
        clearTimers();
        if (token !== activeSpeechToken) return;
        if (index + 1 < chunkQueue.length) {
          window.setTimeout(() => speakNext(index + 1), 160);
        } else {
          onEnd?.();
        }
      };

      utter.onerror = (ev) => {
        if (finishedChunk) return;
        finishedChunk = true;
        clearTimers();
        if (token !== activeSpeechToken) return;
        const errCode = (ev as SpeechSynthesisErrorEvent | undefined)?.error;
        if (errCode === 'canceled' || errCode === 'interrupted') {
          onEnd?.();
          return;
        }
        if (index + 1 < chunkQueue.length) {
          speakNext(index + 1);
        } else {
          onError?.();
        }
      };

      notifyStarted();
      try {
        window.speechSynthesis.resume();
      } catch {
        // Ignore resume failure
      }
      window.speechSynthesis.speak(utter);
    };

    speakNext(0);
    return true;
  } catch {
    if (token === activeSpeechToken) {
      onError?.();
    }
    return false;
  }
}

export async function speakNaturalBrowserVoice(options: {
  text: string;
  locale: string;
  voiceId?: ParentVoiceId | MuftiVoiceId;
  isMufti?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}): Promise<boolean> {
  return speakSegmentedBrowserVoice({
    segments: [{ text: options.text, locale: options.locale }],
    voiceId: options.voiceId,
    isMufti: options.isMufti,
    onStart: options.onStart,
    onEnd: options.onEnd,
    onError: options.onError,
  });
}
