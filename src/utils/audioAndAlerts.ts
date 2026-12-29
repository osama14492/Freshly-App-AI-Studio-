import { Language, OrderAlertTone, PromoAdSoundPreset } from '../types/cafe';
import {
  checkNativeNotificationPermission,
  isCapacitorNative,
  requestNativeNotificationPermission,
  scheduleNativeNotification,
} from './capacitorBridge';

export interface OrderAlertToneMeta {
  id: OrderAlertTone;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  notes: number[];
  stepSec: number;
  durationSec: number;
  wave: OscillatorType;
  peakGain: number;
}

export const ORDER_ALERT_TONES: OrderAlertToneMeta[] = [
  {
    id: 'maritime_bell',
    labelAr: 'جرس الموج البحري (الافتراضي)',
    labelEn: 'Maritime Wave Bell (Default)',
    descAr: 'نغمة بحرية ثلاثية صافية ومتوازنة',
    descEn: 'Clear three-note coastal bell chime',
    notes: [587.33, 783.99, 1046.5],
    stepSec: 0.14,
    durationSec: 0.48,
    wave: 'sine',
    peakGain: 0.24,
  },
  {
    id: 'classic_ding',
    labelAr: 'رنّة كاشير كلاسيكية حادة',
    labelEn: 'Classic Counter Service Bell',
    descAr: 'دقّة كاونتر واضحة ومسموعة فوراً',
    descEn: 'Crisp high-register counter service ding',
    notes: [1174.66, 1567.98, 1174.66],
    stepSec: 0.16,
    durationSec: 0.44,
    wave: 'triangle',
    peakGain: 0.26,
  },
  {
    id: 'chime_triple',
    labelAr: 'نغمة كريستال رباعية دافئة',
    labelEn: 'Crystal Cafe Quartet',
    descAr: 'تدرّج موسيقي أنيق للطلبات الجديدة',
    descEn: 'Warm four-note ascending cafe chime',
    notes: [523.25, 659.25, 783.99, 1046.5],
    stepSec: 0.11,
    durationSec: 0.42,
    wave: 'sine',
    peakGain: 0.22,
  },
  {
    id: 'urgent_alarm',
    labelAr: 'تنبيه مطبخ قوي (للمكان المزدحم)',
    labelEn: 'High-Priority Kitchen Ring',
    descAr: 'رنّة متكررة قوية تلفت الانتباه فوراً',
    descEn: 'Bold repeating high-priority buzzer',
    notes: [880, 1174.66, 880, 1174.66, 1318.51],
    stepSec: 0.12,
    durationSec: 0.3,
    wave: 'square',
    peakGain: 0.15,
  },
  {
    id: 'soft_chime',
    labelAr: 'نغمة هادئة مريحة للأذن',
    labelEn: 'Calm Breeze Chime',
    descAr: 'تنبيه لطيف ومنخفض الحدة',
    descEn: 'Gentle soothing ambient chime',
    notes: [440, 554.37, 659.25, 880],
    stepSec: 0.15,
    durationSec: 0.5,
    wave: 'sine',
    peakGain: 0.18,
  },
];

const VALID_TONES = new Set<OrderAlertTone>([
  ...ORDER_ALERT_TONES.map((t) => t.id),
  'custom',
]);
const TONE_STORAGE_KEY = 'freshly_order_alert_tone';
const TONE_URL_STORAGE_KEY = 'freshly_order_alert_tone_url';

let activeOrderTone: OrderAlertTone = (() => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(TONE_STORAGE_KEY) as OrderAlertTone | null;
      if (saved && VALID_TONES.has(saved)) return saved;
    }
  } catch {
    // Ignore storage denial
  }
  return 'maritime_bell';
})();

let activeOrderToneCustomUrl: string = (() => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(TONE_URL_STORAGE_KEY) || '';
    }
  } catch {
    // Ignore storage denial
  }
  return '';
})();

let orderAlertAudioEl: HTMLAudioElement | null = null;
let orderAlertBufferSource: AudioBufferSourceNode | null = null;

export function stopOrderAlertAudio(): void {
  if (orderAlertBufferSource) {
    try {
      orderAlertBufferSource.stop();
      orderAlertBufferSource.disconnect();
    } catch {
      // Ignore already stopped source
    }
    orderAlertBufferSource = null;
  }
  if (orderAlertAudioEl) {
    try {
      orderAlertAudioEl.pause();
      orderAlertAudioEl.currentTime = 0;
      orderAlertAudioEl.removeAttribute('src');
      orderAlertAudioEl.load();
    } catch {
      // Ignore cleanup issues
    }
    orderAlertAudioEl = null;
  }
}

export function getActiveOrderAlertTone(): OrderAlertTone {
  return activeOrderTone;
}

export function setActiveOrderAlertTone(
  tone?: OrderAlertTone,
  customUrl?: string
): void {
  const next: OrderAlertTone = tone && VALID_TONES.has(tone) ? tone : 'maritime_bell';
  activeOrderTone = next;
  if (typeof customUrl === 'string') {
    activeOrderToneCustomUrl = customUrl;
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TONE_STORAGE_KEY, next);
      if (typeof customUrl === 'string') {
        if (customUrl) {
          window.localStorage.setItem(TONE_URL_STORAGE_KEY, customUrl);
        } else {
          window.localStorage.removeItem(TONE_URL_STORAGE_KEY);
        }
      }
    }
  } catch {
    // Ignore storage denial
  }
}

export function getToneDisplayName(
  tone: OrderAlertTone,
  lang: Language,
  customName?: string
): string {
  if (tone === 'custom') {
    return customName || (lang === 'ar' ? 'نغمة الهاتف المخصصة' : 'Custom Phone Ringtone');
  }
  const found = ORDER_ALERT_TONES.find((t) => t.id === tone) || ORDER_ALERT_TONES[0];
  return lang === 'ar' ? found.labelAr : found.labelEn;
}

let audioCtx: AudioContext | null = null;
let orderAudioUnlocked = false;
const audioUnlockListeners = new Set<(unlocked: boolean) => void>();

function notifyAudioUnlock(next: boolean): void {
  if (orderAudioUnlocked === next) return;
  orderAudioUnlocked = next;
  audioUnlockListeners.forEach((cb) => {
    try {
      cb(next);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function isOrderAudioUnlocked(): boolean {
  if (audioCtx && audioCtx.state === 'running') {
    orderAudioUnlocked = true;
  }
  return orderAudioUnlocked;
}

let autoUnlockInstalled = false;

export function installAutoAudioUnlock(): void {
  if (autoUnlockInstalled || typeof window === 'undefined') return;
  autoUnlockInstalled = true;

  const tryResume = () => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume()
          .then(() => {
            if (ctx.state === 'running') notifyAudioUnlock(true);
          })
          .catch(() => {});
      } else if (ctx.state === 'running') {
        notifyAudioUnlock(true);
      }
    } catch {
      // Ignore autoplay errors until next gesture
    }
  };

  const passiveOpts: AddEventListenerOptions = { passive: true, capture: true };
  window.addEventListener('pointerdown', tryResume, passiveOpts);
  window.addEventListener('touchstart', tryResume, passiveOpts);
  window.addEventListener('keydown', tryResume, passiveOpts);
  window.addEventListener('online', tryResume, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      tryResume();
    }
  });
}

export function subscribeOrderAudioUnlock(cb: (unlocked: boolean) => void): () => void {
  installAutoAudioUnlock();
  audioUnlockListeners.add(cb);
  cb(isOrderAudioUnlocked());
  return () => {
    audioUnlockListeners.delete(cb);
  };
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
    audioCtx.onstatechange = () => {
      if (audioCtx?.state === 'running') notifyAudioUnlock(true);
    };
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().then(() => {
      if (audioCtx?.state === 'running') notifyAudioUnlock(true);
    }).catch(() => {});
  } else if (audioCtx.state === 'running') {
    notifyAudioUnlock(true);
  }
  return audioCtx;
}

/**
 * Unlocks/resumes Web Audio so incoming real-time orders play a crisp alert chime
 * automatically after app open, unlock, or network reconnect.
 */
export async function unlockOrderAudioContext(silent = false): Promise<boolean> {
  installAutoAudioUnlock();
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (!silent) {
      // Short audible confirmation ping when cashier explicitly tests sound
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.16);
    }
    notifyAudioUnlock(ctx.state === 'running');
    return ctx.state === 'running';
  } catch {
    return false;
  }
}

function playSynthSequence(meta: OrderAlertToneMeta, notesOverride?: number[]): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const seq = notesOverride || meta.notes;

  seq.forEach((freq, idx) => {
    const startAt = now + idx * meta.stepSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = meta.wave;
    osc.frequency.setValueAtTime(freq, startAt);

    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.exponentialRampToValueAtTime(meta.peakGain, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + meta.durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + meta.durationSec + 0.03);
  });
}

function decodeDataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const b64 = dataUrl.slice(commaIdx + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    return null;
  }
}

async function playCustomOrderToneUrl(url: string): Promise<void> {
  stopOrderAlertAudio();
  const trimmed = url.trim();
  if (!trimmed) return;
  try {
    const audio = new Audio(trimmed);
    audio.volume = 0.85;
    orderAlertAudioEl = audio;
    await audio.play();
    return;
  } catch (err) {
    const isAutoplayBlock =
      err instanceof DOMException &&
      (err.name === 'NotAllowedError' || err.name === 'AbortError');
    if (isAutoplayBlock) return;
  }

  // Fallback decode via Web Audio for data URLs if HTMLAudioElement fails
  if (trimmed.startsWith('data:')) {
    const ctx = getAudioContext();
    const buf = decodeDataUrlToArrayBuffer(trimmed);
    if (ctx && buf) {
      try {
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        const src = ctx.createBufferSource();
        src.buffer = decoded;
        src.connect(ctx.destination);
        orderAlertBufferSource = src;
        src.start(0);
      } catch {
        // Ignore invalid audio buffer
      }
    }
  }
}

export function previewOrderAlertTone(
  tone: OrderAlertTone,
  customUrlOverride?: string
): void {
  stopOrderAlertAudio();
  if (tone === 'custom') {
    const url = customUrlOverride?.trim() || activeOrderToneCustomUrl;
    if (url) {
      void playCustomOrderToneUrl(url);
      return;
    }
  }
  const meta = ORDER_ALERT_TONES.find((t) => t.id === tone) || ORDER_ALERT_TONES[0];
  playSynthSequence(meta);
}

export function playOrderAlertChime(
  type: 'new_order' | 'deal' | 'ready' = 'new_order',
  toneOverride?: OrderAlertTone,
  customUrlOverride?: string
): void {
  const resolvedTone =
    toneOverride && VALID_TONES.has(toneOverride) ? toneOverride : activeOrderTone;
  if (resolvedTone === 'custom') {
    const url = customUrlOverride?.trim() || activeOrderToneCustomUrl;
    if (url) {
      void playCustomOrderToneUrl(url);
      return;
    }
  }
  const meta = ORDER_ALERT_TONES.find((t) => t.id === resolvedTone) || ORDER_ALERT_TONES[0];
  if (type === 'new_order') {
    playSynthSequence(meta);
    return;
  }
  const notes =
    type === 'ready' ? [523.25, 659.25, 783.99] : [440, 554.37, 659.25];
  playSynthSequence(meta, notes);
}

/**
 * Tier-2 escalated reminder alert: louder dual-burst alarm when an incoming order
 * stays unconfirmed (status === 'pending') for more than 5 minutes.
 */
export function playUrgentUnconfirmedOrderAlert(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const pattern = [
    { freq: 1046.5, offset: 0.0, dur: 0.2 },
    { freq: 1396.91, offset: 0.22, dur: 0.22 },
    { freq: 1046.5, offset: 0.48, dur: 0.2 },
    { freq: 1396.91, offset: 0.7, dur: 0.28 },
    { freq: 1567.98, offset: 1.05, dur: 0.34 },
  ];
  for (const step of pattern) {
    const startAt = now + step.offset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(step.freq, startAt);
    gain.gain.setValueAtTime(0.001, startAt);
    gain.gain.exponentialRampToValueAtTime(0.28, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, startAt + step.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + step.dur + 0.04);
  }
}

export async function getNotificationPermissionState(): Promise<NotificationPermission> {
  if (isCapacitorNative()) {
    const status = await checkNativeNotificationPermission();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'default';
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  return Notification.permission;
}

export async function requestBackgroundNotificationPermission(): Promise<NotificationPermission> {
  if (isCapacitorNative()) {
    return requestNativeNotificationPermission();
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  if (Notification.permission === 'denied') {
    return 'denied';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export async function showBackgroundNotification(
  title: string,
  body: string,
  tag = 'bluewave-order',
  url = import.meta.env.BASE_URL || '/',
  toneOverride?: OrderAlertTone
): Promise<void> {
  const resolvedTone =
    toneOverride && VALID_TONES.has(toneOverride) ? toneOverride : activeOrderTone;

  if (isCapacitorNative()) {
    await scheduleNativeNotification(title, body, tag, resolvedTone);
    return;
  }
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const base = import.meta.env.BASE_URL || '/';
  const iconUrl = `${base}pwa-192x192.png`;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && reg.active) {
        reg.active.postMessage({
          type: 'SHOW_CAFE_NOTIFICATION',
          payload: { title, body, tag, url },
        });
        return;
      }
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: iconUrl,
          badge: iconUrl,
          tag,
        });
        return;
      }
    }
    new Notification(title, { body, icon: iconUrl, tag });
  } catch {
    // Silent fallback when sandbox restricts Notifications
  }
}

// --- QR Promo Ad Background Melody & Mobile Audio Upload Engine ---

export interface PromoAdSoundMeta {
  id: Exclude<PromoAdSoundPreset, 'custom'>;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
  notes: number[];
  stepSec: number;
  noteDurSec: number;
  pauseMs: number;
  wave: OscillatorType;
  gain: number;
}

export const PROMO_AD_SOUNDS: PromoAdSoundMeta[] = [
  {
    id: 'freshly_groove',
    labelAr: 'نغمة LCJ DRINKS المبهجة (الافتراضية)',
    labelEn: 'LCJ DRINKS Cafe Groove (Default)',
    descAr: 'لحن ترحيبي دافئ ومشرق يفتح الشهية للمشروبات الطازجة',
    descEn: 'Warm, uplifting cafe marimba melody for fresh drinks',
    notes: [523.25, 659.25, 783.99, 987.77, 880.0, 783.99, 659.25, 587.33],
    stepSec: 0.24,
    noteDurSec: 0.42,
    pauseMs: 2600,
    wave: 'triangle',
    gain: 0.14,
  },
  {
    id: 'tropical_breeze',
    labelAr: 'نسيم الكوكتيل الاستوائي',
    labelEn: 'Tropical Resort Breeze',
    descAr: 'أنغام صيفية منعشة وخفيفة بنفحات ساحلية',
    descEn: 'Light tropical resort chime progression',
    notes: [349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0],
    stepSec: 0.26,
    noteDurSec: 0.48,
    pauseMs: 2800,
    wave: 'sine',
    gain: 0.16,
  },
  {
    id: 'warm_espresso',
    labelAr: 'نغمة الكافيه الدافئة (هوت شوكليت)',
    labelEn: 'Cozy Lounge & Hot Chocolate',
    descAr: 'نغمات شتوية ناعمة للمشروبات الساخنة والماتشا',
    descEn: 'Cozy acoustic lounge tones for hot chocolate & matcha',
    notes: [293.66, 369.99, 440.0, 554.37, 493.88, 440.0, 369.99, 329.63],
    stepSec: 0.28,
    noteDurSec: 0.54,
    pauseMs: 3000,
    wave: 'sine',
    gain: 0.15,
  },
  {
    id: 'golden_welcome',
    labelAr: 'ترحيب ملكي مشرق',
    labelEn: 'Golden Welcome Fanfare',
    descAr: 'تدرج متناغم وحيوي للترحيب بالعميل عند المسح',
    descEn: 'Bright welcoming harmonic chime',
    notes: [392.0, 493.88, 587.33, 783.99, 739.99, 587.33, 659.25, 783.99],
    stepSec: 0.22,
    noteDurSec: 0.4,
    pauseMs: 2500,
    wave: 'triangle',
    gain: 0.13,
  },
  {
    id: 'crystal_harp',
    labelAr: 'نغمة قيثارة هادئة',
    labelEn: 'Crystal Soft Harp',
    descAr: 'نغمة خماسية رقيقة ومريحة للأذن',
    descEn: 'Gentle pentatonic harp shimmer',
    notes: [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 523.25],
    stepSec: 0.27,
    noteDurSec: 0.55,
    pauseMs: 2900,
    wave: 'sine',
    gain: 0.14,
  },
];

let promoSessionId = 0;
let promoLoopTimer: number | null = null;
let promoAudioElement: HTMLAudioElement | null = null;
let promoBufferSource: AudioBufferSourceNode | null = null;
const promoActiveOscs = new Set<OscillatorNode>();
const promoActiveGains = new Set<GainNode>();

export function stopPromoAdAudio(): void {
  promoSessionId += 1;

  if (promoLoopTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(promoLoopTimer);
    promoLoopTimer = null;
  }

  if (promoBufferSource) {
    try {
      promoBufferSource.stop();
      promoBufferSource.disconnect();
    } catch {
      // Ignore already stopped nodes
    }
    promoBufferSource = null;
  }

  promoActiveGains.forEach((gain) => {
    try {
      const ctx = gain.context;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
    } catch {
      // Ignore already ended nodes
    }
  });
  promoActiveGains.clear();

  promoActiveOscs.forEach((osc) => {
    try {
      osc.stop(osc.context.currentTime + 0.06);
    } catch {
      try {
        osc.stop();
      } catch {
        // Ignore
      }
    }
  });
  promoActiveOscs.clear();

  if (promoAudioElement) {
    try {
      promoAudioElement.pause();
      promoAudioElement.currentTime = 0;
      promoAudioElement.removeAttribute('src');
      promoAudioElement.load();
    } catch {
      // Ignore cleanup issues
    }
    promoAudioElement = null;
  }
}

function schedulePromoMelodyPhrase(meta: PromoAdSoundMeta, sessionGuard: number): boolean {
  if (sessionGuard !== promoSessionId) return false;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== 'running') return false;

  const now = ctx.currentTime;
  meta.notes.forEach((freq, idx) => {
    const startAt = now + idx * meta.stepSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = meta.wave;
    osc.frequency.setValueAtTime(freq, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(meta.gain, startAt + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + meta.noteDurSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    promoActiveOscs.add(osc);
    promoActiveGains.add(gain);
    osc.onended = () => {
      promoActiveOscs.delete(osc);
      promoActiveGains.delete(gain);
    };

    osc.start(startAt);
    osc.stop(startAt + meta.noteDurSec + 0.04);
  });
  return true;
}

export async function startPromoAdAudio(options: {
  preset?: PromoAdSoundPreset;
  customUrl?: string;
  loop?: boolean;
}): Promise<{ started: boolean; blocked: boolean }> {
  stopPromoAdAudio();
  const sessionGuard = promoSessionId;
  const { preset = 'freshly_groove', customUrl, loop = true } = options;

  if (preset === 'custom' && customUrl && customUrl.trim()) {
    const cleanUrl = customUrl.trim();
    try {
      const audio = new Audio(cleanUrl);
      audio.loop = loop;
      audio.volume = 0.7;
      promoAudioElement = audio;
      await audio.play();
      if (sessionGuard !== promoSessionId) {
        try {
          audio.pause();
          audio.currentTime = 0;
          audio.removeAttribute('src');
        } catch {
          // Ignore
        }
        return { started: false, blocked: false };
      }
      return { started: true, blocked: false };
    } catch (err) {
      if (sessionGuard !== promoSessionId) {
        return { started: false, blocked: false };
      }
      const isAutoplayBlock =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'AbortError');
      if (isAutoplayBlock) {
        return { started: false, blocked: true };
      }
      // Fallback: decode data URL via Web Audio API so selected phone tone STILL plays instead of default
      if (cleanUrl.startsWith('data:')) {
        const ctx = getAudioContext();
        const rawBuf = decodeDataUrlToArrayBuffer(cleanUrl);
        if (ctx && rawBuf) {
          if (ctx.state === 'suspended') {
            try {
              await Promise.race([
                ctx.resume(),
                new Promise((resolve) => setTimeout(resolve, 180)),
              ]);
            } catch {
              // Ignore
            }
          }
          if (sessionGuard !== promoSessionId) {
            return { started: false, blocked: false };
          }
          if (ctx.state !== 'running') {
            return { started: false, blocked: true };
          }
          try {
            const decoded = await ctx.decodeAudioData(rawBuf.slice(0));
            if (sessionGuard !== promoSessionId) {
              return { started: false, blocked: false };
            }
            const src = ctx.createBufferSource();
            const gain = ctx.createGain();
            gain.gain.value = 0.72;
            src.buffer = decoded;
            src.loop = loop;
            src.connect(gain);
            gain.connect(ctx.destination);
            promoBufferSource = src;
            src.onended = () => {
              if (promoBufferSource === src) promoBufferSource = null;
            };
            src.start(0);
            return { started: true, blocked: false };
          } catch {
            // Do NOT fall back silently to default melody when user chose a custom tone
            return { started: false, blocked: false };
          }
        }
      }
      return { started: false, blocked: false };
    }
  }

  const meta =
    PROMO_AD_SOUNDS.find((s) => s.id === preset) || PROMO_AD_SOUNDS[0];
  const ctx = getAudioContext();
  if (!ctx) return { started: false, blocked: false };

  if (ctx.state === 'suspended') {
    try {
      await Promise.race([
        ctx.resume(),
        new Promise((resolve) => setTimeout(resolve, 180)),
      ]);
    } catch {
      // Ignore
    }
  }

  if (sessionGuard !== promoSessionId) {
    return { started: false, blocked: false };
  }

  if (ctx.state !== 'running') {
    return { started: false, blocked: true };
  }

  schedulePromoMelodyPhrase(meta, sessionGuard);
  if (loop && typeof window !== 'undefined') {
    promoLoopTimer = window.setInterval(() => {
      if (sessionGuard !== promoSessionId) {
        if (promoLoopTimer !== null) {
          window.clearInterval(promoLoopTimer);
          promoLoopTimer = null;
        }
        return;
      }
      schedulePromoMelodyPhrase(meta, sessionGuard);
    }, meta.pauseMs);
  }
  return { started: true, blocked: false };
}

function encodeMono8BitWavBase64(samples: Float32Array, sampleRate: number): string {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) {
      view.setUint8(offset + i, s.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true); // byteRate = sampleRate * 1 * 1
  view.setUint16(32, 1, true); // blockAlign
  view.setUint16(34, 8, true); // 8-bit unsigned PCM
  writeStr(36, 'data');
  view.setUint32(40, numSamples, true);

  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setUint8(44 + i, Math.round((clamped + 1) * 127.5));
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function verifyAudioElementLoads(dataUrl: string): Promise<boolean> {
  if (typeof Audio === 'undefined') return Promise.resolve(false);
  return new Promise<boolean>((resolve) => {
    const audio = new Audio();
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.oncanplay = null;
      audio.onerror = null;
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // Ignore cleanup
      }
      resolve(ok);
    };
    const timer = window.setTimeout(() => done(false), 1100);
    audio.onloadedmetadata = () => done(!Number.isNaN(audio.duration) && audio.duration > 0.05);
    audio.oncanplay = () => done(true);
    audio.onerror = () => done(false);
    audio.src = dataUrl;
    audio.load();
  });
}

export async function processPhoneAudioFileToDataUrl(
  file: File,
  options?: { maxBytes?: number; maxSec?: number }
): Promise<string> {
  const maxBytes = options?.maxBytes ?? 225000;
  const maxSec = options?.maxSec ?? 14;

  // Fast path only if compact AND in a universally supported MIME verified to load on this browser
  if (file.size <= Math.floor(maxBytes * 0.72)) {
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read audio file'));
      reader.readAsDataURL(file);
    });
    if (
      rawDataUrl.length <= maxBytes &&
      /^data:audio\/(mpeg|mp3|wav|x-wav|wave|ogg);base64,/i.test(rawDataUrl) &&
      (await verifyAudioElementLoads(rawDataUrl))
    ) {
      return rawDataUrl;
    }
  }

  // Decode phone audio files (MP3 / M4A / AAC / WAV / OGG / OPUS) and optimize to universal mono PCM WAV
  const arrayBuffer = await file.arrayBuffer();
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) {
    throw new Error('Audio processing unavailable');
  }
  const decodeCtx = new Ctx();
  try {
    const decoded = await decodeCtx.decodeAudioData(arrayBuffer.slice(0));
    const attempts = [
      { targetRate: 11025, maxSec: Math.min(maxSec, 13.5) },
      { targetRate: 9000, maxSec: Math.min(maxSec, 11) },
      { targetRate: 8000, maxSec: Math.min(maxSec, 8.5) },
      { targetRate: 8000, maxSec: Math.min(maxSec, 5.5) },
    ];

    for (const attempt of attempts) {
      const clipDuration = Math.min(decoded.duration, attempt.maxSec);
      const frameCount = Math.max(1, Math.floor(clipDuration * attempt.targetRate));
      const OfflineCtx =
        window.OfflineAudioContext ||
        (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext })
          .webkitOfflineAudioContext;

      let monoSamples: Float32Array;
      if (OfflineCtx) {
        const offline = new OfflineCtx(1, frameCount, attempt.targetRate);
        const source = offline.createBufferSource();
        source.buffer = decoded;
        source.connect(offline.destination);
        source.start(0, 0, clipDuration);
        const rendered = await offline.startRendering();
        monoSamples = new Float32Array(rendered.getChannelData(0));
      } else {
        const src = decoded.getChannelData(0);
        const ratio = decoded.sampleRate / attempt.targetRate;
        monoSamples = new Float32Array(frameCount);
        for (let i = 0; i < frameCount; i++) {
          monoSamples[i] = src[Math.min(src.length - 1, Math.floor(i * ratio))];
        }
      }

      // Smooth fade-in and fade-out for clean playback & looping
      const fadeInSamples = Math.min(monoSamples.length, Math.floor(attempt.targetRate * 0.1));
      const fadeOutSamples = Math.min(monoSamples.length, Math.floor(attempt.targetRate * 0.3));
      for (let i = 0; i < fadeInSamples; i++) {
        monoSamples[i] *= i / Math.max(1, fadeInSamples);
      }
      for (let i = 0; i < fadeOutSamples; i++) {
        const idx = monoSamples.length - 1 - i;
        monoSamples[idx] *= i / Math.max(1, fadeOutSamples);
      }

      const dataUrl = encodeMono8BitWavBase64(monoSamples, attempt.targetRate);
      if (dataUrl.length <= maxBytes) {
        return dataUrl;
      }
    }

    throw new Error('Audio clip exceeded cloud storage size limit');
  } finally {
    decodeCtx.close().catch(() => {});
  }
}

