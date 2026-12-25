import { getTodayDateKey } from './prayerUtils';

const STREAK_STORAGE_KEY = 'qalbi_daily_streak_v1';

export interface DailyProgressState {
  streakDays: number;
  lastActiveDateKey: string;
  questDateKey: string;
  reflectionReadToday: boolean;
  spaceVisitedToday: boolean;
  reflectionAwardedToday: boolean;
  spaceAwardedToday: boolean;
  dhikrGoalAwardedToday: boolean;
  verseIndex: number;
}

function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function readDailyProgress(): DailyProgressState {
  const today = getTodayDateKey();
  const fallback: DailyProgressState = {
    streakDays: 1,
    lastActiveDateKey: today,
    questDateKey: today,
    reflectionReadToday: false,
    spaceVisitedToday: false,
    reflectionAwardedToday: false,
    spaceAwardedToday: false,
    dhikrGoalAwardedToday: false,
    verseIndex: new Date().getDate() % 8,
  };

  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(fallback));
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<DailyProgressState>;
    const yesterday = getYesterdayDateKey();
    let streakDays =
      typeof parsed.streakDays === 'number' && Number.isFinite(parsed.streakDays)
        ? Math.max(1, Math.floor(parsed.streakDays))
        : 1;
    const lastActive =
      typeof parsed.lastActiveDateKey === 'string' ? parsed.lastActiveDateKey : today;

    if (lastActive !== today) {
      streakDays = lastActive === yesterday ? streakDays + 1 : 1;
    }

    const isSameQuestDay = parsed.questDateKey === today;
    const next: DailyProgressState = {
      streakDays,
      lastActiveDateKey: today,
      questDateKey: today,
      reflectionReadToday: isSameQuestDay ? Boolean(parsed.reflectionReadToday) : false,
      spaceVisitedToday: isSameQuestDay ? Boolean(parsed.spaceVisitedToday) : false,
      reflectionAwardedToday: isSameQuestDay ? Boolean(parsed.reflectionAwardedToday) : false,
      spaceAwardedToday: isSameQuestDay ? Boolean(parsed.spaceAwardedToday) : false,
      dhikrGoalAwardedToday: isSameQuestDay ? Boolean(parsed.dhikrGoalAwardedToday) : false,
      verseIndex:
        typeof parsed.verseIndex === 'number' && Number.isFinite(parsed.verseIndex)
          ? Math.max(0, Math.floor(parsed.verseIndex))
          : fallback.verseIndex,
    };
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(next));
    return next;
  } catch {
    return fallback;
  }
}

export function saveDailyProgress(next: DailyProgressState): DailyProgressState {
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or restricted iframe errors
  }
  return next;
}

export function markSpaceVisitedToday(): void {
  const current = readDailyProgress();
  if (current.spaceVisitedToday) return;
  saveDailyProgress({
    ...current,
    spaceVisitedToday: true,
  });
}
