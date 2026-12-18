import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  KeyRound,
  Link2,
  Play,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import {
  CURATED_SAFE_VIDEOS,
  extractYouTubeVideoId,
} from '../data/safeVideos';
import {
  BLOCKED_VIDEO_CALM_MESSAGE,
  createContentAlertObject,
  evaluateContentGuard,
  saveLocalContentAlert,
  triggerBrowserAlertNotification,
} from '../lib/contentAlerts';
import {
  addApprovedVideo,
  deleteApprovedVideo,
  saveContentAlertToFirestore,
  spendWalletMinutes,
} from '../lib/familyService';
import { formatReadableError } from '../lib/imageUtils';
import type {
  ApprovedVideo,
  FamilyDoc,
  ToolkitState,
  VideoCategory,
} from '../lib/types';
import { PinPadModal } from './PinPadModal';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../lib/companionContext';
import { COMPANION_UI, formatTemplate } from '../lib/companionI18n';

interface SafeVideoVaultViewProps {
  mode: 'student' | 'parent';
  family: FamilyDoc;
  actorUid: string;
  toolkit: ToolkitState;
  approvedVideos: ApprovedVideo[];
  pinOverrideActive: boolean;
  studyLockOverride?: boolean;
  onRequestPinOverride: () => void;
  onOpenPrayerPause?: () => void;
  onGoToDailyQuiz?: () => void;
  onGoToLibrary?: () => void;
}

interface UnifiedVideoItem {
  id: string;
  youtubeId: string;
  title: string;
  subtitle: string;
  category: VideoCategory;
  durationLabel: string;
  isParentCustom: boolean;
  isLocalOnly?: boolean;
}

export const SafeVideoVaultView: React.FC<SafeVideoVaultViewProps> = ({
  mode,
  family,
  actorUid,
  toolkit,
  approvedVideos,
  pinOverrideActive,
  studyLockOverride = false,
  onRequestPinOverride,
  onOpenPrayerPause,
  onGoToDailyQuiz,
  onGoToLibrary,
}) => {
  const { name: companionName, language: companionLang, isVaultPauseUnlocked } = useCompanion();
  const companionUi = COMPANION_UI[companionLang];
  const [categoryFilter, setCategoryFilter] = useState<'All' | VideoCategory>('All');
  const [activeVideo, setActiveVideo] = useState<UnifiedVideoItem | null>(null);
  const [secondsTicking, setSecondsTicking] = useState(60);
  const [endScreenShieldOn, setEndScreenShieldOn] = useState(false);

  // Parent Paste-Link Box
  const [linkInput, setLinkInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<VideoCategory>('Parent Approved');
  const [addingVideo, setAddingVideo] = useState(false);
  const [vaultMsg, setVaultMsg] = useState('');
  const [vaultError, setVaultError] = useState('');
  const [studentQuery, setStudentQuery] = useState('');
  const [checkingQuery, setCheckingQuery] = useState(false);
  const [blockedNotice, setBlockedNotice] = useState('');
  const [showAddPinModal, setShowAddPinModal] = useState(false);
  const [parentPasteUnlocked, setParentPasteUnlocked] = useState(
    mode === 'parent'
  );

  // Fallback local approved videos if added via PIN on a separate student Google account
  const localStorageKey = `hikmora_local_videos_${family.familyCode}`;
  const [localVideos, setLocalVideos] = useState<UnifiedVideoItem[]>(() => {
    try {
      const raw = localStorage.getItem(localStorageKey);
      return raw ? (JSON.parse(raw) as UnifiedVideoItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    setParentPasteUnlocked(mode === 'parent');
  }, [mode]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(localStorageKey);
      setLocalVideos(raw ? (JSON.parse(raw) as UnifiedVideoItem[]) : []);
    } catch {
      setLocalVideos([]);
    }
  }, [localStorageKey]);

  const targetCompleted =
    toolkit.dailyQuizCompleted || toolkit.dailyAdhkarCompleted;
  const isModuleLocked =
    mode === 'student' &&
    (toolkit.lockVideoVault || studyLockOverride) &&
    !targetCompleted &&
    !pinOverrideActive &&
    !(studyLockOverride && !toolkit.lockVideoVault && isVaultPauseUnlocked);

  const hasMinutesOrOverride =
    mode === 'parent' || toolkit.walletBalanceMinutes > 0 || pinOverrideActive;

  const allVideos = useMemo<UnifiedVideoItem[]>(() => {
    const customFromDb: UnifiedVideoItem[] = approvedVideos.map((v) => ({
      id: v.id,
      youtubeId: v.youtubeId,
      title: v.title,
      subtitle: 'Whitelisted by Parent',
      category: v.category,
      durationLabel: v.durationLabel || 'Approved',
      isParentCustom: true,
    }));

    const curated: UnifiedVideoItem[] = CURATED_SAFE_VIDEOS.map((c) => ({
      id: c.id,
      youtubeId: c.youtubeId,
      title: c.title,
      subtitle: `${c.channel} · ${c.gradeBand}`,
      category: c.category,
      durationLabel: c.durationLabel,
      isParentCustom: false,
    }));

    return [...customFromDb, ...localVideos, ...curated];
  }, [approvedVideos, localVideos]);

  const approvedYoutubeIds = useMemo(
    () => allVideos.map((v) => v.youtubeId),
    [allVideos]
  );

  const filteredVideos = useMemo(() => {
    const base =
      categoryFilter === 'All'
        ? allVideos
        : allVideos.filter((v) => v.category === categoryFilter);
    const q = studentQuery.trim().toLowerCase();
    if (!q || /^https?:\/\//i.test(q) || q.includes('youtube.') || q.includes('youtu.be')) {
      return base;
    }
    return base.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.subtitle.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q)
    );
  }, [allVideos, categoryFilter, studentQuery]);

  const familyRef = useRef(family);
  familyRef.current = family;
  const actorUidRef = useRef(actorUid);
  actorUidRef.current = actorUid;
  const walletBalanceRef = useRef(toolkit.walletBalanceMinutes);
  walletBalanceRef.current = toolkit.walletBalanceMinutes;
  const secondsRemainingRef = useRef(60);
  const inFlightSpendRef = useRef(false);

  // Live 60-second wallet deduction while Student watches a video
  useEffect(() => {
    if (!activeVideo || mode !== 'student' || pinOverrideActive) return;

    if (walletBalanceRef.current <= 0) {
      setActiveVideo(null);
      setVaultMsg(
        'Your Screen-Time Wallet reached 0 minutes. Complete a quiz or Adhkar target to earn +30 more minutes.'
      );
      return;
    }

    secondsRemainingRef.current = 60;
    setSecondsTicking(60);

    const timer = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (walletBalanceRef.current <= 0) {
        setActiveVideo(null);
        setVaultMsg(
          'Your Screen-Time Wallet reached 0 minutes. Complete a quiz or Adhkar target to earn +30 more minutes.'
        );
        return;
      }

      if (secondsRemainingRef.current <= 1) {
        secondsRemainingRef.current = 60;
        setSecondsTicking(60);
        if (!inFlightSpendRef.current) {
          inFlightSpendRef.current = true;
          void spendWalletMinutes(
            familyRef.current,
            actorUidRef.current,
            1,
            'Safe Video Vault'
          )
            .then((remaining) => {
              if (remaining <= 0) {
                setActiveVideo(null);
                setVaultMsg(
                  formatTemplate(companionUi.vaultRewardDone, { name: companionName })
                );
              }
            })
            .catch(() => {})
            .finally(() => {
              inFlightSpendRef.current = false;
            });
        }
      } else {
        secondsRemainingRef.current -= 1;
        setSecondsTicking(secondsRemainingRef.current);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [activeVideo, mode, pinOverrideActive]);

  const handleWhitelistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setVaultError('');
    setVaultMsg('');

    const ytId = extractYouTubeVideoId(linkInput);
    if (!ytId) {
      setVaultError(
        'Please paste a valid YouTube link (e.g. youtube.com/watch?v=... or youtu.be/...).'
      );
      return;
    }

    const safeTitle = titleInput.trim() || 'Parent-Approved Educational Video';
    setAddingVideo(true);
    try {
      if (actorUid === family.parentUid) {
        await addApprovedVideo(family, actorUid, {
          youtubeId: ytId,
          title: safeTitle,
          category: categoryInput,
          durationLabel: 'Parent Pick',
        });
      } else {
        const nextLocal: UnifiedVideoItem[] = [
          {
            id: `local_${Date.now()}`,
            youtubeId: ytId,
            title: safeTitle,
            subtitle: 'Whitelisted by Parent PIN',
            category: categoryInput,
            durationLabel: 'Parent Pick',
            isParentCustom: true,
            isLocalOnly: true,
          },
          ...localVideos,
        ];
        setLocalVideos(nextLocal);
        localStorage.setItem(localStorageKey, JSON.stringify(nextLocal));
      }
      setLinkInput('');
      setTitleInput('');
      setVaultMsg(`Added "${safeTitle}" to Safe Video Vault.`);
    } catch (err) {
      setVaultError(formatReadableError(err, 'Could not whitelist YouTube video.'));
    } finally {
      setAddingVideo(false);
    }
  };

  const handleRemoveVideo = async (item: UnifiedVideoItem) => {
    if (item.isLocalOnly) {
      const updated = localVideos.filter((v) => v.id !== item.id);
      setLocalVideos(updated);
      localStorage.setItem(localStorageKey, JSON.stringify(updated));
      return;
    }
    try {
      await deleteApprovedVideo(family.familyCode, item.id);
    } catch (err) {
      setVaultError(formatReadableError(err, 'Could not remove video.'));
    }
  };

  const handleStudentContentCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = studentQuery.trim();
    setBlockedNotice('');
    setVaultError('');
    setVaultMsg('');
    if (!raw) return;

    setCheckingQuery(true);
    try {
      const verdict = await evaluateContentGuard({
        queryOrUrl: raw,
        context: 'Safe Video Vault',
        approvedYoutubeIds,
        studentClass: family.studentClass || 'Class 8',
      });

      if (!verdict.approved && verdict.alertType !== 'safe') {
        setActiveVideo(null);
        setBlockedNotice(BLOCKED_VIDEO_CALM_MESSAGE);
        const alertObj = createContentAlertObject({
          family,
          actorUid,
          alertType: verdict.alertType,
          queryOrTitle: raw,
          source: 'Safe Video Vault',
          reason: verdict.reason,
        });
        saveLocalContentAlert(family.familyCode, alertObj);
        triggerBrowserAlertNotification(
          alertObj,
          family.parentLanguage || 'en'
        );
        await saveContentAlertToFirestore(family, actorUid, alertObj);
        return;
      }

      const ytId = extractYouTubeVideoId(raw);
      if (ytId) {
        const matched = allVideos.find((v) => v.youtubeId === ytId);
        if (matched && hasMinutesOrOverride) {
          setSecondsTicking(60);
          setEndScreenShieldOn(false);
          setActiveVideo(matched);
          setVaultMsg(`Opened approved study video: "${matched.title}".`);
          return;
        }
      }

      const matchesCount = allVideos.filter(
        (v) =>
          v.title.toLowerCase().includes(raw.toLowerCase()) ||
          v.subtitle.toLowerCase().includes(raw.toLowerCase()) ||
          v.category.toLowerCase().includes(raw.toLowerCase())
      ).length;
      if (matchesCount === 0) {
        setVaultMsg(
          'No matching video found in your approved Safe Video Vault. Ask your parent to whitelist an educational link.'
        );
      }
    } finally {
      setCheckingQuery(false);
    }
  };

  if (isModuleLocked) {
    return (
      <section className="qalbi-sand-card rounded-3xl p-8 text-center max-w-2xl mx-auto space-y-5">
        <CompanionAvatar
          mood="resting"
          name={companionName}
          className="w-24 h-24 rounded-2xl mx-auto border border-amber-700/20 shadow-sm"
        />
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#D97706] dark:text-[#F59E0B]">
            {companionName} · Study Lock
          </p>
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-[#F8FAFC]">
            {companionUi.vaultLockedTitle}
          </h2>
          <p className="text-sm text-stone-600 dark:text-emerald-100/85 max-w-md mx-auto leading-relaxed">
            {formatTemplate(companionUi.vaultLockedBody, { name: companionName })}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          {onOpenPrayerPause && !toolkit.lockVideoVault && (
            <button
              type="button"
              onClick={onOpenPrayerPause}
              className="px-5 py-3 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              {companionUi.vaultUnlockPause}
            </button>
          )}
          {onGoToDailyQuiz && (
            <button
              type="button"
              onClick={onGoToDailyQuiz}
              className="px-5 py-3 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              Take 10-Min Practice Quiz (+30m)
            </button>
          )}
          {onGoToLibrary && (
            <button
              type="button"
              onClick={onGoToLibrary}
              className="px-5 py-3 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-[#042F2E] dark:border dark:border-[#F59E0B]/35 text-amber-950 dark:text-[#F59E0B] text-xs sm:text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              Open Maktabat al-Hikmah (+30m)
            </button>
          )}
        </div>

        <div className="pt-3 border-t border-stone-100 dark:border-emerald-800/80">
          <button
            type="button"
            onClick={onRequestPinOverride}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706] dark:text-[#F59E0B] hover:underline cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Parent PIN Manual Override
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Wallet Countdown Banner */}
      <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
              Distraction-Free · Zero External Recommendations
            </p>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
              Parent-Approved Safe Video Vault
            </h2>
            <p className="text-xs text-slate-600 dark:text-emerald-100/80 mt-1">
              Curated Classes 6–12 STEM lessons, Islamic stories, and parent-whitelisted
              videos embedded safely via privacy-enhanced player.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {mode === 'student' && (
              <div className="px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 flex items-center gap-2.5">
                <Coins className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
                <div className="text-left">
                  <p className="text-[10px] font-medium text-slate-500 dark:text-emerald-200/75">
                    Wallet Balance
                  </p>
                  <p className="font-mono text-sm font-bold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
                    {toolkit.walletBalanceMinutes} min
                    {activeVideo && !pinOverrideActive
                      ? ` · -1m in ${secondsTicking}s`
                      : ''}
                  </p>
                </div>
              </div>
            )}

            {mode === 'student' && !parentPasteUnlocked && (
              <button
                type="button"
                onClick={() => setShowAddPinModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-stone-100 dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] min-h-[42px] cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                Parent Add Link (PIN)
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'STEM', 'Islamic Story', 'Parent Approved'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors min-h-[36px] cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                    : 'bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/20 text-slate-700 dark:text-emerald-100'
                }`}
              >
                {cat}
              </button>
            )
          )}
        </div>

        {/* Student Safe Search & URL Guard Bar */}
        {mode === 'student' && (
          <form
            onSubmit={(e) => void handleStudentContentCheck(e)}
            className="p-3.5 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentQuery}
                onChange={(e) => {
                  setStudentQuery(e.target.value);
                  if (blockedNotice) setBlockedNotice('');
                }}
                placeholder="Search approved study topics or paste a video link..."
                aria-label="Search approved study topics or check video link"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
            </div>
            <div className="flex items-center gap-2">
              {studentQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setStudentQuery('');
                    setBlockedNotice('');
                    setVaultMsg('');
                  }}
                  className="px-3 py-2.5 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-700 text-xs font-semibold text-slate-600 dark:text-emerald-100 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                disabled={checkingQuery || !studentQuery.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[40px] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {checkingQuery ? 'Checking...' : 'Check & Search'}
              </button>
            </div>
          </form>
        )}

        {blockedNotice && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-[#F59E0B]/45 flex items-start gap-3 text-amber-950 dark:text-amber-100"
          >
            <ShieldAlert className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-semibold">
                {blockedNotice}
              </p>
              <p className="text-[11px] text-amber-800 dark:text-amber-200/80">
                Choose a curated STEM or Islamic Story lesson below, or ask your parent to approve a link.
              </p>
            </div>
          </div>
        )}

        {/* Parent Paste-Link Whitelist Box */}
        {parentPasteUnlocked && (
          <form
            onSubmit={(e) => void handleWhitelistSubmit(e)}
            className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/30 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Paste Approved YouTube Link
              </label>
              <div className="relative">
                <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={linkInput}
                  onChange={(e) => setLinkInput(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46]"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Video Title
              </label>
              <input
                type="text"
                maxLength={120}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="e.g. Quadratic Equations"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46]"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Category
              </label>
              <select
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value as VideoCategory)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs text-slate-900 dark:text-[#F8FAFC]"
              >
                <option value="Parent Approved">Parent Approved</option>
                <option value="STEM">STEM</option>
                <option value="Islamic Story">Islamic Story</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={addingVideo}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[40px] cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {addingVideo ? 'Adding...' : 'Whitelist'}
              </button>
            </div>
          </form>
        )}

        {vaultError && (
          <p className="text-xs font-medium text-red-700 dark:text-red-300">
            {vaultError}
          </p>
        )}
        {vaultMsg && (
          <p className="text-xs font-medium text-[#065F46] dark:text-[#F59E0B]">
            {vaultMsg}
          </p>
        )}

        {/* Active Distraction-Free Player with Click-Out Shields */}
        {activeVideo && (
          <div className="rounded-3xl overflow-hidden border-2 border-[#065F46] dark:border-[#F59E0B] bg-slate-950 text-white shadow-lg">
            <div className="px-4 py-3 bg-[#065F46] dark:bg-[#042F2E] flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-amber-300">
                  {activeVideo.category} · Safe Embedded Player
                </p>
                <h3 className="text-sm font-semibold text-white truncate">
                  {activeVideo.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setEndScreenShieldOn((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-amber-300" />
                  {endScreenShieldOn ? 'Resume View' : 'End-Screen Shield'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveVideo(null);
                    setEndScreenShieldOn(false);
                  }}
                  aria-label="Close video player"
                  className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative aspect-video bg-black">
              <iframe
                title={activeVideo.title}
                src={`https://www.youtube-nocookie.com/embed/${activeVideo.youtubeId}?rel=0&iv_load_policy=3&modestbranding=1`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                sandbox="allow-scripts allow-same-origin allow-presentation"
                className="w-full h-full border-0"
              />

              {/* Top Click-Out Shield covering YouTube channel title, share, and Watch Later links */}
              <div
                aria-hidden="true"
                className="absolute top-0 left-0 right-0 h-14 bg-gradient-to-b from-black/75 to-transparent pointer-events-auto"
              />

              {/* Bottom-Right YouTube Logo Click-Out Shield */}
              <div
                aria-hidden="true"
                className="absolute bottom-1 right-12 w-24 h-10 bg-transparent pointer-events-auto"
              />

              {/* End-Screen Recommendation Click-Out Shield */}
              {endScreenShieldOn && (
                <div className="absolute inset-0 bg-[#042F2E]/95 flex flex-col items-center justify-center p-6 text-center space-y-3 z-10">
                  <CheckCircle2 className="w-10 h-10 text-[#F59E0B]" />
                  <h4 className="font-display text-xl font-semibold text-white">
                    Safe Player Shield Active
                  </h4>
                  <p className="text-xs text-emerald-100 max-w-sm">
                    External YouTube end-screen recommendations are hidden so focus stays
                    protected inside Qalbi OS.
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setEndScreenShieldOn(false)}
                      className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer"
                    >
                      Back to Video
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveVideo(null);
                        setEndScreenShieldOn(false);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#F59E0B] text-slate-950 text-xs font-semibold cursor-pointer"
                    >
                      Choose Another Safe Video
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Video Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredVideos.map((video) => {
            const isPlayingThis = activeVideo?.id === video.id;
            return (
              <article
                key={video.id}
                className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors ${
                  isPlayingThis
                    ? 'bg-emerald-50/70 dark:bg-[#042F2E] border-[#065F46] dark:border-[#F59E0B]'
                    : 'bg-[#FAF8F5] dark:bg-[#042F2E] border-stone-200 dark:border-[#F59E0B]/20'
                }`}
              >
                <div>
                  <div className="relative aspect-video bg-emerald-950 overflow-hidden">
                    <img
                      src={`https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`}
                      alt={video.title}
                      loading="lazy"
                      className="w-full h-full object-cover opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex items-end justify-between p-3">
                      <span className="text-[11px] font-semibold text-amber-300">
                        {video.category} · {video.durationLabel}
                      </span>
                      <Youtube className="w-4 h-4 text-white/90" />
                    </div>
                  </div>
                  <div className="p-4 space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] line-clamp-2">
                      {video.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-emerald-200/75">
                      {video.subtitle}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!hasMinutesOrOverride}
                    onClick={() => {
                      setSecondsTicking(60);
                      setEndScreenShieldOn(false);
                      setActiveVideo(video);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[40px] disabled:opacity-45 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {hasMinutesOrOverride ? 'Watch Safely' : '0m Balance'}
                  </button>

                  {video.isParentCustom && parentPasteUnlocked && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveVideo(video)}
                      aria-label="Remove parent video"
                      className="w-10 h-10 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-800 text-slate-500 hover:text-red-600 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {showAddPinModal && (
        <PinPadModal
          title="Parent Video Whitelist"
          subtitle="Enter 4-digit Parent PIN to paste an approved YouTube link"
          familyCode={family.familyCode}
          pinHash={family.pinHash}
          onCancel={() => setShowAddPinModal(false)}
          onSuccess={() => {
            setParentPasteUnlocked(true);
            setShowAddPinModal(false);
          }}
        />
      )}
    </div>
  );
};
