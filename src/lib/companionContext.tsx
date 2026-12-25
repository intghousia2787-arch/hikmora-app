import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Sparkles } from 'lucide-react';
import {
  saveCompanionProfile,
  subscribeCompanionProfile,
  updateLockSettings,
} from './familyService';
import { getTodayDateKey } from './prayerUtils';
import {
  COMPANION_UI,
  formatTemplate,
  normalizeCompanionLang,
  type CompanionLang,
} from './companionI18n';
import {
  EMPTY_FOCUS_PRESETS,
  type CompanionMood,
  type FamilyDoc,
  type FocusPresetsState,
  type ToolkitState,
} from './types';

const GUEST_STORAGE_KEY = 'qalbi_companion_state_v1';
export const COMPANION_NAME_STORAGE_KEY = 'qalbi_companion_name';
const LANG_STORAGE_KEY = 'qalbi_app_language_v1';
const PAUSE_UNTIL_STORAGE_KEY = 'qalbi_prayer_pause_until_v1';
const AUTO_SALAH_KEY = 'hikmora_auto_salah_pause';
const DEFAULT_COMPANION_NAME = 'Habibi';
const VAULT_PAUSE_WINDOW_MS = 20 * 60 * 1000;

function readExplicitCompanionName(): string | null {
  try {
    const raw = localStorage.getItem(COMPANION_NAME_STORAGE_KEY);
    const cleaned = raw ? raw.trim().slice(0, 28) : '';
    return cleaned || null;
  } catch {
    return null;
  }
}

function resolveCompanionName(raw?: string | null): string {
  const explicit = readExplicitCompanionName();
  if (explicit) return explicit;
  const cleaned = typeof raw === 'string' ? raw.trim().slice(0, 28) : '';
  if (!cleaned || cleaned.toLowerCase() === 'haya') {
    return DEFAULT_COMPANION_NAME;
  }
  return cleaned;
}

interface StoredCompanionState {
  name: string;
  barakahPoints: number;
  dhikrDateKey: string;
  dhikrToday: number;
  presets: FocusPresetsState;
}

function getStorageKey(familyCode?: string | null): string {
  return familyCode ? `${GUEST_STORAGE_KEY}_${familyCode}` : GUEST_STORAGE_KEY;
}

function readAutoSalahDefault(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_SALAH_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // Ignore storage access errors
  }
  return EMPTY_FOCUS_PRESETS.salahFocus;
}

function readStoredState(familyCode?: string | null): StoredCompanionState {
  const today = getTodayDateKey();
  const explicitName = readExplicitCompanionName();
  const fallback: StoredCompanionState = {
    name: explicitName || DEFAULT_COMPANION_NAME,
    barakahPoints: 0,
    dhikrDateKey: today,
    dhikrToday: 0,
    presets: {
      ...EMPTY_FOCUS_PRESETS,
      salahFocus: readAutoSalahDefault(),
    },
  };

  try {
    const raw =
      localStorage.getItem(getStorageKey(familyCode)) ??
      (familyCode ? localStorage.getItem(GUEST_STORAGE_KEY) : null);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredCompanionState>;
    const dhikrDateKey =
      typeof parsed.dhikrDateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dhikrDateKey)
        ? parsed.dhikrDateKey
        : today;
    const name = resolveCompanionName(parsed.name);
    const barakahPoints =
      typeof parsed.barakahPoints === 'number' && Number.isFinite(parsed.barakahPoints)
        ? Math.max(0, Math.min(1000000, Math.floor(parsed.barakahPoints)))
        : 0;
    const dhikrToday =
      dhikrDateKey === today &&
      typeof parsed.dhikrToday === 'number' &&
      Number.isFinite(parsed.dhikrToday)
        ? Math.max(0, Math.min(10000, Math.floor(parsed.dhikrToday)))
        : 0;
    const p: Partial<FocusPresetsState> = parsed.presets ?? {};
    return {
      name,
      barakahPoints,
      dhikrDateKey: today,
      dhikrToday,
      presets: {
        salahFocus: typeof p.salahFocus === 'boolean' ? p.salahFocus : readAutoSalahDefault(),
        jummahMode: typeof p.jummahMode === 'boolean' ? p.jummahMode : EMPTY_FOCUS_PRESETS.jummahMode,
        tahajjudCalm: typeof p.tahajjudCalm === 'boolean' ? p.tahajjudCalm : EMPTY_FOCUS_PRESETS.tahajjudCalm,
        studyLock: typeof p.studyLock === 'boolean' ? p.studyLock : EMPTY_FOCUS_PRESETS.studyLock,
      },
    };
  } catch {
    return fallback;
  }
}

function readStoredLanguage(): CompanionLang {
  try {
    return normalizeCompanionLang(localStorage.getItem(LANG_STORAGE_KEY));
  } catch {
    return 'en';
  }
}

function readPauseUntil(): number {
  try {
    const raw = localStorage.getItem(PAUSE_UNTIL_STORAGE_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > Date.now() ? n : 0;
  } catch {
    return 0;
  }
}

export function computeCompanionMood(input: {
  now?: Date;
  prayersToday: number;
  dhikrToday: number;
  studyMinutesToday: number;
  walletSpentToday: number;
  walletBalanceMinutes: number;
  isHomeworkLocked: boolean;
  activePrayerPending: boolean;
  tahajjudCalm: boolean;
}): CompanionMood {
  const hour = (input.now ?? new Date()).getHours();
  if (
    hour >= 22 ||
    hour < 5 ||
    (input.tahajjudCalm && (hour >= 21 || hour < 6))
  ) {
    return 'sleepy';
  }
  if (
    (input.walletSpentToday >= 60 && input.walletBalanceMinutes === 0) ||
    input.isHomeworkLocked ||
    input.activePrayerPending ||
    (hour >= 14 &&
      input.prayersToday === 0 &&
      input.dhikrToday === 0 &&
      input.studyMinutesToday === 0)
  ) {
    return 'resting';
  }
  if (input.prayersToday > 0 || input.dhikrToday >= 12 || input.studyMinutesToday > 0) {
    return 'thriving';
  }
  return 'thriving';
}

interface PrayerPauseState {
  open: boolean;
  reason: 'vault' | 'manual';
  onUnlocked?: () => void;
}

interface CompanionContextValue {
  name: string;
  renameCompanion: (nextName: string) => void;
  barakahPoints: number;
  dhikrToday: number;
  presets: FocusPresetsState;
  togglePreset: (key: keyof FocusPresetsState) => void;
  setPreset: (key: keyof FocusPresetsState, value: boolean) => void;
  language: CompanionLang;
  setLanguage: (lang: CompanionLang) => void;
  mood: CompanionMood;
  moodMessage: string;
  prayersToday: number;
  studyMinutesToday: number;
  setActivePrayerPending: (pending: boolean) => void;
  incrementDhikr: (delta?: number) => void;
  awardBarakah: (points: number, toastMessage?: string) => void;
  prayerPause: PrayerPauseState;
  openPrayerPause: (reason: 'vault' | 'manual', onUnlocked?: () => void) => void;
  closePrayerPause: () => void;
  completePrayerPause: (rewardPoints: number, dhikrAdded?: number) => void;
  isVaultPauseUnlocked: boolean;
  showToast: (message: string) => void;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
}

const CompanionContext = createContext<CompanionContextValue | null>(null);

interface CompanionProviderProps {
  family: FamilyDoc | null;
  toolkit: ToolkitState | null;
  actorUid: string | null;
  children: React.ReactNode;
}

export const CompanionProvider: React.FC<CompanionProviderProps> = ({
  family,
  toolkit,
  actorUid,
  children,
}) => {
  const familyCode = family?.familyCode ?? null;
  const [state, setState] = useState<StoredCompanionState>(() =>
    readStoredState(familyCode),
  );
  const [language, setLanguageState] = useState<CompanionLang>(() =>
    family?.parentLanguage ? normalizeCompanionLang(family.parentLanguage) : readStoredLanguage(),
  );
  const [activePrayerPending, setActivePrayerPending] = useState(false);
  const [prayerPause, setPrayerPause] = useState<PrayerPauseState>({
    open: false,
    reason: 'manual',
  });
  const [pauseUntil, setPauseUntil] = useState<number>(() => readPauseUntil());
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const familyRef = useRef(family);
  familyRef.current = family;
  const actorUidRef = useRef(actorUid);
  actorUidRef.current = actorUid;
  const prayerPauseRef = useRef(prayerPause);
  prayerPauseRef.current = prayerPause;

  const showToast = useCallback((message: string) => {
    if (!message.trim()) return;
    setToast({ id: Date.now(), message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Periodic minute clock + exact unlock expiry timer
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!pauseUntil || pauseUntil <= Date.now()) return;
    const delay = Math.max(250, pauseUntil - Date.now() + 100);
    const t = setTimeout(() => {
      setNowMs(Date.now());
      setPauseUntil(0);
      try {
        localStorage.removeItem(PAUSE_UNTIL_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }, delay);
    return () => clearTimeout(t);
  }, [pauseUntil]);

  // Reload cached state when switching familyCode
  useEffect(() => {
    dirtyRef.current = false;
    setState(readStoredState(familyCode));
  }, [familyCode]);

  // Sync language when family parentLanguage updates
  useEffect(() => {
    if (!family?.parentLanguage) return;
    const next = normalizeCompanionLang(family.parentLanguage);
    setLanguageState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore
    }
  }, [family?.parentLanguage]);

  // Subscribe to Firestore companion profile when signed in and paired
  useEffect(() => {
    if (!familyCode || !actorUid) return;
    return subscribeCompanionProfile(familyCode, (remote) => {
      if (!remote) return;
      const today = getTodayDateKey();
      const nextState: StoredCompanionState = {
        name: resolveCompanionName(remote.name),
        barakahPoints: Math.max(0, remote.barakahPoints),
        dhikrDateKey: today,
        dhikrToday: remote.dhikrDateKey === today ? Math.max(0, remote.dhikrToday) : 0,
        presets: {
          salahFocus: remote.presetSalahFocus,
          jummahMode: remote.presetJummahMode,
          tahajjudCalm: remote.presetTahajjudCalm,
          studyLock: remote.presetStudyLock,
        },
      };
      dirtyRef.current = false;
      setState(nextState);
      try {
        localStorage.setItem(getStorageKey(familyCode), JSON.stringify(nextState));
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(nextState));
        localStorage.setItem(AUTO_SALAH_KEY, String(nextState.presets.salahFocus));
      } catch {
        // Ignore
      }
    });
  }, [familyCode, actorUid]);

  // Persist to localStorage and debounce Firestore writes on local mutations
  useEffect(() => {
    try {
      localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(state));
      if (familyCode) {
        localStorage.setItem(getStorageKey(familyCode), JSON.stringify(state));
      }
      localStorage.setItem(AUTO_SALAH_KEY, String(state.presets.salahFocus));
    } catch {
      // Ignore storage quota issues
    }

    if (!dirtyRef.current || !familyCode || !actorUid) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const snapshot = state;
    saveTimerRef.current = setTimeout(() => {
      const currentFamily = familyRef.current;
      if (!currentFamily || currentFamily.familyCode !== familyCode) return;
      dirtyRef.current = false;
      void saveCompanionProfile(currentFamily, {
        name: snapshot.name,
        barakahPoints: snapshot.barakahPoints,
        dhikrDateKey: snapshot.dhikrDateKey || getTodayDateKey(),
        dhikrToday: snapshot.dhikrToday,
        presetSalahFocus: snapshot.presets.salahFocus,
        presetJummahMode: snapshot.presets.jummahMode,
        presetTahajjudCalm: snapshot.presets.tahajjudCalm,
        presetStudyLock: snapshot.presets.studyLock,
      });
    }, 450);
  }, [state, familyCode, actorUid]);

  const setLanguage = useCallback((lang: CompanionLang) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore
    }
  }, []);

  const renameCompanion = useCallback((nextName: string) => {
    const cleaned = nextName.trim().slice(0, 28);
    if (!cleaned) return;
    dirtyRef.current = true;
    try {
      localStorage.setItem(COMPANION_NAME_STORAGE_KEY, cleaned);
    } catch {
      // Ignore storage access errors
    }
    setState((prev) => ({ ...prev, name: cleaned }));
  }, []);

  const setPreset = useCallback((key: keyof FocusPresetsState, value: boolean) => {
    dirtyRef.current = true;
    setState((prev) => {
      if (prev.presets[key] === value) return prev;
      return {
        ...prev,
        presets: {
          ...prev.presets,
          [key]: value,
        },
      };
    });

    if (key === 'studyLock') {
      const fam = familyRef.current;
      const uid = actorUidRef.current;
      if (fam && uid && uid === fam.parentUid) {
        void updateLockSettings(fam, { lockVideoVault: value }).catch(() => {});
      }
    }
  }, []);

  const togglePreset = useCallback(
    (key: keyof FocusPresetsState) => {
      setPreset(key, !stateRef.current.presets[key]);
    },
    [setPreset],
  );

  const awardBarakah = useCallback(
    (points: number, toastMessage?: string) => {
      const safePts = Math.max(0, Math.floor(points));
      if (safePts === 0) return;
      dirtyRef.current = true;
      setState((prev) => ({
        ...prev,
        barakahPoints: Math.min(1000000, prev.barakahPoints + safePts),
      }));
      if (toastMessage) {
        showToast(toastMessage);
      } else {
        const ui = COMPANION_UI[language];
        showToast(
          formatTemplate(ui.toastBarakah, { pts: safePts, name: stateRef.current.name }),
        );
      }
    },
    [language, showToast],
  );

  const incrementDhikr = useCallback(
    (delta = 1) => {
      const safeDelta = Math.max(1, Math.floor(delta));
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12);
      }
      const today = getTodayDateKey();
      const prev = stateRef.current;
      const baseCount = prev.dhikrDateKey === today ? prev.dhikrToday : 0;
      const nextCount = Math.min(10000, baseCount + safeDelta);
      const batchesCrossed = Math.floor(nextCount / 10) - Math.floor(baseCount / 10);
      const bonus = batchesCrossed > 0 ? batchesCrossed * 5 : 0;

      dirtyRef.current = true;
      setState({
        ...prev,
        dhikrDateKey: today,
        dhikrToday: nextCount,
        barakahPoints: Math.min(1000000, prev.barakahPoints + bonus),
      });

      if (bonus > 0) {
        const ui = COMPANION_UI[language];
        showToast(formatTemplate(ui.toastDhikrBatch, { pts: bonus }));
      }
    },
    [language, showToast],
  );

  const openPrayerPause = useCallback(
    (reason: 'vault' | 'manual', onUnlocked?: () => void) => {
      setPrayerPause({ open: true, reason, onUnlocked });
    },
    [],
  );

  const closePrayerPause = useCallback(() => {
    setPrayerPause((prev) => ({ ...prev, open: false, onUnlocked: undefined }));
  }, []);

  const completePrayerPause = useCallback(
    (rewardPoints: number, dhikrAdded = 0) => {
      const today = getTodayDateKey();
      const safePts = Math.max(0, Math.floor(rewardPoints));
      const safeDhikr = Math.max(0, Math.floor(dhikrAdded));

      dirtyRef.current = true;
      setState((prev) => {
        const baseDhikr = prev.dhikrDateKey === today ? prev.dhikrToday : 0;
        return {
          ...prev,
          dhikrDateKey: today,
          dhikrToday: Math.min(10000, baseDhikr + safeDhikr),
          barakahPoints: Math.min(1000000, prev.barakahPoints + safePts),
        };
      });

      const currentPause = prayerPauseRef.current;
      if (currentPause.reason === 'vault') {
        const until = Date.now() + VAULT_PAUSE_WINDOW_MS;
        setPauseUntil(until);
        setNowMs(Date.now());
        try {
          localStorage.setItem(PAUSE_UNTIL_STORAGE_KEY, String(until));
        } catch {
          // Ignore
        }
      }
      setPrayerPause({ open: false, reason: 'manual', onUnlocked: undefined });

      if (safePts > 0) {
        const ui = COMPANION_UI[language];
        showToast(
          formatTemplate(ui.toastBarakah, { pts: safePts, name: stateRef.current.name }),
        );
      }
      if (currentPause.onUnlocked) {
        currentPause.onUnlocked();
      }
    },
    [language, showToast],
  );

  const todayKey = getTodayDateKey();
  const prayersToday =
    family && family.todayDateKey === todayKey
      ? Math.max(0, Math.min(5, family.prayersCompletedToday || 0))
      : 0;
  const studyMinutesToday =
    family && family.todayDateKey === todayKey
      ? Math.max(0, family.studyMinutesToday || 0)
      : 0;
  const dhikrToday = state.dhikrDateKey === todayKey ? state.dhikrToday : 0;
  const isHomeworkLocked = family?.homeworkStatus === 'LOCKED_PENDING';
  const walletSpentToday = toolkit?.walletSpentToday ?? 0;
  const walletBalanceMinutes = toolkit?.walletBalanceMinutes ?? 0;

  const mood = useMemo(
    () =>
      computeCompanionMood({
        now: new Date(nowMs),
        prayersToday,
        dhikrToday,
        studyMinutesToday,
        walletSpentToday,
        walletBalanceMinutes,
        isHomeworkLocked,
        activePrayerPending,
        tahajjudCalm: state.presets.tahajjudCalm,
      }),
    [
      nowMs,
      prayersToday,
      dhikrToday,
      studyMinutesToday,
      walletSpentToday,
      walletBalanceMinutes,
      isHomeworkLocked,
      activePrayerPending,
      state.presets.tahajjudCalm,
    ],
  );

  const moodMessage = useMemo(() => {
    const ui = COMPANION_UI[language];
    if (mood === 'sleepy') return formatTemplate(ui.msgSleepy, { name: state.name });
    if (mood === 'resting') {
      return formatTemplate(
        activePrayerPending ? ui.msgRestingPrayer : ui.msgResting,
        { name: state.name },
      );
    }
    return formatTemplate(
      prayersToday > 0 ? ui.msgThrivingPrayer : ui.msgThriving,
      { name: state.name },
    );
  }, [language, mood, state.name, activePrayerPending, prayersToday]);

  const isVaultPauseUnlocked = pauseUntil > nowMs;

  const value = useMemo<CompanionContextValue>(
    () => ({
      name: state.name,
      renameCompanion,
      barakahPoints: state.barakahPoints,
      dhikrToday,
      presets: state.presets,
      togglePreset,
      setPreset,
      language,
      setLanguage,
      mood,
      moodMessage,
      prayersToday,
      studyMinutesToday,
      setActivePrayerPending,
      incrementDhikr,
      awardBarakah,
      prayerPause,
      openPrayerPause,
      closePrayerPause,
      completePrayerPause,
      isVaultPauseUnlocked,
      showToast,
      chatOpen,
      setChatOpen,
    }),
    [
      state.name,
      state.barakahPoints,
      state.presets,
      dhikrToday,
      renameCompanion,
      togglePreset,
      setPreset,
      language,
      setLanguage,
      mood,
      moodMessage,
      prayersToday,
      studyMinutesToday,
      incrementDhikr,
      awardBarakah,
      prayerPause,
      openPrayerPause,
      closePrayerPause,
      completePrayerPause,
      isVaultPauseUnlocked,
      showToast,
      chatOpen,
    ],
  );

  return (
    <CompanionContext.Provider value={value}>
      {children}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="habibi-pop fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-2xl bg-[#065F46] text-amber-50 border border-amber-300/45 shadow-xl flex items-center gap-2 text-xs sm:text-sm font-semibold pointer-events-none"
        >
          <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </CompanionContext.Provider>
  );
};

export function useCompanion(): CompanionContextValue {
  const ctx = useContext(CompanionContext);
  if (!ctx) {
    throw new Error('useCompanion must be used inside a CompanionProvider');
  }
  return ctx;
}
