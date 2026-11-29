import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  HardDrive,
  Headphones,
  Library,
  RefreshCw,
  ScrollText,
  Trash2,
  X,
} from 'lucide-react';
import {
  HADITH_COLLECTION_IDS,
  HADITH_COLLECTION_META,
  QARI_RECITERS,
  QURAN_SURAH_INDEX,
  type HadithCollectionId,
} from '../data/islamicLibrarySeed';
import {
  clearOfflineLibraryCache,
  downloadCompleteQuranForOffline,
  downloadExtendedDuasForOffline,
  downloadHadithCollectionForOffline,
  downloadSurahAudioForOffline,
  getCachedAudioSurahs,
  getLibraryStorageStats,
  type LibraryStorageStats,
} from '../lib/offlineLibraryDb';

interface OfflineDownloadsModalProps {
  activeSurahNumber: number;
  selectedQariId: string;
  onDataUpdated: () => void;
  onClose: () => void;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${mb.toFixed(1)} MB`;
}

export const OfflineDownloadsModal: React.FC<OfflineDownloadsModalProps> = ({
  activeSurahNumber,
  selectedQariId,
  onDataUpdated,
  onClose,
}) => {
  const [stats, setStats] = useState<LibraryStorageStats | null>(null);
  const [cachedAudioSurahs, setCachedAudioSurahs] = useState<number[]>([]);
  const [quranProgress, setQuranProgress] = useState<{
    done: number;
    total: number;
    label: string;
  } | null>(null);
  const [audioProgress, setAudioProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [hadithBusy, setHadithBusy] = useState<
    Partial<Record<HadithCollectionId, string>>
  >({});
  const [duasBusy, setDuasBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [clearingScope, setClearingScope] = useState<string | null>(null);

  const quranAbortRef = useRef<AbortController | null>(null);
  const audioAbortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  const refreshStats = async () => {
    const [s, a] = await Promise.all([
      getLibraryStorageStats(),
      getCachedAudioSurahs(selectedQariId),
    ]);
    if (!mountedRef.current) return;
    setStats(s);
    setCachedAudioSurahs(a);
  };

  useEffect(() => {
    void refreshStats();
  }, [selectedQariId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      quranAbortRef.current?.abort();
      audioAbortRef.current?.abort();
    };
  }, []);

  const handleDownloadFullQuran = async () => {
    const controller = new AbortController();
    quranAbortRef.current = controller;
    setStatusMessage('');
    setQuranProgress({ done: 1, total: 114, label: 'Starting full Quran sync...' });
    try {
      const res = await downloadCompleteQuranForOffline(
        (done, total, label) => {
          if (mountedRef.current) setQuranProgress({ done, total, label });
        },
        controller.signal
      );
      if (!mountedRef.current) return;
      setStatusMessage(res.message);
      await refreshStats();
      onDataUpdated();
    } catch (err) {
      if (!mountedRef.current) return;
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to complete Quran download.'
      );
    } finally {
      if (mountedRef.current) setQuranProgress(null);
      quranAbortRef.current = null;
    }
  };

  const handleDownloadActiveAudio = async () => {
    const controller = new AbortController();
    audioAbortRef.current = controller;
    const surahMeta = QURAN_SURAH_INDEX[activeSurahNumber - 1];
    setStatusMessage('');
    setAudioProgress({ done: 0, total: surahMeta?.ayahCount || 7 });
    try {
      const res = await downloadSurahAudioForOffline(
        activeSurahNumber,
        selectedQariId,
        (done, total) => {
          if (mountedRef.current) setAudioProgress({ done, total });
        },
        controller.signal
      );
      if (!mountedRef.current) return;
      setStatusMessage(res.message);
      await refreshStats();
      onDataUpdated();
    } catch (err) {
      if (!mountedRef.current) return;
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to cache Surah audio.'
      );
    } finally {
      if (mountedRef.current) setAudioProgress(null);
      audioAbortRef.current = null;
    }
  };

  const handleDownloadHadith = async (cid: HadithCollectionId) => {
    setHadithBusy((prev) => ({ ...prev, [cid]: 'Connecting...' }));
    setStatusMessage('');
    try {
      const res = await downloadHadithCollectionForOffline(cid, (_pct, label) => {
        if (mountedRef.current) {
          setHadithBusy((prev) => ({ ...prev, [cid]: label }));
        }
      });
      if (!mountedRef.current) return;
      setStatusMessage(res.message);
      await refreshStats();
      onDataUpdated();
    } catch (err) {
      if (!mountedRef.current) return;
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to download Hadith collection.'
      );
    } finally {
      if (mountedRef.current) {
        setHadithBusy((prev) => {
          const next = { ...prev };
          delete next[cid];
          return next;
        });
      }
    }
  };

  const handleDownloadDuas = async () => {
    setDuasBusy(true);
    setStatusMessage('');
    try {
      const res = await downloadExtendedDuasForOffline();
      if (!mountedRef.current) return;
      setStatusMessage(res.message);
      await refreshStats();
      onDataUpdated();
    } catch (err) {
      if (!mountedRef.current) return;
      setStatusMessage(
        err instanceof Error ? err.message : 'Unable to download Duas pack.'
      );
    } finally {
      if (mountedRef.current) setDuasBusy(false);
    }
  };

  const handleClear = async (scope: 'all' | 'audio' | 'hadith' | 'quran') => {
    setClearingScope(scope);
    try {
      await clearOfflineLibraryCache(scope);
      if (!mountedRef.current) return;
      setStatusMessage(
        `Cleared ${scope === 'all' ? 'all downloaded packs' : scope} cache (pre-seeded starter texts kept ready).`
      );
      await refreshStats();
      onDataUpdated();
    } finally {
      if (mountedRef.current) setClearingScope(null);
    }
  };

  const qariInfo =
    QARI_RECITERS.find((q) => q.id === selectedQariId) || QARI_RECITERS[0];
  const activeSurahMeta = QURAN_SURAH_INDEX[activeSurahNumber - 1];
  const activeAudioCached = cachedAudioSurahs.includes(activeSurahNumber);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Offline Downloads Manager"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/30 shadow-2xl overflow-hidden">
        {/* Top Banner */}
        <div className="bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white px-6 py-5 flex items-center justify-between gap-4 border-b border-white/10 dark:border-amber-500/25">
          <div>
            <p className="text-xs font-semibold text-amber-300">
              Maktabat al-Hikmah · IndexedDB &amp; Audio Cache
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-semibold mt-0.5">
              Offline Downloads Manager
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Downloads Manager"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Storage Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25">
              <p className="text-[11px] font-medium text-slate-500 dark:text-emerald-200/80">
                Complete Surahs
              </p>
              <p className="font-mono text-xl font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums mt-0.5">
                {stats?.fullQuranReadyCount ?? 0} / 114
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25">
              <p className="text-[11px] font-medium text-slate-500 dark:text-emerald-200/80">
                Hadith Narrations
              </p>
              <p className="font-mono text-xl font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums mt-0.5">
                {(stats?.hadithTotalNarrations ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25">
              <p className="text-[11px] font-medium text-slate-500 dark:text-emerald-200/80">
                Duas &amp; Audio Packs
              </p>
              <p className="font-mono text-xl font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums mt-0.5">
                {stats?.extendedDuasCount ?? 20} · {stats?.cachedAudioSurahsCount ?? 0}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25">
              <p className="text-[11px] font-medium text-slate-500 dark:text-emerald-200/80 flex items-center gap-1">
                <HardDrive className="w-3 h-3" />
                Storage Used
              </p>
              <p className="font-mono text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums mt-0.5">
                {formatBytes(stats?.estimatedUsageBytes ?? null)}
              </p>
            </div>
          </div>

          {statusMessage && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-amber-500/40 text-xs sm:text-sm font-medium text-[#065F46] dark:text-amber-300">
              {statusMessage}
            </div>
          )}

          {/* 1. Complete Quran (All 114 Surahs) */}
          <div className="p-5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    Complete Quran (All 114 Surahs · 30 Juz)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-emerald-100/80">
                    Arabic Uthmani, Roman Transliteration, English, Urdu, Hindi &amp; Telugu
                  </p>
                </div>
              </div>

              {quranProgress ? (
                <button
                  type="button"
                  onClick={() => quranAbortRef.current?.abort()}
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold min-h-[40px] shrink-0"
                >
                  Cancel Sync
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDownloadFullQuran()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 dark:text-slate-950 text-white text-xs font-semibold min-h-[42px] shrink-0"
                >
                  <Download className="w-4 h-4" />
                  {stats?.fullQuranReadyCount === 114
                    ? 'Re-Sync All 114 Surahs'
                    : 'Download Complete Quran'}
                </button>
              )}
            </div>

            {quranProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium text-[#065F46] dark:text-amber-300">
                  <span>{quranProgress.label}</span>
                  <span className="font-mono tabular-nums">
                    {quranProgress.done}/{quranProgress.total}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-stone-200 dark:bg-[#064E3B] overflow-hidden">
                  <div
                    className="h-full bg-[#065F46] dark:bg-[#F59E0B] transition-all"
                    style={{
                      width: `${Math.round(
                        (quranProgress.done / Math.max(1, quranProgress.total)) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. Surah Audio Offline Caching (Active Qari) */}
          <div className="p-5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-[#064E3B] text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                  <Headphones className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    Quran Audio Recitation · {qariInfo.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-emerald-100/80">
                    Active Surah: {activeSurahMeta?.nameEnglish} ({activeSurahMeta?.ayahCount} ayahs) ·{' '}
                    {cachedAudioSurahs.length} Surahs cached for this Qari
                  </p>
                </div>
              </div>

              {audioProgress ? (
                <button
                  type="button"
                  onClick={() => audioAbortRef.current?.abort()}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold min-h-[40px]"
                >
                  Cancel ({audioProgress.done}/{audioProgress.total})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleDownloadActiveAudio()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold min-h-[42px] shrink-0"
                >
                  {activeAudioCached ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {activeAudioCached
                    ? `Surah #${activeSurahNumber} Audio Cached`
                    : `Cache Surah #${activeSurahNumber} Audio`}
                </button>
              )}
            </div>

            {audioProgress && (
              <div className="w-full h-2 rounded-full bg-stone-200 dark:bg-[#064E3B] overflow-hidden">
                <div
                  className="h-full bg-[#D97706] dark:bg-[#F59E0B] transition-all"
                  style={{
                    width: `${Math.round(
                      (audioProgress.done / Math.max(1, audioProgress.total)) * 100
                    )}%`,
                  }}
                />
              </div>
            )}
          </div>

          {/* 3. All 8 Major Hadith Books */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B]" />
                Complete Hadith Collections (8 Books)
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HADITH_COLLECTION_IDS.map((cid) => {
                const meta = HADITH_COLLECTION_META[cid];
                const isFull = stats?.cachedHadithIds.includes(cid);
                const busyLabel = hadithBusy[cid];
                return (
                  <div
                    key={cid}
                    className="p-3.5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {meta.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-emerald-200/75 truncate">
                        {meta.approxTotal} · {isFull ? 'Full Book Offline' : 'Starter Seed'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyLabel)}
                      onClick={() => void handleDownloadHadith(cid)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px] shrink-0 ${
                        isFull
                          ? 'bg-emerald-100 dark:bg-[#064E3B] text-[#065F46] dark:text-amber-300'
                          : 'bg-[#065F46] hover:bg-emerald-900 text-white'
                      }`}
                    >
                      {busyLabel ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : isFull ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      {busyLabel ? 'Syncing' : isFull ? 'Synced' : 'Download'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Duas & Hisn al-Muslim Pack */}
          <div className="p-4 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-[rgba(6,95,70,0.14)] dark:border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                <Library className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Complete Hisn al-Muslim Duas &amp; Adhkar Pack
                </h3>
                <p className="text-xs text-slate-600 dark:text-emerald-100/80">
                  {stats?.extendedDuasCount ?? 20} supplications available offline across 5 categories
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={duasBusy}
              onClick={() => void handleDownloadDuas()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs font-semibold min-h-[40px] shrink-0"
            >
              {duasBusy ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {duasBusy ? 'Syncing Hisn...' : 'Sync Full Hisn al-Muslim'}
            </button>
          </div>

          {/* 5. Cache Cleanup */}
          <div className="pt-3 border-t border-stone-200 dark:border-amber-500/20 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500 dark:text-emerald-200/75">
              Free up device storage (pre-bundled core texts always remain offline):
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(clearingScope)}
                onClick={() => void handleClear('audio')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 dark:border-amber-500/30 hover:bg-stone-100 dark:hover:bg-[#042F2E] text-xs font-semibold text-slate-700 dark:text-slate-200 min-h-[36px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Audio
              </button>
              <button
                type="button"
                disabled={Boolean(clearingScope)}
                onClick={() => void handleClear('all')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-500/40 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold text-red-700 dark:text-red-300 min-h-[36px]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Reset Downloaded Packs
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
