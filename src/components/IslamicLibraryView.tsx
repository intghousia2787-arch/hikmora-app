import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  HardDriveDownload,
  Headphones,
  Heart,
  Library,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Square,
  Volume2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  DUA_CATEGORIES,
  getGlobalAyahNumber,
  HADITH_CATEGORIES,
  HADITH_COLLECTION_IDS,
  HADITH_COLLECTION_META,
  LIBRARY_LANGUAGE_INFO,
  QARI_RECITERS,
  QURAN_JUZ_INDEX,
  QURAN_SURAH_INDEX,
  SEEDED_DUAS,
  type CachedHadithCollection,
  type CachedSurahData,
  type DuaCategory,
  type DuaEntry,
  type HadithCategory,
  type HadithCollectionId,
  type HadithEntry,
  type LibraryFontSize,
  type LibraryLanguage,
  type QuranVerse,
  type SurahMeta,
} from '../data/islamicLibrarySeed';
import {
  DEFAULT_LIBRARY_PREFS,
  downloadExtendedDuasForOffline,
  downloadHadithCollectionForOffline,
  downloadSurahAudioForOffline,
  downloadSurahForOffline,
  extendedDuasNeedAudioUpgrade,
  getCachedAudioSurahs,
  getCachedHadithCollection,
  getCachedSurah,
  getExtendedDuas,
  getJuzVerses,
  getLastRead,
  getLibraryBookmarks,
  getLibraryPreferences,
  getOfflineHadithCollectionIds,
  getOfflineSurahNumbers,
  getPlayableAudioSrc,
  getPlayableMediaUrl,
  getTasbihCounts,
  initializeOfflineLibrarySeeds,
  resolveAyahAudioUrl,
  saveLastRead,
  saveLibraryBookmarks,
  saveLibraryPreferences,
  saveTasbihCounts,
  type LastReadState,
  type LibraryBookmarksState,
  type LibraryPreferences,
  type MuftiVoiceId,
} from '../lib/offlineLibraryDb';
import {
  playAudioPayload,
  playSequentialAudioUrls,
  preparePlayableAudio,
  qariIdToVoiceId,
  speakSegmentedBrowserVoice,
  stopAllBrowserSpeech,
  type ActiveAudioHandle,
} from '../lib/speechAudio';
import {
  ArabesqueCornerAccents,
  MaktabatArchWatermark,
} from './HikmoraBrandMarks';
import { OfflineDownloadsModal } from './OfflineDownloadsModal';
import {
  VerseContextDrawer,
  type VerseContextTarget,
} from './VerseContextDrawer';
import maktabatHeaderLight from '../assets/images/maktabat_header_light_1795746524461.jpg';
import maktabatHeaderNight from '../assets/images/maktabat_header_night_1795746523797.jpg';

type LibraryTab = 'quran' | 'hadith' | 'duas';
type QuranBrowseMode = 'surah' | 'juz';

interface IslamicLibraryViewProps {
  defaultLanguage?: LibraryLanguage;
  dailyTargetCompleted?: boolean;
  onCompleteDailyTarget?: (label: string) => Promise<void> | void;
}

const FONT_SIZE_CLASSES: Record<
  LibraryFontSize,
  { label: string; arabic: string; translit: string; translation: string }
> = {
  sm: {
    label: 'Small',
    arabic: 'text-xl sm:text-2xl leading-[2.1]',
    translit: 'text-xs leading-relaxed',
    translation: 'text-sm leading-relaxed',
  },
  md: {
    label: 'Medium',
    arabic: 'text-2xl sm:text-3xl leading-[2.2]',
    translit: 'text-sm leading-relaxed',
    translation: 'text-base leading-relaxed',
  },
  lg: {
    label: 'Large',
    arabic: 'text-3xl sm:text-4xl leading-[2.3]',
    translit: 'text-base leading-relaxed',
    translation: 'text-lg leading-relaxed',
  },
  xl: {
    label: 'Extra Large',
    arabic: 'text-4xl sm:text-5xl leading-[2.4]',
    translit: 'text-lg leading-relaxed',
    translation: 'text-xl leading-relaxed',
  },
};

const FONT_SIZE_ORDER: LibraryFontSize[] = ['sm', 'md', 'lg', 'xl'];
const HADITH_PAGE_SIZE = 25;

const QARI_TTS_CACHE = new Map<
  string,
  { audioBase64: string; mimeType: string }
>();

interface DisplayedQuranVerse extends QuranVerse {
  surahNumber: number;
  surahNameEnglish: string;
  surahNameArabic: string;
}

export const IslamicLibraryView: React.FC<IslamicLibraryViewProps> = ({
  defaultLanguage = 'en',
  dailyTargetCompleted = false,
  onCompleteDailyTarget,
}) => {
  const [activeTab, setActiveTab] = useState<LibraryTab>('quran');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Preferences, Bookmarks, Last Read & Tasbih persisted in IndexedDB
  const [prefs, setPrefs] = useState<LibraryPreferences>({
    ...DEFAULT_LIBRARY_PREFS,
    language: defaultLanguage,
  });
  const [bookmarks, setBookmarks] = useState<LibraryBookmarksState>({
    bookmarkedAyahs: ['1:1', '2:255', '94:5'],
    favoriteDuas: ['dua-increase-knowledge', 'dua-focus-clarity'],
  });
  const [lastRead, setLastRead] = useState<LastReadState | null>(null);
  const [tasbihCounts, setTasbihCounts] = useState<Record<string, number>>({});

  // Quran Browse & Reader State
  const [browseMode, setBrowseMode] = useState<QuranBrowseMode>('surah');
  const [surahSearch, setSurahSearch] = useState('');
  const [selectedSurahNum, setSelectedSurahNum] = useState<number>(1);
  const [selectedJuzNum, setSelectedJuzNum] = useState<number>(1);
  const [offlineSurahNums, setOfflineSurahNums] = useState<number[]>([
    1, 94, 103, 112, 113, 114,
  ]);
  const [surahData, setSurahData] = useState<CachedSurahData | null>(null);
  const [juzVerses, setJuzVerses] = useState<DisplayedQuranVerse[]>([]);
  const [juzMissingSurahs, setJuzMissingSurahs] = useState<number[]>([]);
  const [loadingQuran, setLoadingQuran] = useState(false);
  const [downloadingSurah, setDownloadingSurah] = useState(false);
  const [surahStatusMsg, setSurahStatusMsg] = useState('');
  const [jumpInput, setJumpInput] = useState('');
  const [showBookmarkedOnly, setShowBookmarkedOnly] = useState(false);
  const [copiedVerseKey, setCopiedVerseKey] = useState<string | null>(null);

  // Multi-Qari Audio Player State
  const [playingVerseKey, setPlayingVerseKey] = useState<string | null>(null);
  const [audioPaused, setAudioPaused] = useState(false);
  const [continuousPlay, setContinuousPlay] = useState(true);
  const [audioFromCache, setAudioFromCache] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [cachedAudioSurahs, setCachedAudioSurahs] = useState<number[]>([]);
  const [cachingAudioPct, setCachingAudioPct] = useState<string | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  // Hadith State (8 Books + Kitab Sections + Pagination)
  const [hadithCollection, setHadithCollection] =
    useState<HadithCollectionId>('bukhari');
  const [fullHadithIds, setFullHadithIds] = useState<HadithCollectionId[]>([]);
  const [hadithData, setHadithData] = useState<CachedHadithCollection | null>(
    null
  );
  const [selectedSection, setSelectedSection] = useState<string>('All');
  const [hadithCategory, setHadithCategory] = useState<'All' | HadithCategory>(
    'All'
  );
  const [hadithSearch, setHadithSearch] = useState('');
  const [hadithPage, setHadithPage] = useState(1);
  const [loadingHadith, setLoadingHadith] = useState(false);
  const [downloadingHadith, setDownloadingHadith] = useState(false);
  const [hadithStatusMsg, setHadithStatusMsg] = useState('');

  // Duas & Adhkar State (Seeded + Hisn al-Muslim Pack)
  const [extendedDuas, setExtendedDuas] = useState<DuaEntry[]>([]);
  const [duaCategory, setDuaCategory] = useState<
    'All' | 'Favorites' | DuaCategory
  >('Student, Knowledge & Exam Duas');
  const [duaSearch, setDuaSearch] = useState('');
  const [syncingDuas, setSyncingDuas] = useState(false);
  const [duaStatusMsg, setDuaStatusMsg] = useState('');

  // Modals & Drawers
  const [showDownloadsModal, setShowDownloadsModal] = useState(false);
  const [contextDrawerVerse, setContextDrawerVerse] =
    useState<VerseContextTarget | null>(null);

  // Mufti Voice TTS playback state (Hadith & Duas)
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [ttsLoadingId, setTtsLoadingId] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string>('');
  const ttsHandleRef = useRef<ActiveAudioHandle | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const ttsTokenRef = useRef(0);

  // Refresh trigger when Offline Downloads Manager updates data
  const [refreshTick, setRefreshTick] = useState(0);

  const verseRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const audioPlaySeqRef = useRef(0);
  const pendingScrollVerseKeyRef = useRef<string | null>(null);
  const tasbihCountsRef = useRef(tasbihCounts);
  tasbihCountsRef.current = tasbihCounts;

  // Online / Offline listener
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Initialize IndexedDB seeds, preferences, bookmarks, lastRead & Tasbih
  useEffect(() => {
    let active = true;
    const init = async () => {
      await initializeOfflineLibrarySeeds();
      const [
        savedPrefs,
        savedBookmarks,
        cachedNums,
        fullHadiths,
        savedLastRead,
        savedTasbih,
        savedExtendedDuas,
      ] = await Promise.all([
        getLibraryPreferences(),
        getLibraryBookmarks(),
        getOfflineSurahNumbers(),
        getOfflineHadithCollectionIds(),
        getLastRead(),
        getTasbihCounts(),
        getExtendedDuas(),
      ]);
      if (!active) return;
      setPrefs(savedPrefs);
      setBookmarks(savedBookmarks);
      setOfflineSurahNums(cachedNums);
      setFullHadithIds(fullHadiths);
      setLastRead(savedLastRead);
      setTasbihCounts(savedTasbih);
      setExtendedDuas(savedExtendedDuas);

      // Silently upgrade previously cached Hisn al-Muslim pack so all 260+ duas include Qari MP3 URLs
      if (
        savedExtendedDuas.length > 0 &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        const needsUpgrade = await extendedDuasNeedAudioUpgrade();
        if (needsUpgrade && active) {
          const upgraded = await downloadExtendedDuasForOffline();
          if (active && upgraded.syncedOnline && upgraded.entries.length > 0) {
            setExtendedDuas(upgraded.entries);
          }
        }
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [refreshTick]);

  // Refresh cached audio Surah list for selected Qari
  useEffect(() => {
    let active = true;
    void getCachedAudioSurahs(prefs.selectedQari).then((nums) => {
      if (active) setCachedAudioSurahs(nums);
    });
    return () => {
      active = false;
    };
  }, [prefs.selectedQari, refreshTick]);

  // Load selected Surah or Juz verses
  useEffect(() => {
    let active = true;
    setLoadingQuran(true);
    setSurahStatusMsg('');
    if (browseMode === 'surah') {
      void getCachedSurah(selectedSurahNum).then((cached) => {
        if (!active) return;
        setSurahData(cached);
        setLoadingQuran(false);
      });
    } else {
      void getJuzVerses(selectedJuzNum, false).then((res) => {
        if (!active) return;
        setJuzVerses(res.verses);
        setJuzMissingSurahs(res.missingSurahs);
        setLoadingQuran(false);
      });
    }
    return () => {
      active = false;
    };
  }, [browseMode, selectedSurahNum, selectedJuzNum, refreshTick]);

  // Load selected Hadith collection
  useEffect(() => {
    let active = true;
    setLoadingHadith(true);
    setHadithStatusMsg('');
    setSelectedSection('All');
    setHadithPage(1);
    void getCachedHadithCollection(hadithCollection)
      .then((cached) => {
        if (!active) return;
        setHadithData(cached);
        setLoadingHadith(false);
      })
      .catch(() => {
        if (!active) return;
        setHadithData(null);
        setLoadingHadith(false);
      });
    return () => {
      active = false;
    };
  }, [hadithCollection, refreshTick]);

  const stopTts = useCallback(() => {
    ttsTokenRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (ttsHandleRef.current) {
      ttsHandleRef.current.stop();
      ttsHandleRef.current = null;
    }
    stopAllBrowserSpeech();
    setSpeakingId(null);
    setTtsLoadingId(null);
  }, []);

  const stopAudioRecitation = useCallback(() => {
    audioPlaySeqRef.current += 1;
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.onended = null;
      audioElRef.current.onerror = null;
      audioElRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setPlayingVerseKey(null);
    setAudioPaused(false);
    setAudioFromCache(false);
  }, []);

  useEffect(() => {
    return () => {
      stopTts();
      stopAudioRecitation();
    };
  }, [stopTts, stopAudioRecitation]);

  useEffect(() => {
    stopTts();
    setTtsNotice('');
  }, [activeTab, hadithCollection, stopTts]);

  const handleUpdatePrefs = useCallback((patch: Partial<LibraryPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      void saveLibraryPreferences(next);
      return next;
    });
  }, []);

  const handleRecordLastRead = (surahNum: number, ayahNum: number) => {
    const meta = QURAN_SURAH_INDEX[surahNum - 1];
    const next: LastReadState = {
      surahNumber: surahNum,
      ayahNumber: ayahNum,
      juzNumber: meta?.startJuz,
      updatedAt: new Date().toISOString(),
    };
    setLastRead(next);
    void saveLastRead(next);
  };

  const handleToggleAyahBookmark = (surahNum: number, ayahNum: number) => {
    const key = `${surahNum}:${ayahNum}`;
    const exists = bookmarks.bookmarkedAyahs.includes(key);
    const next: LibraryBookmarksState = {
      ...bookmarks,
      bookmarkedAyahs: exists
        ? bookmarks.bookmarkedAyahs.filter((b) => b !== key)
        : [...bookmarks.bookmarkedAyahs, key],
    };
    setBookmarks(next);
    void saveLibraryBookmarks(next);
    handleRecordLastRead(surahNum, ayahNum);
  };

  const handleToggleDuaFavorite = (duaId: string) => {
    const exists = bookmarks.favoriteDuas.includes(duaId);
    const next: LibraryBookmarksState = {
      ...bookmarks,
      favoriteDuas: exists
        ? bookmarks.favoriteDuas.filter((d) => d !== duaId)
        : [...bookmarks.favoriteDuas, duaId],
    };
    setBookmarks(next);
    void saveLibraryBookmarks(next);
  };

  const handleTapTasbih = (duaId: string, reset = false) => {
    const current = tasbihCountsRef.current[duaId] || 0;
    const nextVal = reset ? 0 : current + 1;
    const next = {
      ...tasbihCountsRef.current,
      [duaId]: nextVal,
    };
    tasbihCountsRef.current = next;
    setTasbihCounts(next);
    void saveTasbihCounts(next);

    if (!reset && onCompleteDailyTarget && !dailyTargetCompleted) {
      const targetDua = allDuas.find((d) => d.id === duaId);
      const goal = targetDua?.repeatTarget || 33;
      if (nextVal >= goal) {
        void onCompleteDailyTarget(
          `Completed ${targetDua?.title || 'Daily Adhkar'} (${nextVal}/${goal})`
        );
      }
    }
  };

  const handleCopyVerse = async (
    verseKey: string,
    surahName: string,
    arabicText: string,
    translationText: string
  ) => {
    const formatted = `${arabicText ? `${arabicText}\n` : ''}${translationText}\n— Quran (${surahName} ${verseKey})`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedVerseKey(verseKey);
      setTimeout(() => setCopiedVerseKey(null), 1800);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const speakWithBrowserFallback = useCallback(
    (
      id: string,
      spoken: string,
      locale: string,
      voiceId: MuftiVoiceId,
      arabicText?: string,
      noticeMsg?: string
    ) => {
      if (noticeMsg) setTtsNotice(noticeMsg);
      setTtsLoadingId(null);
      const segments: Array<{ text: string; locale: string }> = [];
      if (arabicText && arabicText.trim()) {
        segments.push({ text: arabicText.trim(), locale: 'ar-SA' });
      }
      if (spoken && spoken.trim() && spoken.trim() !== arabicText?.trim()) {
        segments.push({ text: spoken.trim(), locale });
      }
      if (segments.length === 0) return;

      void speakSegmentedBrowserVoice({
        segments,
        voiceId,
        isMufti: true,
        onStart: () => setSpeakingId(id),
        onEnd: () => {
          setSpeakingId(null);
          setTtsLoadingId(null);
        },
        onError: () => {
          setSpeakingId(null);
          setTtsLoadingId(null);
        },
      });
    },
    []
  );

  const handleListenTts = async (
    id: string,
    text: string,
    locale: string,
    options?: {
      kind?: 'hadith' | 'dua';
      arabicText?: string;
      languageCode?: LibraryLanguage | 'ar';
      fallbackText?: string;
      qariIdOverride?: string;
      existingUnlockedAudio?: HTMLAudioElement | null;
      skipToggle?: boolean;
    }
  ) => {
    if (!options?.skipToggle && (speakingId === id || ttsLoadingId === id)) {
      stopTts();
      return;
    }

    // Unlock HTMLAudioElement synchronously inside gesture before awaiting fetch
    const unlockedAudio = options?.existingUnlockedAudio ?? preparePlayableAudio();

    stopAudioRecitation();
    stopTts();
    setTtsNotice('');

    const spoken = (text || '').trim();
    const arabicSnippet = (options?.arabicText || '').trim();
    const fallbackSpoken = (options?.fallbackText || spoken || '').trim();
    if (!spoken && !arabicSnippet && !fallbackSpoken) return;

    const qariId = options?.qariIdOverride || prefs.selectedQari || QARI_RECITERS[0].id;
    const voiceId: MuftiVoiceId = qariIdToVoiceId(qariId);
    const isArabicOnly = Boolean(arabicSnippet && !spoken);
    const langCode: LibraryLanguage | 'ar' =
      options?.languageCode || (isArabicOnly ? 'ar' : prefs.language);
    const kind = options?.kind || 'hadith';
    const cacheKey = `${kind}:${id}:${langCode}:${qariId}:${isArabicOnly ? 'ar' : 'tr'}`;
    const token = ttsTokenRef.current + 1;
    ttsTokenRef.current = token;

    const triggerDeviceFallback = (noticeMsg: string) => {
      speakWithBrowserFallback(
        id,
        fallbackSpoken,
        isArabicOnly ? 'en-US' : locale,
        voiceId,
        arabicSnippet,
        noticeMsg
      );
    };

    const playCachedOrFetched = async (
      audioBase64: string,
      mimeType: string
    ) => {
      if (ttsTokenRef.current !== token) return;
      const handle = await playAudioPayload({
        unlockedAudio,
        audioBase64,
        mimeType,
        onPlay: () => {
          if (ttsTokenRef.current !== token) return;
          setTtsLoadingId(null);
          setSpeakingId(id);
        },
        onEnded: () => {
          if (ttsTokenRef.current !== token) return;
          ttsHandleRef.current = null;
          setSpeakingId(null);
        },
        onError: () => {
          if (ttsTokenRef.current !== token) return;
          ttsHandleRef.current = null;
          triggerDeviceFallback('Studio Qari voice busy — using calm device voice.');
        },
      });
      if (ttsTokenRef.current === token) {
        ttsHandleRef.current = handle;
      } else {
        handle.stop();
      }
    };

    const cachedPayload = QARI_TTS_CACHE.get(cacheKey);
    if (cachedPayload) {
      await playCachedOrFetched(
        cachedPayload.audioBase64,
        cachedPayload.mimeType
      );
      return;
    }

    if (!isOnline) {
      triggerDeviceFallback('Offline — speaking with calm device voice.');
      return;
    }

    const controller = new AbortController();
    ttsAbortRef.current = controller;
    setTtsLoadingId(id);

    try {
      const res = await fetch('/api/library/mufti-tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          text: spoken,
          arabicText: arabicSnippet,
          kind,
          language: langCode,
          qariId,
          voiceName: voiceId,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        audioBase64?: string | null;
        mimeType?: string | null;
        ttsError?: string | null;
        error?: string | null;
      };
      if (ttsTokenRef.current !== token) return;
      if (!res.ok) {
        throw new Error(payload.error || 'Studio Qari voice unavailable');
      }
      if (!payload.audioBase64) {
        triggerDeviceFallback(
          payload.ttsError || 'Studio Qari voice busy — using calm device voice.'
        );
        return;
      }

      const mimeType = payload.mimeType || 'audio/wav';
      if (QARI_TTS_CACHE.size > 50) {
        const firstKey = QARI_TTS_CACHE.keys().next().value;
        if (firstKey) QARI_TTS_CACHE.delete(firstKey);
      }
      QARI_TTS_CACHE.set(cacheKey, {
        audioBase64: payload.audioBase64,
        mimeType,
      });
      await playCachedOrFetched(payload.audioBase64, mimeType);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (ttsTokenRef.current !== token) return;
      triggerDeviceFallback('Studio Qari voice busy — using calm device voice.');
    } finally {
      if (ttsAbortRef.current === controller) {
        ttsAbortRef.current = null;
      }
    }
  };

  const handlePlayRecordedUrls = (
    id: string,
    urls: string[],
    options: {
      unlockedAudio: HTMLAudioElement | null;
      notice?: string;
      onFallback?: (unlockedAudio: HTMLAudioElement | null) => void;
    }
  ) => {
    stopAudioRecitation();
    stopTts();
    setTtsNotice(options.notice || '');
    setTtsLoadingId(id);
    const token = ttsTokenRef.current + 1;
    ttsTokenRef.current = token;

    const handle = playSequentialAudioUrls(urls, {
      unlockedAudio: options.unlockedAudio,
      resolveUrl: getPlayableMediaUrl,
      onPlay: () => {
        if (ttsTokenRef.current !== token) return;
        setTtsLoadingId(null);
        setSpeakingId(id);
      },
      onEnded: () => {
        if (ttsTokenRef.current !== token) return;
        ttsHandleRef.current = null;
        setSpeakingId(null);
        setTtsLoadingId(null);
      },
      onError: () => {
        if (ttsTokenRef.current !== token) return;
        ttsHandleRef.current = null;
        setSpeakingId(null);
        setTtsLoadingId(null);
        if (options.onFallback) {
          options.onFallback(options.unlockedAudio);
        } else {
          setTtsNotice(
            'Unable to stream Qari recitation while offline. Play once online to cache it.'
          );
        }
      },
    });
    ttsHandleRef.current = handle;
  };

  const handlePreviewQari = (previewId: string, qariIdOverride?: string) => {
    if (speakingId === previewId || ttsLoadingId === previewId) {
      stopTts();
      return;
    }
    const unlockedAudio = preparePlayableAudio();
    const qariId = qariIdOverride || prefs.selectedQari || QARI_RECITERS[0].id;
    const qari = QARI_RECITERS.find((q) => q.id === qariId) || QARI_RECITERS[0];
    const bismillahUrl = resolveAyahAudioUrl(qari.id, 1);
    handlePlayRecordedUrls(previewId, [bismillahUrl], {
      unlockedAudio,
      notice: `Previewing ${qari.name} (exact Quran Qari voice).`,
      onFallback: () => {
        setTtsNotice('Connect briefly to preview the Quran Qari audio.');
      },
    });
  };

  const handleListenDua = (dua: DuaEntry) => {
    const id = `dua-${dua.id}`;
    if (speakingId === id || ttsLoadingId === id) {
      stopTts();
      return;
    }
    const unlockedAudio = preparePlayableAudio();
    const qariId = prefs.selectedQari || QARI_RECITERS[0].id;
    const qari = QARI_RECITERS.find((q) => q.id === qariId) || QARI_RECITERS[0];

    const fallbackToStudio = (reuseAudio: HTMLAudioElement | null) => {
      void handleListenTts(id, '', 'ar-SA', {
        kind: 'dua',
        arabicText: dua.arabic,
        languageCode: 'ar',
        fallbackText: dua.translations[prefs.language] || dua.translations.en,
        qariIdOverride: qariId,
        existingUnlockedAudio: reuseAudio,
        skipToggle: true,
      });
    };

    if (dua.quranAyahs && dua.quranAyahs.length > 0) {
      const urls = dua.quranAyahs.map(({ surah, ayah }) =>
        resolveAyahAudioUrl(qariId, getGlobalAyahNumber(surah, ayah))
      );
      const first = dua.quranAyahs[0];
      const last = dua.quranAyahs[dua.quranAyahs.length - 1];
      const refLabel =
        dua.quranAyahs.length > 1
          ? `${first.surah}:${first.ayah}–${last.ayah}`
          : `${first.surah}:${first.ayah}`;
      handlePlayRecordedUrls(id, urls, {
        unlockedAudio,
        notice: `Reciting Quran ${refLabel} · ${qari.name}`,
        onFallback: fallbackToStudio,
      });
      return;
    }

    if (dua.audioUrls && dua.audioUrls.length > 0) {
      handlePlayRecordedUrls(id, dua.audioUrls, {
        unlockedAudio,
        notice: 'Playing authentic Arabic Qari recitation (Hisn al-Muslim).',
        onFallback: fallbackToStudio,
      });
      return;
    }

    fallbackToStudio(unlockedAudio);
  };

  const handleListenHadith = (
    hadith: HadithEntry,
    displayText: string,
    ttsLocale: string,
    usesEnglishFallback: boolean
  ) => {
    const id = `hadith-${hadith.id}`;
    if (speakingId === id || ttsLoadingId === id) {
      stopTts();
      return;
    }
    const unlockedAudio = preparePlayableAudio();
    const qariId = prefs.selectedQari || QARI_RECITERS[0].id;

    const fallbackToStudio = (reuseAudio: HTMLAudioElement | null) => {
      if (hadith.arabic) {
        void handleListenTts(id, '', 'ar-SA', {
          kind: 'hadith',
          arabicText: hadith.arabic,
          languageCode: 'ar',
          fallbackText: displayText,
          qariIdOverride: qariId,
          existingUnlockedAudio: reuseAudio,
          skipToggle: true,
        });
      } else {
        void handleListenTts(id, displayText, ttsLocale, {
          kind: 'hadith',
          languageCode: usesEnglishFallback ? 'en' : prefs.language,
          qariIdOverride: qariId,
          existingUnlockedAudio: reuseAudio,
          skipToggle: true,
        });
      }
    };

    if (hadith.audioUrl) {
      handlePlayRecordedUrls(id, [hadith.audioUrl], {
        unlockedAudio,
        notice: 'Playing authentic Arabic Hadith Qari recitation.',
        onFallback: fallbackToStudio,
      });
      return;
    }

    fallbackToStudio(unlockedAudio);
  };

  const displayedVerses: DisplayedQuranVerse[] = useMemo(() => {
    let list: DisplayedQuranVerse[] = [];
    if (browseMode === 'surah') {
      if (!surahData) return [];
      const meta =
        QURAN_SURAH_INDEX.find((s) => s.number === selectedSurahNum) ||
        QURAN_SURAH_INDEX[0];
      const safeVerses = Array.isArray(surahData?.verses) ? surahData.verses : [];
      list = safeVerses.map((v) => ({
        ...v,
        surahNumber: selectedSurahNum,
        surahNameEnglish: meta.nameEnglish,
        surahNameArabic: meta.nameArabic,
      }));
    } else {
      list = juzVerses;
    }

    if (!showBookmarkedOnly) return list;
    return list.filter((v) =>
      bookmarks.bookmarkedAyahs.includes(`${v.surahNumber}:${v.numberInSurah}`)
    );
  }, [
    browseMode,
    surahData,
    selectedSurahNum,
    juzVerses,
    showBookmarkedOnly,
    bookmarks.bookmarkedAyahs,
  ]);

  const displayedVersesRef = useRef(displayedVerses);
  displayedVersesRef.current = displayedVerses;
  const continuousPlayRef = useRef(continuousPlay);
  continuousPlayRef.current = continuousPlay;
  const selectedQariRef = useRef(prefs.selectedQari);
  selectedQariRef.current = prefs.selectedQari;

  useEffect(() => {
    const pendingKey = pendingScrollVerseKeyRef.current;
    if (!pendingKey || loadingQuran) return;
    const el = verseRefs.current[pendingKey];
    if (el) {
      pendingScrollVerseKeyRef.current = null;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loadingQuran, displayedVerses]);

  const playVerseAudio = useCallback(
    async (surahNum: number, ayahNum: number, globalNumOverride?: number) => {
      stopTts();
      setAudioError('');
      const verseKey = `${surahNum}:${ayahNum}`;

      // Toggle pause/resume if clicking the already active verse
      if (playingVerseKey === verseKey && audioElRef.current) {
        if (audioPaused) {
          await audioElRef.current.play().catch(() => {});
          setAudioPaused(false);
        } else {
          audioElRef.current.pause();
          setAudioPaused(true);
        }
        return;
      }

      stopAudioRecitation();
      const seq = ++audioPlaySeqRef.current;
      const globalAyah =
        globalNumOverride || getGlobalAyahNumber(surahNum, ayahNum);
      try {
        const { src, isObjectUrl, cachedOffline } = await getPlayableAudioSrc(
          selectedQariRef.current,
          globalAyah
        );
        if (seq !== audioPlaySeqRef.current) {
          if (isObjectUrl) URL.revokeObjectURL(src);
          return;
        }
        if (isObjectUrl) objectUrlRef.current = src;
        const audio = new Audio(src);
        audioElRef.current = audio;
        setPlayingVerseKey(verseKey);
        setAudioPaused(false);
        setAudioFromCache(cachedOffline);
        handleRecordLastRead(surahNum, ayahNum);

        // Smooth scroll active verse into view when visible
        verseRefs.current[verseKey]?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
        });

        audio.onended = () => {
          if (seq !== audioPlaySeqRef.current) return;
          if (objectUrlRef.current) {
            URL.revokeObjectURL(objectUrlRef.current);
            objectUrlRef.current = null;
          }
          if (continuousPlayRef.current) {
            const list = displayedVersesRef.current;
            const idx = list.findIndex(
              (v) => `${v.surahNumber}:${v.numberInSurah}` === verseKey
            );
            if (idx >= 0 && idx + 1 < list.length) {
              const nextV = list[idx + 1];
              void playVerseAudio(
                nextV.surahNumber,
                nextV.numberInSurah,
                nextV.globalNumber
              );
              return;
            }
          }
          setPlayingVerseKey(null);
          setAudioPaused(false);
        };

        audio.onerror = () => {
          if (seq !== audioPlaySeqRef.current) return;
          setAudioError(
            'Unable to play audio stream (you appear offline without cached audio for this Surah).'
          );
          stopAudioRecitation();
        };

        await audio.play();
      } catch {
        if (seq !== audioPlaySeqRef.current) return;
        setAudioError(
          'Audio playback was blocked or unavailable offline. Tap "Cache Surah Audio" while online.'
        );
        stopAudioRecitation();
      }
    },
    [
      playingVerseKey,
      audioPaused,
      stopAudioRecitation,
      stopTts,
    ]
  );

  const handleStepAudioVerse = (delta: -1 | 1) => {
    if (displayedVerses.length === 0) return;
    if (!playingVerseKey) {
      const first = displayedVerses[0];
      void playVerseAudio(
        first.surahNumber,
        first.numberInSurah,
        first.globalNumber
      );
      return;
    }
    const idx = displayedVerses.findIndex(
      (v) => `${v.surahNumber}:${v.numberInSurah}` === playingVerseKey
    );
    const targetIdx = idx + delta;
    if (targetIdx >= 0 && targetIdx < displayedVerses.length) {
      const target = displayedVerses[targetIdx];
      void playVerseAudio(
        target.surahNumber,
        target.numberInSurah,
        target.globalNumber
      );
    }
  };

  const handleCacheActiveSurahAudio = async () => {
    setCachingAudioPct('0%');
    setAudioError('');
    try {
      const res = await downloadSurahAudioForOffline(
        selectedSurahNum,
        prefs.selectedQari,
        (done, total) => {
          setCachingAudioPct(`${Math.round((done / Math.max(1, total)) * 100)}%`);
        }
      );
      setSurahStatusMsg(res.message);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setAudioError(
        err instanceof Error ? err.message : 'Failed to cache Surah audio.'
      );
    } finally {
      setCachingAudioPct(null);
    }
  };

  const handleDownloadSurah = async () => {
    setDownloadingSurah(true);
    setSurahStatusMsg('');
    try {
      if (browseMode === 'surah') {
        const result = await downloadSurahForOffline(selectedSurahNum);
        setSurahData(result.data);
        setSurahStatusMsg(result.message);
      } else {
        const res = await getJuzVerses(selectedJuzNum, true);
        setJuzVerses(res.verses);
        setJuzMissingSurahs(res.missingSurahs);
        setSurahStatusMsg(`Juz ${selectedJuzNum} synced for offline reading.`);
      }
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setSurahStatusMsg(
        err instanceof Error
          ? err.message
          : 'Could not download right now.'
      );
    } finally {
      setDownloadingSurah(false);
    }
  };

  const handleDownloadHadith = async () => {
    setDownloadingHadith(true);
    setHadithStatusMsg('');
    try {
      const result = await downloadHadithCollectionForOffline(hadithCollection);
      setHadithData(result.data);
      setHadithStatusMsg(result.message);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setHadithStatusMsg(
        err instanceof Error
          ? err.message
          : 'Could not download collection right now.'
      );
    } finally {
      setDownloadingHadith(false);
    }
  };

  const handleSyncExtendedDuas = async () => {
    setSyncingDuas(true);
    setDuaStatusMsg('');
    try {
      const res = await downloadExtendedDuasForOffline();
      setExtendedDuas(res.entries);
      setDuaStatusMsg(res.message);
      setRefreshTick((t) => t + 1);
    } finally {
      setSyncingDuas(false);
    }
  };

  // Supports "2:255" OR "15"
  const handleJumpToSurahAyah = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = jumpInput.trim();
    if (!raw) return;
    setShowBookmarkedOnly(false);

    let targetSurah = selectedSurahNum;
    let targetAyah = 1;

    if (raw.includes(':')) {
      const [sStr, aStr] = raw.split(':');
      const sParsed = parseInt(sStr, 10);
      const aParsed = parseInt(aStr, 10);
      if (Number.isNaN(sParsed) || sParsed < 1 || sParsed > 114) return;
      targetSurah = sParsed;
      targetAyah = Number.isNaN(aParsed) || aParsed < 1 ? 1 : aParsed;
    } else {
      const aParsed = parseInt(raw, 10);
      if (Number.isNaN(aParsed) || aParsed < 1) return;
      targetAyah = aParsed;
    }

    const targetKey = `${targetSurah}:${targetAyah}`;
    if (browseMode !== 'surah' || targetSurah !== selectedSurahNum) {
      pendingScrollVerseKeyRef.current = targetKey;
      setBrowseMode('surah');
      setSelectedSurahNum(targetSurah);
    } else {
      const el = verseRefs.current[targetKey];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (surahData?.isPartialSeed) {
        setSurahStatusMsg(
          `Ayah ${targetSurah}:${targetAyah} isn’t in starter highlights. Tap "Download for Offline" to fetch all verses.`
        );
      }
    }
    handleRecordLastRead(targetSurah, targetAyah);
  };

  const filteredSurahs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return QURAN_SURAH_INDEX;
    return QURAN_SURAH_INDEX.filter(
      (s) =>
        String(s.number) === q ||
        s.nameEnglish.toLowerCase().includes(q) ||
        s.meaningEnglish.toLowerCase().includes(q) ||
        s.nameArabic.includes(q)
    );
  }, [surahSearch]);

  const filteredJuzs = useMemo(() => {
    const q = surahSearch.trim().toLowerCase();
    if (!q) return QURAN_JUZ_INDEX;
    return QURAN_JUZ_INDEX.filter(
      (j) =>
        String(j.number) === q ||
        j.nameEnglish.toLowerCase().includes(q) ||
        j.nameArabic.includes(q)
    );
  }, [surahSearch]);

  const currentSurahMeta: SurahMeta =
    QURAN_SURAH_INDEX.find((s) => s.number === selectedSurahNum) ||
    QURAN_SURAH_INDEX[0];

  const currentJuzMeta =
    QURAN_JUZ_INDEX.find((j) => j.number === selectedJuzNum) ||
    QURAN_JUZ_INDEX[0];

  const hadithEntries = useMemo(
    () => (Array.isArray(hadithData?.entries) ? hadithData.entries : []),
    [hadithData]
  );

  const hadithSections = useMemo(
    () => (Array.isArray(hadithData?.sections) ? hadithData.sections : []),
    [hadithData]
  );

  // Hadith Filtering & Pagination
  const filteredHadiths = useMemo(() => {
    const rawQ = hadithSearch.trim().toLowerCase();
    // Allow shorthand queries like "Bukhari 1" or "Muslim 45"
    const normalizedQ = rawQ.replace(
      /^(bukhari|muslim|tirmidhi|nawawi|nasai|abi dawud|abudawud|ibn majah|ibnmajah|riyad)\s+/i,
      ''
    );

    return hadithEntries.filter((h) => {
      if (!h) return false;
      if (selectedSection !== 'All' && h.sectionNumber !== selectedSection) {
        return false;
      }
      if (hadithCategory !== 'All' && h.category !== hadithCategory) {
        return false;
      }
      if (!normalizedQ) return true;
      const transText = (
        h.translations?.[prefs.language] ||
        h.translations?.en ||
        ''
      ).toLowerCase();
      return (
        transText.includes(normalizedQ) ||
        (h.narrator || '').toLowerCase().includes(normalizedQ) ||
        (h.bookName || '').toLowerCase().includes(normalizedQ) ||
        h.hadithNumber === normalizedQ ||
        (h.hadithNumber || '').includes(normalizedQ) ||
        (h.category || '').toLowerCase().includes(normalizedQ)
      );
    });
  }, [
    hadithEntries,
    selectedSection,
    hadithCategory,
    hadithSearch,
    prefs.language,
  ]);

  const totalHadithPages = Math.max(
    1,
    Math.ceil(filteredHadiths.length / HADITH_PAGE_SIZE)
  );
  const pagedHadiths = useMemo(() => {
    const safePage = Math.min(hadithPage, totalHadithPages);
    const start = (safePage - 1) * HADITH_PAGE_SIZE;
    return filteredHadiths.slice(start, start + HADITH_PAGE_SIZE);
  }, [filteredHadiths, hadithPage, totalHadithPages]);

  const allDuas = useMemo(
    () => [...SEEDED_DUAS, ...extendedDuas],
    [extendedDuas]
  );

  const filteredDuas = useMemo(() => {
    const q = duaSearch.trim().toLowerCase();
    return allDuas.filter((d) => {
      if (duaCategory === 'Favorites') {
        if (!bookmarks.favoriteDuas.includes(d.id)) return false;
      } else if (duaCategory !== 'All' && d.category !== duaCategory) {
        return false;
      }
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.transliteration.toLowerCase().includes(q) ||
        (d.translations[prefs.language] || d.translations.en)
          .toLowerCase()
          .includes(q)
      );
    });
  }, [allDuas, duaCategory, duaSearch, bookmarks.favoriteDuas, prefs.language]);

  const langMeta = LIBRARY_LANGUAGE_INFO[prefs.language];
  const fontClasses = FONT_SIZE_CLASSES[prefs.fontSize];
  const fontIndex = Math.max(0, FONT_SIZE_ORDER.indexOf(prefs.fontSize));
  const activeQari =
    QARI_RECITERS.find((q) => q.id === prefs.selectedQari) || QARI_RECITERS[0];
  const activeSurahAudioCached = cachedAudioSurahs.includes(selectedSurahNum);

  return (
    /* MAKTABAT AL-HIKMAH TRANSITION CONTAINER: Warm Parchment Sandstone (#F6F1E7) framed by 1px antique gold (#B48A3E) border & delicate corner arabesque SVG accents */
    <div className="relative rounded-[28px] bg-[#F6F1E7] dark:bg-[#053834] border border-[#B48A3E] dark:border-[#F59E0B]/40 p-4 sm:p-6 lg:p-7 shadow-sm transition-colors duration-300 space-y-6 overflow-hidden">
      <ArabesqueCornerAccents />

      {/* ==================== MAKTABAT AL-HIKMAH ARCHITECTURAL HEADER BANNER ==================== */}
      <section className="relative z-10 rounded-3xl overflow-hidden border border-[#B48A3E]/55 dark:border-[#F59E0B]/35 bg-[#065F46] dark:bg-[#042F2E] text-white shadow-sm">
        {/* Subtle dual-mode generated artwork + 6% architectural arch & arabesque SVG watermark */}
        <img
          src={maktabatHeaderLight}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-20 dark:hidden pointer-events-none"
        />
        <img
          src={maktabatHeaderNight}
          alt=""
          aria-hidden="true"
          className="hidden dark:block absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#065F46]/95 via-[#065F46]/88 to-emerald-950/90 dark:from-[#042F2E]/95 dark:via-[#042F2E]/90 dark:to-[#064E3B]/88 islamic-lattice-header pointer-events-none" />
        <MaktabatArchWatermark className="hidden sm:block absolute right-6 top-1/2 -translate-y-1/2 w-64 h-36" />

        <div className="relative z-10 p-6 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-semibold text-amber-300">
                  Maktabat al-Hikmah · Qalbi OS Sacred Knowledge
                </span>
                <span
                  dir="rtl"
                  className="font-arabic text-base text-amber-200/95"
                >
                  مكتبة الحكمة
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-0.5">
                Complete Quran, Hadith &amp; Duas Library
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1.5 font-medium text-amber-200">
                  {isOnline ? (
                    <Wifi className="w-3.5 h-3.5" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  {isOnline ? 'Online · Full Sync Ready' : 'Offline Mode Active'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {offlineSurahNums.length}/114 Full Surahs ·{' '}
                  {fullHadithIds.length}/8 Full Hadith Books ·{' '}
                  {allDuas.length} Duas cached
                </span>
              </p>
              {onCompleteDailyTarget && (
                <div className="pt-2">
                  {dailyTargetCompleted ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                      <CheckCircle2 className="w-4 h-4" />
                      Today’s Surah / Adhkar Target Completed (+30m Reward Earned!)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        void onCompleteDailyTarget(
                          `Daily Surah ${currentSurahMeta.nameEnglish} & Adhkar Target in Maktabat al-Hikmah`
                        )
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-amber-300/40 text-amber-200 text-xs font-semibold min-h-[38px] cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-amber-300" />
                      Complete Daily Surah / Adhkar Target (+30m Wallet)
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Primary Actions: Offline Downloads Manager + 3 Library Tabs */}
            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
              <button
                type="button"
                onClick={() => setShowDownloadsModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold transition-colors min-h-[42px] whitespace-nowrap shadow-xs cursor-pointer"
              >
                <HardDriveDownload className="w-4 h-4" />
                Offline Downloads
              </button>

              <div
                className="inline-flex items-center gap-1 p-1 bg-black/25 border border-white/15 rounded-2xl"
                role="tablist"
                aria-label="Maktabat al-Hikmah sections"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'quran'}
                  onClick={() => setActiveTab('quran')}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[38px] whitespace-nowrap cursor-pointer ${
                    activeTab === 'quran'
                      ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  Quran
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'hadith'}
                  onClick={() => setActiveTab('hadith')}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[38px] whitespace-nowrap cursor-pointer ${
                    activeTab === 'hadith'
                      ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  <ScrollText className="w-4 h-4" />
                  Hadith
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'duas'}
                  onClick={() => setActiveTab('duas')}
                  className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[38px] whitespace-nowrap cursor-pointer ${
                    activeTab === 'duas'
                      ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-emerald-100 hover:text-white'
                  }`}
                >
                  <Library className="w-4 h-4" />
                  Duas
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== PERSISTENT LANGUAGE, SCRIPT & ACCESSIBILITY BAR ==================== */}
      <section className="relative z-10 rounded-2xl bg-[#FCFBF7] dark:bg-[#064E3B] border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 px-4 sm:px-5 py-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        {/* Language Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#1C1917] dark:text-emerald-100">
            Language:
          </span>
          <div className="inline-flex items-center gap-1 p-1 bg-[#F6F1E7] dark:bg-[#042F2E] rounded-xl border border-[#B48A3E]/25 dark:border-[#F59E0B]/20">
            {(['en', 'ur', 'hi', 'te'] as LibraryLanguage[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => handleUpdatePrefs({ language: code })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[34px] whitespace-nowrap cursor-pointer ${
                  prefs.language === code
                    ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                    : 'text-[#1C1917]/80 dark:text-emerald-100 hover:bg-white/70 dark:hover:bg-[#064E3B]'
                }`}
              >
                {LIBRARY_LANGUAGE_INFO[code].nativeLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Script Toggles & 4-Step Font Adjuster */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => handleUpdatePrefs({ showArabic: !prefs.showArabic })}
            className={`px-3 py-1.5 rounded-xl border font-semibold transition-colors min-h-[36px] whitespace-nowrap cursor-pointer ${
              prefs.showArabic
                ? 'bg-emerald-50 dark:bg-[#042F2E] border-[#065F46]/30 dark:border-[#F59E0B]/40 text-[#065F46] dark:text-[#F59E0B]'
                : 'bg-[#FCFBF7] dark:bg-[#064E3B] border-stone-200 dark:border-white/15 text-slate-500 dark:text-slate-300'
            }`}
          >
            Arabic: {prefs.showArabic ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() =>
              handleUpdatePrefs({
                showTransliteration: !prefs.showTransliteration,
              })
            }
            className={`px-3 py-1.5 rounded-xl border font-semibold transition-colors min-h-[36px] whitespace-nowrap cursor-pointer ${
              prefs.showTransliteration
                ? 'bg-emerald-50 dark:bg-[#042F2E] border-[#065F46]/30 dark:border-[#F59E0B]/40 text-[#065F46] dark:text-[#F59E0B]'
                : 'bg-[#FCFBF7] dark:bg-[#064E3B] border-stone-200 dark:border-white/15 text-slate-500 dark:text-slate-300'
            }`}
          >
            Transliteration: {prefs.showTransliteration ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() =>
              handleUpdatePrefs({ showTranslation: !prefs.showTranslation })
            }
            className={`px-3 py-1.5 rounded-xl border font-semibold transition-colors min-h-[36px] whitespace-nowrap cursor-pointer ${
              prefs.showTranslation
                ? 'bg-emerald-50 dark:bg-[#042F2E] border-[#065F46]/30 dark:border-[#F59E0B]/40 text-[#065F46] dark:text-[#F59E0B]'
                : 'bg-[#FCFBF7] dark:bg-[#064E3B] border-stone-200 dark:border-white/15 text-slate-500 dark:text-slate-300'
            }`}
          >
            Translation: {prefs.showTranslation ? 'On' : 'Off'}
          </button>

          <div className="flex items-center gap-2 bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 rounded-xl px-3 py-1.5 min-h-[36px]">
            <span className="text-[#1C1917] dark:text-emerald-100 font-semibold">
              Size:
            </span>
            <input
              type="range"
              min={0}
              max={3}
              step={1}
              aria-label="Reading text size"
              value={fontIndex}
              onChange={(e) => {
                const idx = Number(e.target.value);
                handleUpdatePrefs({
                  fontSize: FONT_SIZE_ORDER[idx] || 'md',
                });
              }}
              className="w-20 accent-[#065F46] dark:accent-[#F59E0B]"
            />
            <span className="font-mono text-[11px] text-[#1C1917] dark:text-amber-300 w-20 text-right">
              {fontClasses.label}
            </span>
          </div>
        </div>
      </section>

      {/* ==================== QURAN TAB (ALL 114 SURAHS & 30 JUZ) ==================== */}
      {activeTab === 'quran' && (
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 4 Cols: Surah (1–114) / Juz (1–30) Browser */}
          <aside className="lg:col-span-4 bg-[#FCFBF7] dark:bg-[#064E3B] rounded-3xl border border-[#B48A3E]/40 dark:border-[#F59E0B]/25 p-5 shadow-xs space-y-4">
            <div className="space-y-3">
              {/* Surah vs Juz Mode Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F6F1E7] dark:bg-[#042F2E] rounded-xl border border-[#B48A3E]/25 dark:border-[#F59E0B]/20">
                <button
                  type="button"
                  onClick={() => setBrowseMode('surah')}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                    browseMode === 'surah'
                      ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-[#1C1917]/80 dark:text-emerald-100'
                  }`}
                >
                  Surahs (1–114)
                </button>
                <button
                  type="button"
                  onClick={() => setBrowseMode('juz')}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                    browseMode === 'juz'
                      ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'text-[#1C1917]/80 dark:text-emerald-100'
                  }`}
                >
                  Juz / Para (1–30)
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1C1917] dark:text-[#F8FAFC]">
                  {browseMode === 'surah' ? 'All 114 Surahs' : 'All 30 Juz'}
                </span>
                <span className="font-medium text-[#065F46] dark:text-[#F59E0B]">
                  {bookmarks.bookmarkedAyahs.length} Bookmarked
                </span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={surahSearch}
                  onChange={(e) => setSurahSearch(e.target.value)}
                  placeholder={
                    browseMode === 'surah'
                      ? 'Search Surah name or #...'
                      : 'Search Juz name or # (1–30)...'
                  }
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-[#1C1917] dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                />
              </div>
            </div>

            {/* List */}
            <div className="max-h-[520px] overflow-y-auto space-y-1.5 pr-1">
              {browseMode === 'surah'
                ? filteredSurahs.map((surah) => {
                    const isSelected = surah.number === selectedSurahNum;
                    const isCached = offlineSurahNums.includes(surah.number);
                    return (
                      <button
                        key={surah.number}
                        type="button"
                        onClick={() => {
                          stopAudioRecitation();
                          setSelectedSurahNum(surah.number);
                          setShowBookmarkedOnly(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-2xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'bg-[#065F46] text-white border-[#065F46] dark:bg-[#042F2E] dark:border-[#F59E0B]'
                            : 'bg-white/80 dark:bg-[#042F2E]/60 hover:bg-[#F6F1E7] dark:hover:bg-[#042F2E] text-[#1C1917] dark:text-[#F8FAFC] border-[#B48A3E]/20 dark:border-[#F59E0B]/15'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`font-mono text-xs font-semibold w-7 text-center shrink-0 tabular-nums ${
                              isSelected
                                ? 'text-amber-300'
                                : 'text-[#065F46] dark:text-[#F59E0B]'
                            }`}
                          >
                            {surah.number}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {surah.nameEnglish}
                            </p>
                            <p
                              className={`text-[11px] truncate ${
                                isSelected
                                  ? 'text-emerald-100'
                                  : 'text-slate-600 dark:text-emerald-200/75'
                              }`}
                            >
                              {surah.meaningEnglish} · {surah.ayahCount} ayahs
                              {isCached ? ' · Offline' : ''}
                            </p>
                          </div>
                        </div>
                        <span
                          dir="rtl"
                          className={`font-arabic text-base shrink-0 ${
                            isSelected
                              ? 'text-amber-200'
                              : 'text-[#1C1917] dark:text-amber-200'
                          }`}
                        >
                          {surah.nameArabic}
                        </span>
                      </button>
                    );
                  })
                : filteredJuzs.map((juz) => {
                    const isSelected = juz.number === selectedJuzNum;
                    return (
                      <button
                        key={juz.number}
                        type="button"
                        onClick={() => {
                          stopAudioRecitation();
                          setSelectedJuzNum(juz.number);
                          setShowBookmarkedOnly(false);
                        }}
                        className={`w-full text-left px-3.5 py-2.5 rounded-2xl border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'bg-[#065F46] text-white border-[#065F46] dark:bg-[#042F2E] dark:border-[#F59E0B]'
                            : 'bg-white/80 dark:bg-[#042F2E]/60 hover:bg-[#F6F1E7] dark:hover:bg-[#042F2E] text-[#1C1917] dark:text-[#F8FAFC] border-[#B48A3E]/20 dark:border-[#F59E0B]/15'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`font-mono text-xs font-semibold w-7 text-center shrink-0 tabular-nums ${
                              isSelected
                                ? 'text-amber-300'
                                : 'text-[#065F46] dark:text-[#F59E0B]'
                            }`}
                          >
                            J{juz.number}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              Juz {juz.number} · {juz.nameEnglish}
                            </p>
                            <p
                              className={`text-[11px] truncate ${
                                isSelected
                                  ? 'text-emerald-100'
                                  : 'text-slate-600 dark:text-emerald-200/75'
                              }`}
                            >
                              {juz.startSurah}:{juz.startAyah} – {juz.endSurah}:
                              {juz.endAyah}
                            </p>
                          </div>
                        </div>
                        <span
                          dir="rtl"
                          className={`font-arabic text-base shrink-0 ${
                            isSelected
                              ? 'text-amber-200'
                              : 'text-[#1C1917] dark:text-amber-200'
                          }`}
                        >
                          {juz.nameArabic}
                        </span>
                      </button>
                    );
                  })}
            </div>
          </aside>

          {/* Right 8 Cols: Quran Reader */}
          <section className="lg:col-span-8 bg-[#FCFBF7] dark:bg-[#064E3B] rounded-3xl border border-[#B48A3E]/40 dark:border-[#F59E0B]/25 p-5 sm:p-7 shadow-xs space-y-5">
            {/* Resume Last Read Banner */}
            {lastRead && (
              <div className="px-4 py-2.5 rounded-2xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/45 dark:border-[#F59E0B]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#1C1917] dark:text-emerald-100">
                  Last Read:{' '}
                  <strong className="text-[#065F46] dark:text-[#F59E0B]">
                    {QURAN_SURAH_INDEX[lastRead.surahNumber - 1]?.nameEnglish ||
                      `Surah ${lastRead.surahNumber}`}{' '}
                    ({lastRead.surahNumber}:{lastRead.ayahNumber})
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    pendingScrollVerseKeyRef.current = `${lastRead.surahNumber}:${lastRead.ayahNumber}`;
                    setBrowseMode('surah');
                    setSelectedSurahNum(lastRead.surahNumber);
                    setShowBookmarkedOnly(false);
                  }}
                  className="px-3 py-1 rounded-lg bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 font-semibold min-h-[30px] cursor-pointer"
                >
                  Resume Reading
                </button>
              </div>
            )}

            {/* Active Surah / Juz Header */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#B48A3E]/25 dark:border-[#F59E0B]/20">
              <div>
                {browseMode === 'surah' ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-emerald-200/80">
                      <span className="font-mono font-semibold text-[#D97706] dark:text-[#F59E0B]">
                        Surah {currentSurahMeta.number} · Juz{' '}
                        {currentSurahMeta.startJuz}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{currentSurahMeta.revelationType}</span>
                      <span aria-hidden="true">·</span>
                      <span>{currentSurahMeta.ayahCount} Ayahs</span>
                      {surahData?.offlineReady && !surahData.isPartialSeed && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#065F46] dark:text-amber-300">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Full Surah Offline
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex items-baseline gap-3 mt-1">
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F8FAFC]">
                        {currentSurahMeta.nameEnglish} (
                        {currentSurahMeta.meaningEnglish})
                      </h2>
                      <span
                        dir="rtl"
                        className="font-arabic text-2xl text-[#065F46] dark:text-[#F59E0B]"
                      >
                        {currentSurahMeta.nameArabic}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-emerald-200/80">
                      <span className="font-mono font-semibold text-[#D97706] dark:text-[#F59E0B]">
                        Juz {currentJuzMeta.number} of 30
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Surah {currentJuzMeta.startSurah}:
                        {currentJuzMeta.startAyah} to {currentJuzMeta.endSurah}:
                        {currentJuzMeta.endAyah}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-3 mt-1">
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] dark:text-[#F8FAFC]">
                        Juz {currentJuzMeta.number} — {currentJuzMeta.nameEnglish}
                      </h2>
                      <span
                        dir="rtl"
                        className="font-arabic text-2xl text-[#065F46] dark:text-[#F59E0B]"
                      >
                        {currentJuzMeta.nameArabic}
                      </span>
                    </div>
                  </>
                )}
                <p className="text-[11px] text-slate-600 dark:text-emerald-200/75 mt-1">
                  Translation: {langMeta.quranTranslator} ({langMeta.label})
                  {browseMode === 'surah' && surahData?.sourceNote
                    ? ` · ${surahData.sourceNote}`
                    : ''}
                </p>
              </div>

              <button
                type="button"
                disabled={downloadingSurah}
                onClick={() => void handleDownloadSurah()}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 dark:text-slate-950 text-white text-xs font-semibold transition-colors min-h-[42px] disabled:opacity-50 cursor-pointer"
              >
                {downloadingSurah ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {downloadingSurah
                  ? 'Syncing...'
                  : browseMode === 'juz'
                    ? `Sync Juz ${selectedJuzNum}`
                    : surahData && !surahData.isPartialSeed
                      ? 'Refresh Offline'
                      : 'Download Surah'}
              </button>
            </div>

            {/* Sticky Multi-Qari Audio Player Bar */}
            <div className="sticky top-[70px] z-20 rounded-2xl bg-[#F6F1E7]/95 dark:bg-[#042F2E]/95 backdrop-blur-sm border border-[#B48A3E]/45 dark:border-[#F59E0B]/35 p-3.5 shadow-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {/* Qari Selector */}
                <div className="flex items-center gap-2 min-w-0">
                  <Headphones className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B] shrink-0" />
                  <select
                    aria-label="Select Quran Reciter (Qari)"
                    value={prefs.selectedQari}
                    onChange={(e) => {
                      stopAudioRecitation();
                      handleUpdatePrefs({ selectedQari: e.target.value });
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-[#B48A3E]/35 dark:border-[#F59E0B]/30 bg-white dark:bg-[#064E3B] text-xs font-semibold text-[#1C1917] dark:text-[#F8FAFC] focus:outline-none max-w-[230px]"
                  >
                    {QARI_RECITERS.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.name} ({q.style})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Transport Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStepAudioVerse(-1)}
                    aria-label="Previous Ayah"
                    className="w-9 h-9 rounded-xl bg-white dark:bg-[#064E3B] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-[#1C1917] dark:text-[#F8FAFC] flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-900 cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={displayedVerses.length === 0}
                    onClick={() => {
                      if (playingVerseKey) {
                        const [sStr, aStr] = playingVerseKey.split(':');
                        void playVerseAudio(Number(sStr), Number(aStr));
                      } else if (displayedVerses[0]) {
                        void playVerseAudio(
                          displayedVerses[0].surahNumber,
                          displayedVerses[0].numberInSurah,
                          displayedVerses[0].globalNumber
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[36px] disabled:opacity-40 cursor-pointer"
                  >
                    {playingVerseKey && !audioPaused ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Pause ({playingVerseKey})
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        {playingVerseKey ? `Resume (${playingVerseKey})` : 'Play Surah'}
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStepAudioVerse(1)}
                    aria-label="Next Ayah"
                    className="w-9 h-9 rounded-xl bg-white dark:bg-[#064E3B] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-[#1C1917] dark:text-[#F8FAFC] flex items-center justify-center hover:bg-emerald-50 dark:hover:bg-emerald-900 cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setContinuousPlay((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold min-h-[36px] cursor-pointer ${
                      continuousPlay
                        ? 'bg-emerald-50 dark:bg-[#064E3B] border-[#065F46]/30 dark:border-[#F59E0B]/40 text-[#065F46] dark:text-[#F59E0B]'
                        : 'bg-white dark:bg-[#064E3B] border-stone-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Auto-Next: {continuousPlay ? 'On' : 'Off'}
                  </button>

                  {browseMode === 'surah' && (
                    <button
                      type="button"
                      disabled={Boolean(cachingAudioPct)}
                      onClick={() => void handleCacheActiveSurahAudio()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#B48A3E]/40 dark:border-[#F59E0B]/35 bg-white dark:bg-[#064E3B] text-[11px] font-semibold text-[#1C1917] dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-emerald-900 min-h-[36px] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                      {cachingAudioPct
                        ? `Caching ${cachingAudioPct}`
                        : activeSurahAudioCached
                          ? 'Audio Offline'
                          : 'Cache Surah Audio'}
                    </button>
                  )}
                </div>
              </div>

              {(playingVerseKey || audioError) && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  {audioError ? (
                    <span className="text-red-700 dark:text-red-300 font-medium">
                      {audioError}
                    </span>
                  ) : (
                    <span className="text-[#065F46] dark:text-amber-200 font-medium">
                      Reciting Ayah {playingVerseKey} · {activeQari.name} ·{' '}
                      {audioFromCache ? 'Playing from Offline Cache' : 'Streaming'}
                    </span>
                  )}
                  {playingVerseKey && (
                    <button
                      type="button"
                      onClick={stopAudioRecitation}
                      className="text-red-700 dark:text-red-300 font-semibold hover:underline"
                    >
                      Stop Audio
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Jump to Surah:Ayah + Bookmark Filter */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <form
                onSubmit={handleJumpToSurahAyah}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  placeholder="Jump e.g. 2:255 or Ayah #"
                  className="w-48 px-3 py-2 rounded-xl border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-[#1C1917] dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 hover:bg-amber-100/50 text-[#1C1917] dark:text-[#F8FAFC] text-xs font-semibold min-h-[36px] cursor-pointer"
                >
                  Go
                </button>
              </form>

              <button
                type="button"
                onClick={() => setShowBookmarkedOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold min-h-[36px] cursor-pointer ${
                  showBookmarkedOnly
                    ? 'bg-amber-100/70 dark:bg-[#042F2E] border-[#B48A3E] dark:border-[#F59E0B] text-[#1C1917] dark:text-[#F59E0B]'
                    : 'bg-white dark:bg-[#042F2E] border-[#B48A3E]/30 dark:border-[#F59E0B]/20 text-[#1C1917] dark:text-emerald-100'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                {showBookmarkedOnly
                  ? 'Showing Bookmarked Ayahs'
                  : 'Filter Bookmarked'}
              </button>
            </div>

            {surahStatusMsg && (
              <p className="p-3 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 text-xs text-[#065F46] dark:text-amber-300 font-medium">
                {surahStatusMsg}
              </p>
            )}

            {browseMode === 'juz' && juzMissingSurahs.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/40 dark:border-[#F59E0B]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#1C1917] dark:text-emerald-100">
                  {juzMissingSurahs.length} Surah(s) in Juz {selectedJuzNum}{' '}
                  are not fully cached yet.
                </span>
                <button
                  type="button"
                  disabled={downloadingSurah}
                  onClick={() => void handleDownloadSurah()}
                  className="px-3 py-1.5 rounded-lg bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 font-semibold cursor-pointer"
                >
                  Sync Missing Juz Surahs
                </button>
              </div>
            )}

            {/* Verses Stream */}
            {loadingQuran ? (
              <p className="py-12 text-center text-sm text-slate-600 dark:text-emerald-200">
                Loading verses from Maktabat al-Hikmah...
              </p>
            ) : displayedVerses.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-3 bg-[#F6F1E7] dark:bg-[#042F2E] rounded-2xl border border-[#B48A3E]/30 dark:border-[#F59E0B]/25">
                <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F8FAFC]">
                  {showBookmarkedOnly
                    ? 'No bookmarked ayahs in this view yet.'
                    : `Surah ${currentSurahMeta.nameEnglish} is not cached offline yet.`}
                </p>
                {!showBookmarkedOnly && (
                  <button
                    type="button"
                    disabled={downloadingSurah}
                    onClick={() => void handleDownloadSurah()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold min-h-[42px] cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    Download Surah #{currentSurahMeta.number} for Offline
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#B48A3E]/20 dark:divide-[#F59E0B]/15">
                {displayedVerses.map((verse) => {
                  const verseKey = `${verse.surahNumber}:${verse.numberInSurah}`;
                  const isBookmarked =
                    bookmarks.bookmarkedAyahs.includes(verseKey);
                  const isPlaying = playingVerseKey === verseKey;
                  const ttsId = `quran-${verseKey}`;
                  const translationText =
                    verse.translations[prefs.language] || verse.translations.en;

                  return (
                    <div
                      key={verseKey}
                      ref={(el) => {
                        verseRefs.current[verseKey] = el;
                      }}
                      className={`py-5 px-3 -mx-3 rounded-2xl space-y-3 transition-colors ${
                        isPlaying
                          ? 'bg-[#F6F1E7] dark:bg-[#042F2E] ring-1 ring-[#B48A3E]/60 dark:ring-[#F59E0B]/50'
                          : ''
                      }`}
                    >
                      {/* Top Action Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
                          {browseMode === 'juz'
                            ? `${verse.surahNameEnglish} (${verseKey})`
                            : verseKey}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void playVerseAudio(
                                verse.surahNumber,
                                verse.numberInSurah,
                                verse.globalNumber
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[34px] cursor-pointer ${
                              isPlaying && !audioPaused
                                ? 'bg-[#065F46] border-[#065F46] text-white dark:bg-[#F59E0B] dark:border-[#F59E0B] dark:text-slate-950'
                                : 'bg-white dark:bg-[#042F2E] border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-[#1C1917] dark:text-emerald-100 hover:bg-[#F6F1E7]'
                            }`}
                          >
                            {isPlaying && !audioPaused ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                            Recite
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleListenTts(
                                ttsId,
                                translationText,
                                langMeta.speechLocale,
                                {
                                  fallbackText: verse.translations.en,
                                  languageCode: prefs.language,
                                }
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/25 dark:border-[#F59E0B]/20 text-[#1C1917] dark:text-emerald-100 text-xs font-semibold min-h-[34px] cursor-pointer"
                          >
                            {ttsLoadingId === ttsId ? (
                              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#065F46] dark:text-[#F59E0B]" />
                            ) : speakingId === ttsId ? (
                              <Square className="w-3 h-3 fill-current text-red-700 dark:text-red-400" />
                            ) : (
                              <Volume2 className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                            )}
                            {ttsLoadingId === ttsId
                              ? 'Loading...'
                              : speakingId === ttsId
                                ? 'Stop'
                                : 'TTS'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleToggleAyahBookmark(
                                verse.surahNumber,
                                verse.numberInSurah
                              )
                            }
                            aria-label="Bookmark Ayah"
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[34px] cursor-pointer ${
                              isBookmarked
                                ? 'bg-amber-100/80 dark:bg-[#042F2E] border-[#B48A3E] dark:border-[#F59E0B] text-[#1C1917] dark:text-[#F59E0B]'
                                : 'bg-white dark:bg-[#042F2E] border-[#B48A3E]/25 dark:border-[#F59E0B]/20 text-[#1C1917]/80 dark:text-emerald-100'
                            }`}
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${
                                isBookmarked
                                  ? 'fill-[#D97706] text-[#D97706] dark:fill-[#F59E0B] dark:text-[#F59E0B]'
                                  : ''
                              }`}
                            />
                            {isBookmarked ? 'Saved' : 'Save'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyVerse(
                                verseKey,
                                verse.surahNameEnglish,
                                verse.arabic,
                                translationText
                              )
                            }
                            aria-label="Copy Ayah"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#042F2E] border border-[#B48A3E]/25 dark:border-[#F59E0B]/20 text-[#1C1917]/80 dark:text-emerald-100 text-xs font-semibold min-h-[34px] cursor-pointer"
                          >
                            {copiedVerseKey === verseKey ? (
                              <Check className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedVerseKey === verseKey ? 'Copied' : 'Copy'}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setContextDrawerVerse({
                                surahNumber: verse.surahNumber,
                                surahNameEnglish: verse.surahNameEnglish,
                                surahNameArabic: verse.surahNameArabic,
                                ayahNumber: verse.numberInSurah,
                                arabicText: verse.arabic,
                                translationText,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-[#042F2E] border border-[#065F46]/25 dark:border-[#F59E0B]/40 text-[#065F46] dark:text-[#F59E0B] text-xs font-semibold min-h-[34px] cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            Ask AI Context
                          </button>
                        </div>
                      </div>

                      {prefs.showArabic && verse.arabic && (
                        <p
                          dir="rtl"
                          className={`font-arabic text-right text-[#1C1917] dark:text-[#F8FAFC] ${fontClasses.arabic}`}
                        >
                          {verse.arabic}
                        </p>
                      )}

                      {prefs.showTransliteration && verse.transliteration && (
                        <p
                          dir="ltr"
                          className={`italic text-slate-600 dark:text-emerald-200/80 ${fontClasses.translit}`}
                        >
                          {verse.transliteration}
                        </p>
                      )}

                      {prefs.showTranslation && (
                        <p
                          dir={langMeta.dir}
                          className={`text-[#1C1917] dark:text-[#F8FAFC] ${
                            langMeta.dir === 'rtl' ? 'text-right font-arabic' : ''
                          } ${fontClasses.translation}`}
                        >
                          {translationText}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== HADITH TAB (8 BOOKS, KITABS & PAGINATION) ==================== */}
      {activeTab === 'hadith' && (
        <section className="relative z-10 bg-[#FCFBF7] dark:bg-[#064E3B] rounded-3xl border border-[#B48A3E]/40 dark:border-[#F59E0B]/25 p-5 sm:p-7 shadow-xs space-y-5">
          {/* 8 Hadith Collection Selector */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#B48A3E]/25 dark:border-[#F59E0B]/20">
            <div className="flex flex-wrap items-center gap-2">
              {HADITH_COLLECTION_IDS.map((cid) => {
                const meta = HADITH_COLLECTION_META[cid];
                const active = hadithCollection === cid;
                const isFull = fullHadithIds.includes(cid);
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => setHadithCollection(cid)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors min-h-[40px] inline-flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#065F46] text-white border-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 dark:border-[#F59E0B]'
                        : 'bg-[#F6F1E7] dark:bg-[#042F2E] text-[#1C1917] dark:text-[#F8FAFC] border-[#B48A3E]/30 dark:border-[#F59E0B]/20 hover:bg-amber-100/50'
                    }`}
                  >
                    <span>{meta.name}</span>
                    {isFull && (
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${
                          active
                            ? 'text-amber-300 dark:text-slate-950'
                            : 'text-[#065F46] dark:text-[#F59E0B]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {hadithData && (
                <span className="text-xs font-semibold text-[#065F46] dark:text-amber-300">
                  {hadithEntries.length.toLocaleString()} narrations ready offline
                </span>
              )}
              <button
                type="button"
                disabled={downloadingHadith}
                onClick={() => void handleDownloadHadith()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[42px] disabled:opacity-50 cursor-pointer"
              >
                {downloadingHadith ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                {downloadingHadith
                  ? 'Syncing Book...'
                  : hadithData?.isFullDownload
                    ? 'Refresh Book'
                    : 'Download Full Book'}
              </button>
            </div>
          </div>

          {/* Regional translation notice if Hindi/Telugu on remote Hadith book */}
          {prefs.language !== 'en' &&
            hadithData?.isFullDownload &&
            (prefs.language === 'hi' ||
              prefs.language === 'te' ||
              !hadithData.hasRegionalTranslation) && (
              <p className="p-3 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 text-xs text-[#1C1917] dark:text-amber-200">
                Note: Pre-seeded curated Hadiths include full{' '}
                {langMeta.label}; extended remote chapters gracefully fall back
                to English where regional volumes are unavailable.
              </p>
            )}

          {/* Kitab (Book/Chapter) Filter + 6 Topic Chips + Search */}
          <div className="space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Topic Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(['All', ...HADITH_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setHadithCategory(cat);
                      setHadithPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[34px] cursor-pointer ${
                      hadithCategory === cat
                        ? 'bg-[#D97706] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                        : 'bg-[#F6F1E7] dark:bg-[#042F2E] text-[#1C1917] dark:text-emerald-100 border border-[#B48A3E]/25 dark:border-[#F59E0B]/20'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Search by keyword or "Bukhari 1" */}
              <div className="relative w-full md:w-72 shrink-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={hadithSearch}
                  onChange={(e) => {
                    setHadithSearch(e.target.value);
                    setHadithPage(1);
                  }}
                  placeholder='Search text or e.g. "Bukhari 1"...'
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-[#1C1917] dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46]"
                />
              </div>
            </div>

            {/* Kitab / Book Chapter Dropdown + Mufti Scholar Voice Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              {hadithSections.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#1C1917] dark:text-emerald-100">
                    Book / Kitab:
                  </span>
                  <select
                    aria-label="Filter by Hadith Kitab or Book"
                    value={selectedSection}
                    onChange={(e) => {
                      setSelectedSection(e.target.value);
                      setHadithPage(1);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs font-medium text-[#1C1917] dark:text-[#F8FAFC] max-w-md"
                  >
                    <option value="All">
                      All Chapters ({hadithEntries.length.toLocaleString()})
                    </option>
                    {hadithSections.map((sec) => (
                      <option key={sec.sectionNumber} value={sec.sectionNumber}>
                        Book {sec.sectionNumber}: {sec.title} ({sec.count})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span />
              )}

              <div className="flex flex-wrap items-center gap-2">
                <Headphones className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                <span className="font-semibold text-[#1C1917] dark:text-emerald-100">
                  Quran Qari Voice:
                </span>
                <select
                  aria-label="Select Quran Reciter (Qari) voice for Hadith"
                  value={prefs.selectedQari}
                  onChange={(e) => {
                    const nextQari = e.target.value;
                    stopTts();
                    stopAudioRecitation();
                    handleUpdatePrefs({
                      selectedQari: nextQari,
                      muftiVoice: qariIdToVoiceId(nextQari),
                    });
                    const chosen =
                      QARI_RECITERS.find((q) => q.id === nextQari)?.name ||
                      nextQari;
                    setTtsNotice(`Qari voice synced with Quran: ${chosen}.`);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs font-medium text-[#1C1917] dark:text-[#F8FAFC] max-w-[240px]"
                >
                  {QARI_RECITERS.map((q) => (
                    <option key={q.id} value={q.id}>
                      {q.name} ({q.style})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handlePreviewQari('qari-preview-hadith')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 text-xs font-semibold text-[#065F46] dark:text-[#F59E0B] cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {speakingId === 'qari-preview-hadith' ? 'Stop' : 'Test Qari'}
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-emerald-200/75">
              Synced with your Quran tab reciter ({activeQari.name}). Authentic Arabic Qari recordings play for 40 Hadith Nawawi &amp; matching narrations; other Hadiths and meanings use calm Qari-styled narration.
            </p>
          </div>

          {hadithStatusMsg && (
            <p className="p-3 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 text-xs text-[#065F46] dark:text-amber-300 font-medium">
              {hadithStatusMsg}
            </p>
          )}
          {ttsNotice && (
            <p className="p-2.5 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-xs text-[#1C1917] dark:text-amber-200">
              {ttsNotice}
            </p>
          )}

          {/* Hadith Narrations List */}
          {loadingHadith ? (
            <div className="py-12 text-center space-y-2">
              <RefreshCw className="w-6 h-6 animate-spin text-[#065F46] dark:text-[#F59E0B] mx-auto" />
              <p className="text-sm text-slate-600 dark:text-emerald-200">
                Loading {HADITH_COLLECTION_META[hadithCollection].name} from
                Maktabat al-Hikmah...
              </p>
            </div>
          ) : hadithEntries.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3 rounded-2xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25">
              <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F8FAFC]">
                No offline chapters or narrations found for{' '}
                {HADITH_COLLECTION_META[hadithCollection].name}.
              </p>
              <p className="text-xs text-slate-600 dark:text-emerald-200">
                Tap &ldquo;Download Full Book&rdquo; while online to cache all
                chapters and narrations for offline reading.
              </p>
            </div>
          ) : pagedHadiths.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-600 dark:text-emerald-200">
              No narrations matched your filter. Try selecting &ldquo;All&rdquo;
              or clearing your search.
            </p>
          ) : (
            <>
              <div className="divide-y divide-[#B48A3E]/20 dark:divide-[#F59E0B]/15">
                {pagedHadiths.map((hadith) => {
                  const localized = hadith.translations?.[prefs.language];
                  const usesEnglishFallback =
                    prefs.language !== 'en' && !localized;
                  const displayText = localized || hadith.translations?.en || '';
                  const displayDir = usesEnglishFallback ? 'ltr' : langMeta.dir;
                  const ttsLocale = usesEnglishFallback
                    ? 'en-US'
                    : langMeta.speechLocale;
                  const ttsId = `hadith-${hadith.id}`;

                  return (
                    <article key={hadith.id} className="py-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs text-slate-600 dark:text-emerald-200/80">
                          <span className="font-semibold text-[#065F46] dark:text-[#F59E0B]">
                            {hadith.collectionName} #{hadith.hadithNumber}
                          </span>
                          {hadith.bookName && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{hadith.bookName}</span>
                            </>
                          )}
                          <span aria-hidden="true"> · </span>
                          <span>{hadith.category}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#D97706] dark:text-amber-300 font-medium">
                            {hadith.grade}
                          </span>
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleListenHadith(
                                hadith,
                                displayText,
                                ttsLocale,
                                usesEnglishFallback
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[34px] cursor-pointer"
                          >
                            {ttsLoadingId === ttsId ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                Loading...
                              </>
                            ) : speakingId === ttsId ? (
                              <>
                                <Square className="w-3 h-3 fill-current" />
                                Stop
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-3.5 h-3.5" />
                                {hadith.audioUrl ? 'Listen (Qari)' : 'Recite Arabic'}
                              </>
                            )}
                          </button>

                          {displayText && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleListenTts(
                                  `${ttsId}-meaning`,
                                  displayText,
                                  ttsLocale,
                                  {
                                    kind: 'hadith',
                                    arabicText: '',
                                    languageCode: usesEnglishFallback
                                      ? 'en'
                                      : prefs.language,
                                  }
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/25 dark:border-[#F59E0B]/20 text-[#1C1917] dark:text-emerald-100 text-xs font-semibold min-h-[34px] cursor-pointer"
                            >
                              {ttsLoadingId === `${ttsId}-meaning` ? (
                                <>
                                  <RefreshCw className="w-3 h-3 animate-spin text-[#065F46] dark:text-[#F59E0B]" />
                                  Loading...
                                </>
                              ) : speakingId === `${ttsId}-meaning` ? (
                                <>
                                  <Square className="w-3 h-3 fill-current text-red-700 dark:text-red-400" />
                                  Stop
                                </>
                              ) : (
                                <>
                                  <Headphones className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                                  Meaning
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>

                      {prefs.showArabic && hadith.arabic && (
                        <p
                          dir="rtl"
                          className={`font-arabic text-right text-[#1C1917] dark:text-[#F8FAFC] ${fontClasses.arabic}`}
                        >
                          {hadith.arabic}
                        </p>
                      )}

                      {prefs.showTranslation && (
                        <p
                          dir={displayDir}
                          className={`text-[#1C1917] dark:text-[#F8FAFC] ${
                            displayDir === 'rtl' ? 'text-right font-arabic' : ''
                          } ${fontClasses.translation}`}
                        >
                          {displayText}
                        </p>
                      )}

                      {usesEnglishFallback && (
                        <p className="text-[11px] text-slate-500 dark:text-emerald-200/70">
                          Showing English translation ({langMeta.label}{' '}
                          unavailable for this remote narration).
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Pagination Footer */}
              {totalHadithPages > 1 && (
                <div className="pt-4 border-t border-[#B48A3E]/20 dark:border-[#F59E0B]/15 flex items-center justify-between gap-4 text-xs">
                  <span className="font-mono text-slate-600 dark:text-emerald-200/80 tabular-nums">
                    Page {hadithPage} of {totalHadithPages} (
                    {filteredHadiths.length.toLocaleString()} results)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={hadithPage <= 1}
                      onClick={() => setHadithPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-[#1C1917] dark:text-[#F8FAFC] font-semibold disabled:opacity-40 min-h-[36px] cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={hadithPage >= totalHadithPages}
                      onClick={() =>
                        setHadithPage((p) => Math.min(totalHadithPages, p + 1))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-[#1C1917] dark:text-[#F8FAFC] font-semibold disabled:opacity-40 min-h-[36px] cursor-pointer"
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ==================== DUAS & ADHKAR TAB (HISN AL-MUSLIM + DIGITAL TASBIH) ==================== */}
      {activeTab === 'duas' && (
        <section className="relative z-10 bg-[#FCFBF7] dark:bg-[#064E3B] rounded-3xl border border-[#B48A3E]/40 dark:border-[#F59E0B]/25 p-5 sm:p-7 shadow-xs space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#B48A3E]/25 dark:border-[#F59E0B]/20">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                ['All', 'Favorites', ...DUA_CATEGORIES] as Array<
                  'All' | 'Favorites' | DuaCategory
                >
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setDuaCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                    duaCategory === cat
                      ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                      : 'bg-[#F6F1E7] dark:bg-[#042F2E] text-[#1C1917] dark:text-emerald-100 border border-[#B48A3E]/25 dark:border-[#F59E0B]/20'
                  }`}
                >
                  {cat === 'Favorites'
                    ? `Favorites (${bookmarks.favoriteDuas.length})`
                    : cat}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-xs">
                <Headphones className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                <select
                  aria-label="Select Quran Reciter (Qari) voice for Duas"
                  value={prefs.selectedQari}
                  onChange={(e) => {
                    const nextQari = e.target.value;
                    stopTts();
                    stopAudioRecitation();
                    handleUpdatePrefs({
                      selectedQari: nextQari,
                      muftiVoice: qariIdToVoiceId(nextQari),
                    });
                    const chosen =
                      QARI_RECITERS.find((q) => q.id === nextQari)?.name ||
                      nextQari;
                    setTtsNotice(`Qari voice synced with Quran: ${chosen}.`);
                  }}
                  className="bg-transparent text-xs font-semibold text-[#1C1917] dark:text-[#F8FAFC] focus:outline-none max-w-[205px]"
                >
                  {QARI_RECITERS.map((q) => (
                    <option
                      key={q.id}
                      value={q.id}
                      className="bg-white dark:bg-[#042F2E] text-[#1C1917] dark:text-[#F8FAFC]"
                    >
                      {q.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handlePreviewQari('qari-preview-dua')}
                  className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#064E3B] border border-[#B48A3E]/30 dark:border-[#F59E0B]/30 text-[11px] font-semibold text-[#065F46] dark:text-[#F59E0B] cursor-pointer"
                >
                  <Volume2 className="w-3 h-3" />
                  {speakingId === 'qari-preview-dua' ? 'Stop' : 'Test Qari'}
                </button>
              </div>
              <div className="relative w-full sm:w-52">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={duaSearch}
                  onChange={(e) => setDuaSearch(e.target.value)}
                  placeholder="Search Duas & Adhkar..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#B48A3E]/35 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-[#1C1917] dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46]"
                />
              </div>
              <button
                type="button"
                disabled={syncingDuas}
                onClick={() => void handleSyncExtendedDuas()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[38px] cursor-pointer"
              >
                {syncingDuas ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {extendedDuas.length > 0
                  ? `Hisn Pack (${allDuas.length})`
                  : 'Sync Full Hisn'}
              </button>
            </div>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-emerald-200/75">
            Uses your selected Quran Qari ({activeQari.name}) for Quranic duas and authentic Arabic Qari recordings for Hisn al-Muslim supplications. Tap &ldquo;Meaning&rdquo; on any card to hear the calm translation in {langMeta.label}.
          </p>

          {duaStatusMsg && (
            <p className="p-3 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 text-xs text-[#065F46] dark:text-amber-300 font-medium">
              {duaStatusMsg}
            </p>
          )}
          {ttsNotice && (
            <p className="p-2.5 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/30 dark:border-[#F59E0B]/25 text-xs text-[#1C1917] dark:text-amber-200">
              {ttsNotice}
            </p>
          )}

          {filteredDuas.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-600 dark:text-emerald-200">
              No Duas matched your filter. Tap the heart icon on any Dua to add
              it to Favorites.
            </p>
          ) : (
            <div className="divide-y divide-[#B48A3E]/20 dark:divide-[#F59E0B]/15">
              {filteredDuas.map((dua) => {
                const isFav = bookmarks.favoriteDuas.includes(dua.id);
                const localized = dua.translations[prefs.language];
                const translationText = localized || dua.translations.en;
                const displayDir =
                  prefs.language !== 'en' && !localized ? 'ltr' : langMeta.dir;
                const ttsLocale =
                  prefs.language !== 'en' && !localized
                    ? 'en-US'
                    : langMeta.speechLocale;
                const ttsId = `dua-${dua.id}`;
                const targetCount = dua.repeatTarget || 33;
                const currentCount = tasbihCounts[dua.id] || 0;
                const targetReached = currentCount >= targetCount;

                return (
                  <article key={dua.id} className="py-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                          {dua.category} · {dua.reference}
                        </p>
                        <h3 className="font-display text-lg font-semibold text-[#1C1917] dark:text-[#F8FAFC] mt-0.5">
                          {dua.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Interactive Digital Tasbih Counter */}
                        <div className="inline-flex items-center gap-1 rounded-xl bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/35 dark:border-[#F59E0B]/30 p-1">
                          <button
                            type="button"
                            onClick={() => handleTapTasbih(dua.id, false)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold tabular-nums min-h-[30px] cursor-pointer ${
                              targetReached
                                ? 'bg-[#065F46] text-white dark:bg-[#F59E0B] dark:text-slate-950'
                                : 'bg-white dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B]'
                            }`}
                          >
                            Tasbih {currentCount}/{targetCount}
                          </button>
                          {currentCount > 0 && (
                            <button
                              type="button"
                              onClick={() => handleTapTasbih(dua.id, true)}
                              aria-label="Reset Tasbih counter"
                              className="w-7 h-7 rounded-lg hover:bg-stone-200 dark:hover:bg-[#064E3B] text-slate-600 dark:text-emerald-200 flex items-center justify-center cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleListenDua(dua)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[34px] cursor-pointer"
                        >
                          {ttsLoadingId === ttsId ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Loading...
                            </>
                          ) : speakingId === ttsId ? (
                            <>
                              <Square className="w-3 h-3 fill-current" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5" />
                              Listen (Qari)
                            </>
                          )}
                        </button>

                        {translationText && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleListenTts(
                                `${ttsId}-meaning`,
                                translationText,
                                ttsLocale,
                                {
                                  kind: 'dua',
                                  arabicText: '',
                                  languageCode:
                                    prefs.language !== 'en' && !localized
                                      ? 'en'
                                      : prefs.language,
                                }
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F6F1E7] dark:bg-[#042F2E] border border-[#B48A3E]/25 dark:border-[#F59E0B]/20 text-[#1C1917] dark:text-emerald-100 text-xs font-semibold min-h-[34px] cursor-pointer"
                          >
                            {ttsLoadingId === `${ttsId}-meaning` ? (
                              <>
                                <RefreshCw className="w-3 h-3 animate-spin text-[#065F46] dark:text-[#F59E0B]" />
                                Loading...
                              </>
                            ) : speakingId === `${ttsId}-meaning` ? (
                              <>
                                <Square className="w-3 h-3 fill-current text-red-700 dark:text-red-400" />
                                Stop
                              </>
                            ) : (
                              <>
                                <Headphones className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                                Meaning
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleToggleDuaFavorite(dua.id)}
                          aria-label={
                            isFav ? 'Remove from favorites' : 'Save favorite Dua'
                          }
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[34px] cursor-pointer ${
                            isFav
                              ? 'bg-amber-100/80 dark:bg-[#042F2E] border-[#B48A3E] dark:border-[#F59E0B] text-[#1C1917] dark:text-[#F59E0B]'
                              : 'bg-white dark:bg-[#042F2E] border-[#B48A3E]/25 dark:border-[#F59E0B]/20 text-[#1C1917]/80 dark:text-emerald-100'
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              isFav
                                ? 'fill-[#D97706] text-[#D97706] dark:fill-[#F59E0B] dark:text-[#F59E0B]'
                                : ''
                            }`}
                          />
                          {isFav ? 'Saved' : 'Save'}
                        </button>
                      </div>
                    </div>

                    {prefs.showArabic && dua.arabic && (
                      <p
                        dir="rtl"
                        className={`font-arabic text-right text-[#1C1917] dark:text-[#F8FAFC] ${fontClasses.arabic}`}
                      >
                        {dua.arabic}
                      </p>
                    )}

                    {prefs.showTransliteration && dua.transliteration && (
                      <p
                        dir="ltr"
                        className={`italic text-slate-600 dark:text-emerald-200/80 ${fontClasses.translit}`}
                      >
                        {dua.transliteration}
                      </p>
                    )}

                    {prefs.showTranslation && (
                      <p
                        dir={displayDir}
                        className={`text-[#1C1917] dark:text-[#F8FAFC] ${
                          displayDir === 'rtl' ? 'text-right font-arabic' : ''
                        } ${fontClasses.translation}`}
                      >
                        {translationText}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Offline Downloads Manager Modal */}
      {showDownloadsModal && (
        <OfflineDownloadsModal
          activeSurahNumber={selectedSurahNum}
          selectedQariId={prefs.selectedQari}
          onDataUpdated={() => setRefreshTick((t) => t + 1)}
          onClose={() => setShowDownloadsModal(false)}
        />
      )}

      {/* Inline AI Verse Context Drawer */}
      <VerseContextDrawer
        verse={contextDrawerVerse}
        language={prefs.language}
        onClose={() => setContextDrawerVerse(null)}
      />
    </div>
  );
};
