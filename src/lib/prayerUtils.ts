import type { PrayerName } from './types';

export const PRAYER_ORDER: PrayerName[] = [
  'Fajr',
  'Dhuhr',
  'Asr',
  'Maghrib',
  'Isha',
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseTimeToday(hhmm: string, reference: Date): Date {
  const [hStr, mStr] = hhmm.split(':');
  const d = new Date(reference);
  d.setHours(Number(hStr) || 0, Number(mStr) || 0, 0, 0);
  return d;
}

export interface NextPrayerInfo {
  nextPrayer: PrayerName;
  nextTimeLabel: string;
  countdownText: string;
  secondsRemaining: number;
  activeWindowPrayer: PrayerName | null;
}

export function computePrayerCountdown(
  timings: Record<PrayerName, string>,
  now: Date = new Date()
): NextPrayerInfo {
  let activeWindowPrayer: PrayerName | null = null;
  let nextPrayer: PrayerName = 'Fajr';
  let nextTarget: Date | null = null;

  for (const name of PRAYER_ORDER) {
    const start = parseTimeToday(timings[name], now);
    const diffMs = now.getTime() - start.getTime();
    // 15-minute Salah Focus window starting at prayer time
    if (diffMs >= 0 && diffMs < 15 * 60 * 1000) {
      activeWindowPrayer = name;
    }
    if (start.getTime() > now.getTime() && !nextTarget) {
      nextPrayer = name;
      nextTarget = start;
    }
  }

  // If past Isha, target tomorrow's Fajr
  if (!nextTarget) {
    nextPrayer = 'Fajr';
    const tomorrowFajr = parseTimeToday(timings.Fajr, now);
    tomorrowFajr.setDate(tomorrowFajr.getDate() + 1);
    nextTarget = tomorrowFajr;
  }

  const remainingSec = Math.max(
    0,
    Math.floor((nextTarget.getTime() - now.getTime()) / 1000)
  );
  const hrs = Math.floor(remainingSec / 3600);
  const mins = Math.floor((remainingSec % 3600) / 60);
  const secs = remainingSec % 60;

  const countdownText =
    hrs > 0
      ? `${hrs}h ${String(mins).padStart(2, '0')}m`
      : `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;

  return {
    nextPrayer,
    nextTimeLabel: format12Hour(timings[nextPrayer]),
    countdownText,
    secondsRemaining: remainingSec,
    activeWindowPrayer,
  };
}

export function format12Hour(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}
