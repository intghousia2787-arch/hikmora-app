import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Lock,
  MapPin,
  MessageSquare,
  Moon,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Square,
  Store,
  UserPlus,
  Volume2,
  VolumeX,
  Youtube,
} from 'lucide-react';
import {
  acknowledgeHomeworkVoiceNotif,
  manualUnlockHomework,
  resolveSosEmergency,
  updateParentLanguage,
  updateParentStudentDetails,
} from '../lib/familyService';
import { formatReadableError, parseApiJson } from '../lib/imageUtils';
import { LANGUAGE_OPTIONS, PARENT_TRANSLATIONS } from '../lib/i18n';
import { getTodayDateKey } from '../lib/prayerUtils';
import {
  getParentVoiceLabel,
  getSavedParentVoice,
  PARENT_VOICE_OPTIONS,
  playAudioPayload,
  preparePlayableAudio,
  saveParentVoice,
  speakNaturalBrowserVoice,
  stopAllBrowserSpeech,
  type ActiveAudioHandle,
  type ParentVoiceId,
} from '../lib/speechAudio';
import {
  CONTENT_ALERTS_UPDATED_EVENT,
  loadLocalContentAlerts,
  mergeContentAlerts,
  triggerBrowserAlertNotification,
} from '../lib/contentAlerts';
import {
  STUDENT_CLASSES,
  type ApprovedVideo,
  type EngagementState,
  type ExamPlan,
  type FamilyDoc,
  type FamilyEvent,
  type ParentContentAlert,
  type SafePlace,
  type ScheduleItem,
  type StudentClassOption,
  type SupportedLanguage,
  type TeachBackNote,
  type ToolkitState,
} from '../lib/types';
import { BazaarTrustView } from './BazaarTrustView';
import { CompanionProfileCard } from './CompanionProfileCard';
import { ExamPlannerSection } from './ExamPlannerSection';
import { FamilyBarakahBoard } from './FamilyBarakahBoard';
import { FocusPresetsCard } from './FocusPresetsCard';
import { QalamStarWatermark } from './HikmoraBrandMarks';
import { useCompanion } from '../lib/companionContext';
import { GREETINGS, getDaySlot, normalizeCompanionLang } from '../lib/companionI18n';
import { IslamicLibraryView } from './IslamicLibraryView';
import { LiveVoiceAssistantModal } from './LiveVoiceAssistantModal';
import {
  ParentAlertsBellButton,
  ParentAlertsCenter,
} from './ParentAlertsCenter';
import { ParentCoachChatModal } from './ParentCoachChatModal';
import { ParentEngagementHub } from './ParentEngagementHub';
import {
  PWAInstallButton,
  StoreReadinessButton,
} from './PWAInstallControls';
import { ParentHomeworkCard } from './ParentHomeworkCard';
import { ParentLocationMap } from './ParentLocationMap';
import { PinPadModal } from './PinPadModal';
import { SafeVideoVaultView } from './SafeVideoVaultView';
import { ScreenTimeWalletCard } from './ScreenTimeWalletCard';
import { SundayReportCard } from './SundayReportCard';
import { TutorialVideoHeaderLink } from './TutorialVideoModal';
import { ThemeToggleButton } from '../lib/theme';

interface ParentDashboardProps {
  family: FamilyDoc;
  actorUid: string;
  events: FamilyEvent[];
  teachBackNotes: TeachBackNote[];
  schedules: ScheduleItem[];
  safePlaces: SafePlace[];
  engagement: EngagementState | null;
  toolkit: ToolkitState;
  approvedVideos: ApprovedVideo[];
  examPlans: ExamPlan[];
  contentAlerts: ParentContentAlert[];
  mapsApiKey: string;
  initialTab?: 'hub' | 'videos' | 'exams' | 'library' | 'map' | 'bazaar';
  embeddedInHub?: boolean;
  onSwitchToStudentMode: () => void;
  onSignOut: () => void;
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  family,
  actorUid,
  events,
  teachBackNotes,
  schedules,
  safePlaces,
  engagement,
  toolkit,
  approvedVideos,
  examPlans,
  contentAlerts,
  mapsApiKey,
  initialTab = 'hub',
  embeddedInHub = false,
  onSwitchToStudentMode,
  onSignOut,
}) => {
  // Always require 4-digit Parent PIN on open or resume
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'hub' | 'videos' | 'exams' | 'library' | 'map' | 'bazaar'
  >(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [localAlerts, setLocalAlerts] = useState<ParentContentAlert[]>(() =>
    loadLocalContentAlerts(family.familyCode)
  );
  const seenUnreadAlertIdsRef = useRef<Set<string>>(
    new Set(
      loadLocalContentAlerts(family.familyCode)
        .filter((a) => a.status === 'unread')
        .map((a) => a.id)
    )
  );
  const [copiedCode, setCopiedCode] = useState(false);
  const [pendingPinAction, setPendingPinAction] = useState<(() => void) | null>(
    null
  );

  // Voice Summary Player state
  const [voiceState, setVoiceState] = useState<'idle' | 'loading' | 'playing'>(
    'idle'
  );
  const [selectedVoice, setSelectedVoice] = useState<ParentVoiceId>(() =>
    getSavedParentVoice()
  );
  const [lastTranscript, setLastTranscript] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');
  const activeAudioRef = useRef<ActiveAudioHandle | null>(null);
  const voiceCacheRef = useRef<
    Map<string, { transcript: string; audioBase64: string; mimeType: string }>
  >(new Map());
  const voicePlaySeqRef = useRef(0);

  // SOS Alarm sound (Web Audio API synthesizer)
  const [alarmMuted, setAlarmMuted] = useState(false);
  const alarmIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Manual Unlock PIN modal for Homework Gate & AI Companion modals
  const [showManualUnlockPin, setShowManualUnlockPin] = useState(false);
  const [showLiveVoice, setShowLiveVoice] = useState(false);
  const [showCoachChat, setShowCoachChat] = useState(false);

  // Quick Student Profile editor (for shared-device testing or updating phone)
  const [showStudentEditor, setShowStudentEditor] = useState(false);
  const [editStudentName, setEditStudentName] = useState(
    family.studentName || ''
  );
  const [editStudentClass, setEditStudentClass] = useState<StudentClassOption>(
    family.studentClass || 'Class 8'
  );
  const [editStudentCity, setEditStudentCity] = useState(
    family.studentCity || 'Hyderabad'
  );
  const [editStudentPhone, setEditStudentPhone] = useState(
    family.studentPhone || ''
  );
  const [savingStudent, setSavingStudent] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!showStudentEditor) {
      setEditStudentName(family.studentName || '');
      setEditStudentClass(family.studentClass || 'Class 8');
      setEditStudentCity(family.studentCity || 'Hyderabad');
      setEditStudentPhone(family.studentPhone || '');
    }
  }, [
    family.studentName,
    family.studentClass,
    family.studentCity,
    family.studentPhone,
    showStudentEditor,
  ]);

  const lang: SupportedLanguage = family.parentLanguage || 'en';
  const copy = PARENT_TRANSLATIONS[lang] || PARENT_TRANSLATIONS.en;

  const refreshLocalAlerts = useCallback(() => {
    setLocalAlerts(loadLocalContentAlerts(family.familyCode));
  }, [family.familyCode]);

  useEffect(() => {
    refreshLocalAlerts();
    const onUpdated = () => refreshLocalAlerts();
    window.addEventListener(CONTENT_ALERTS_UPDATED_EVENT, onUpdated);
    window.addEventListener('storage', onUpdated);
    return () => {
      window.removeEventListener(CONTENT_ALERTS_UPDATED_EVENT, onUpdated);
      window.removeEventListener('storage', onUpdated);
    };
  }, [refreshLocalAlerts]);

  const mergedAlerts = React.useMemo(
    () => mergeContentAlerts(localAlerts, contentAlerts),
    [localAlerts, contentAlerts]
  );
  const unreadAlertsCount = mergedAlerts.filter(
    (a) => a.status === 'unread'
  ).length;

  useEffect(() => {
    for (const alert of mergedAlerts) {
      if (alert.status === 'unread' && !seenUnreadAlertIdsRef.current.has(alert.id)) {
        seenUnreadAlertIdsRef.current.add(alert.id);
        if (isUnlocked) {
          triggerBrowserAlertNotification(alert, lang);
        }
      }
    }
  }, [isUnlocked, lang, mergedAlerts]);

  const handleOpenAlertsCenter = useCallback(() => {
    setActiveTab('hub');
    setTimeout(() => {
      document
        .getElementById('parent-alerts-center')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }, []);

  const isNewDay = family.todayDateKey !== getTodayDateKey();
  const studyMinutesToday = isNewDay ? 0 : family.studyMinutesToday;
  const prayersCompletedToday = isNewDay ? 0 : family.prayersCompletedToday;
  const isRedAlert = family.safetyStatus === 'RED_ALERT';

  const stopSpeaking = useCallback(() => {
    voicePlaySeqRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.stop();
      activeAudioRef.current = null;
    }
    stopAllBrowserSpeech();
    setVoiceState('idle');
  }, []);

  useEffect(() => {
    return () => {
      stopSpeaking();
      audioCtxRef.current?.close().catch(() => {});
      audioCtxRef.current = null;
    };
  }, [stopSpeaking]);

  // Re-lock Parent Mode whenever the browser tab is hidden and resumed
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setIsUnlocked(false);
        stopSpeaking();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [stopSpeaking]);

  // Synthesize gentle urgent alarm chime while RED_ALERT is active
  useEffect(() => {
    if (!isUnlocked || !isRedAlert || alarmMuted) {
      if (alarmIntervalRef.current) {
        clearInterval(alarmIntervalRef.current);
        alarmIntervalRef.current = null;
      }
      return;
    }

    const playTone = () => {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.18, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.45);
      } catch {
        // Browser autoplay policy may require gesture first
      }
    };

    playTone();
    alarmIntervalRef.current = setInterval(playTone, 2200);
    return () => {
      if (alarmIntervalRef.current) {
        clearInterval(alarmIntervalRef.current);
        alarmIntervalRef.current = null;
      }
    };
  }, [isUnlocked, isRedAlert, alarmMuted]);

  const speakWithWebSpeech = useCallback(
    (text: string, locale: string, voiceId: ParentVoiceId, notice?: string) => {
      if (notice) setVoiceNotice(notice);
      void speakNaturalBrowserVoice({
        text,
        locale,
        voiceId,
        onStart: () => setVoiceState('playing'),
        onEnd: () => setVoiceState('idle'),
        onError: () => setVoiceState('idle'),
      });
    },
    []
  );

  const handleVoiceChange = useCallback(
    (nextVoice: ParentVoiceId) => {
      stopSpeaking();
      setSelectedVoice(nextVoice);
      saveParentVoice(nextVoice);
      setVoiceNotice(
        `Voice switched to ${getParentVoiceLabel(nextVoice)}. Tap Play or Test to hear it.`
      );
    },
    [stopSpeaking]
  );

  const previewVoice = useCallback(
    async (voiceOverride?: ParentVoiceId) => {
      const targetVoice = voiceOverride || selectedVoice;
      if (voiceState === 'playing' || voiceState === 'loading') {
        stopSpeaking();
        return;
      }

      const unlockedAudio = preparePlayableAudio();
      const seq = ++voicePlaySeqRef.current;
      setVoiceNotice('');
      setVoiceState('loading');

      const sampleByLang: Record<SupportedLanguage, string> = {
        en: 'Assalamu Alaikum! This is your Qalbi OS voice summary preview.',
        ur: 'السلام علیکم! یہ آپ کے قلبی او ایس وائس خلاصے کا نمونہ ہے۔',
        hi: 'अस्सलामु अलैकुम! यह आपके क़ल्बी ओएस वॉयस सारांश का नमूना है।',
        te: 'అస్సలాము అలైకుమ్! ఇది మీ కల్బీ ఓఎస్ వాయిస్ సారాంశం నమూనా.',
      };
      const sampleText = sampleByLang[lang] || sampleByLang.en;
      const cacheKey = `preview:${lang}:${targetVoice}`;

      const startPreviewPlayback = async (
        audioBase64: string,
        mimeType?: string | null
      ) => {
        if (voicePlaySeqRef.current !== seq) return;
        const handle = await playAudioPayload({
          unlockedAudio,
          audioBase64,
          mimeType,
          onPlay: () => {
            if (voicePlaySeqRef.current === seq) setVoiceState('playing');
          },
          onEnded: () => {
            if (voicePlaySeqRef.current === seq) {
              activeAudioRef.current = null;
              setVoiceState('idle');
            }
          },
          onError: () => {
            if (voicePlaySeqRef.current !== seq) return;
            activeAudioRef.current = null;
            speakWithWebSpeech(
              sampleText,
              copy.speechLocale,
              targetVoice,
              'Using natural browser voice fallback.'
            );
          },
        });
        if (voicePlaySeqRef.current === seq) {
          activeAudioRef.current = handle;
        } else {
          handle.stop();
        }
      };

      const cached = voiceCacheRef.current.get(cacheKey);
      if (cached) {
        await startPreviewPlayback(cached.audioBase64, cached.mimeType);
        return;
      }

      try {
        const res = await fetch('/api/voice/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: sampleText,
            language: lang,
            voiceName: targetVoice,
            kind: 'preview',
          }),
        });
        const data = await parseApiJson<{
          audioBase64?: string | null;
          mimeType?: string | null;
          ttsError?: string | null;
        }>(res, 'Voice preview unavailable right now.');
        if (voicePlaySeqRef.current !== seq) return;

        if (data.audioBase64) {
          voiceCacheRef.current.set(cacheKey, {
            transcript: sampleText,
            audioBase64: data.audioBase64,
            mimeType: data.mimeType || 'audio/wav',
          });
          await startPreviewPlayback(data.audioBase64, data.mimeType);
        } else {
          speakWithWebSpeech(
            sampleText,
            copy.speechLocale,
            targetVoice,
            data.ttsError || 'Switched to calm device voice.'
          );
        }
      } catch {
        if (voicePlaySeqRef.current !== seq) return;
        speakWithWebSpeech(
          sampleText,
          copy.speechLocale,
          targetVoice,
          'Network busy — speaking with calm device voice.'
        );
      }
    },
    [copy.speechLocale, lang, selectedVoice, speakWithWebSpeech, stopSpeaking, voiceState]
  );

  const playVoiceAnnouncement = useCallback(
    async (mode: 'daily' | 'quiz_passed', voiceOverride?: ParentVoiceId) => {
      const targetVoice = voiceOverride || selectedVoice;
      if (voiceState === 'playing' || voiceState === 'loading') {
        stopSpeaking();
        return;
      }

      // Unlock HTMLAudioElement synchronously inside user gesture before any await
      const unlockedAudio = preparePlayableAudio();
      const seq = ++voicePlaySeqRef.current;
      setVoiceNotice('');
      setVoiceState('loading');

      const fallbackText =
        mode === 'quiz_passed'
          ? `Assalamu Alaikum! ${family.studentName || 'Your child'} passed today's homework quiz with ${Math.max(0, family.homeworkLastScore)}% and unlocked free time.`
          : `Assalamu Alaikum! Today ${family.studentName || 'your child'} studied for ${studyMinutesToday} minutes and completed ${prayersCompletedToday} out of 5 prayers.`;

      const cacheKey = `${mode}:${lang}:${targetVoice}:${studyMinutesToday}:${prayersCompletedToday}:${family.safetyStatus}:${family.homeworkStatus}:${family.homeworkLastScore}`;

      const startWavPlayback = async (
        audioBase64: string,
        mimeType: string | null | undefined,
        transcript: string
      ) => {
        if (voicePlaySeqRef.current !== seq) return;
        const handle = await playAudioPayload({
          unlockedAudio,
          audioBase64,
          mimeType,
          onPlay: () => {
            if (voicePlaySeqRef.current === seq) {
              setVoiceState('playing');
            }
          },
          onEnded: () => {
            if (voicePlaySeqRef.current === seq) {
              activeAudioRef.current = null;
              setVoiceState('idle');
            }
          },
          onError: () => {
            if (voicePlaySeqRef.current !== seq) return;
            activeAudioRef.current = null;
            speakWithWebSpeech(
              transcript || fallbackText,
              copy.speechLocale,
              targetVoice,
              'Using natural browser voice fallback.'
            );
          },
        });
        if (voicePlaySeqRef.current === seq) {
          activeAudioRef.current = handle;
        } else {
          handle.stop();
        }
      };

      const cached = voiceCacheRef.current.get(cacheKey);
      if (cached) {
        setLastTranscript(cached.transcript);
        if (mode === 'quiz_passed' && family.homeworkVoiceNotifPending) {
          void acknowledgeHomeworkVoiceNotif(family);
        }
        await startWavPlayback(
          cached.audioBase64,
          cached.mimeType,
          cached.transcript
        );
        return;
      }

      try {
        const latestPrayer =
          family.prayersLoggedNames?.[family.prayersLoggedNames.length - 1] ||
          '';

        const res = await fetch('/api/voice/summary', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            language: lang,
            voiceName: targetVoice,
            parentName: family.parentName,
            studentName: family.studentName || 'your child',
            studyMinutes: studyMinutesToday,
            prayersCompleted: prayersCompletedToday,
            safetyStatus: family.safetyStatus,
            latestPrayer,
            quizScore: Math.max(0, family.homeworkLastScore),
            homeworkStatus: family.homeworkStatus,
          }),
        });

        const data = await parseApiJson<{
          transcript?: string;
          audioBase64?: string | null;
          mimeType?: string | null;
          ttsError?: string | null;
        }>(res, 'Voice summary unavailable right now.');

        if (voicePlaySeqRef.current !== seq) return;

        const transcript = data.transcript || fallbackText;
        setLastTranscript(transcript);

        if (mode === 'quiz_passed' && family.homeworkVoiceNotifPending) {
          void acknowledgeHomeworkVoiceNotif(family);
        }

        if (data.audioBase64) {
          if (voiceCacheRef.current.size >= 24) {
            const firstKey = voiceCacheRef.current.keys().next().value;
            if (firstKey) voiceCacheRef.current.delete(firstKey);
          }
          voiceCacheRef.current.set(cacheKey, {
            transcript,
            audioBase64: data.audioBase64,
            mimeType: data.mimeType || 'audio/wav',
          });
          await startWavPlayback(data.audioBase64, data.mimeType, transcript);
        } else {
          speakWithWebSpeech(
            transcript,
            copy.speechLocale,
            targetVoice,
            data.ttsError || 'Switched to calm device voice.'
          );
        }
      } catch {
        if (voicePlaySeqRef.current !== seq) return;
        setLastTranscript((prev) => prev || fallbackText);
        speakWithWebSpeech(
          fallbackText,
          copy.speechLocale,
          targetVoice,
          'Network busy — speaking with calm device voice.'
        );
      }
    },
    [
      copy.speechLocale,
      family,
      lang,
      prayersCompletedToday,
      selectedVoice,
      speakWithWebSpeech,
      stopSpeaking,
      studyMinutesToday,
      voiceState,
    ]
  );

  const { language: companionLang, setLanguage: setCompanionLanguage } = useCompanion();
  const parentGreeting = GREETINGS[companionLang][getDaySlot()];

  const handleLanguageChange = async (nextLang: SupportedLanguage) => {
    stopSpeaking();
    setActionError('');
    setCompanionLanguage(normalizeCompanionLang(nextLang));
    try {
      await updateParentLanguage(family.familyCode, actorUid, nextLang);
    } catch (err) {
      setActionError(formatReadableError(err, 'Unable to update language preference.'));
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(family.familyCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveStudentProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingStudent(true);
    setActionError('');
    try {
      await updateParentStudentDetails(family.familyCode, {
        studentName: editStudentName,
        studentClass: editStudentClass,
        studentCity: editStudentCity,
        studentPhone: editStudentPhone,
      });
      setShowStudentEditor(false);
    } catch (err) {
      setActionError(formatReadableError(err, 'Could not save student details.'));
    } finally {
      setSavingStudent(false);
    }
  };

  // Full-Screen PIN Lock Screen before entering Parent Mode
  if (!isUnlocked) {
    return (
      <PinPadModal
        fullScreen
        dir={copy.dir}
        title={copy.pinPromptTitle}
        subtitle={copy.pinPromptSubtitle}
        familyCode={family.familyCode}
        pinHash={family.pinHash}
        onSuccess={() => setIsUnlocked(true)}
        onCancel={onSwitchToStudentMode}
      />
    );
  }

  return (
    <div dir={copy.dir} className="min-h-screen pb-24">
      {/* Main Top Header Banner: Deep Emerald Green (#065F46) + Warm Gold (#D97706) accent border + 8% Qalam-and-Star watermark */}
      <header
        className={`${
          embeddedInHub ? 'relative z-20' : 'sticky top-0 z-30 relative'
        } overflow-hidden bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm`}
      >
        <QalamStarWatermark className="hidden sm:block absolute right-4 top-1/2 -translate-y-1/2 w-40 h-24" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0">
              <span className="font-display text-xl font-semibold text-white whitespace-nowrap block leading-none">
                Qalbi OS
              </span>
              <span className="text-[10px] font-medium text-amber-300 tracking-wide whitespace-nowrap block mt-0.5">
                Wisdom for Excellence
              </span>
            </div>
            <span className="text-emerald-300/40" aria-hidden="true">
              /
            </span>
            <p className="text-sm sm:text-base font-semibold text-white truncate">
              {copy.greetingPrefix} {family.parentName}
            </p>
          </div>

          {/* 4-Language Quick Toggle */}
          <div
            dir="ltr"
            className="inline-flex items-center gap-1 p-1 bg-black/25 border border-white/15 rounded-xl max-w-full overflow-x-auto"
            role="group"
            aria-label="Language selector"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => void handleLanguageChange(opt.code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[36px] whitespace-nowrap cursor-pointer ${
                  lang === opt.code
                    ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 shadow-2xs'
                    : 'text-emerald-100 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Hub Controls */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <ParentAlertsBellButton
              compact
              unreadCount={unreadAlertsCount}
              onClick={handleOpenAlertsCenter}
            />
            <PWAInstallButton />
            <TutorialVideoHeaderLink />
            <ThemeToggleButton />
            <button
              type="button"
              onClick={onSwitchToStudentMode}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
            >
              {copy.switchStudentMode}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setIsUnlocked(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              {copy.lockParentMode}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Sub-Navigation Tabs + Pairing Code Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 rounded-2xl">
            <button
              type="button"
              onClick={() => setActiveTab('hub')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px] cursor-pointer ${
                activeTab === 'hub'
                  ? 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                  : 'text-slate-600 dark:text-emerald-100 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              {copy.overviewTab}
              {unreadAlertsCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold tabular-nums">
                  {unreadAlertsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('videos')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px] cursor-pointer ${
                activeTab === 'videos'
                  ? 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                  : 'text-slate-600 dark:text-emerald-100 hover:text-slate-900'
              }`}
            >
              <Youtube className="w-4 h-4" />
              Safe Video Vault
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('exams')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px] cursor-pointer ${
                activeTab === 'exams'
                  ? 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                  : 'text-slate-600 dark:text-emerald-100 hover:text-slate-900'
              }`}
            >
              <CalendarClock className="w-4 h-4" />
              Exam Planner
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px] cursor-pointer ${
                activeTab === 'library'
                  ? 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                  : 'text-slate-600 dark:text-emerald-100 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              Maktabat al-Hikmah
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('map')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px] cursor-pointer ${
                activeTab === 'map'
                  ? isRedAlert
                    ? 'bg-red-600 text-white'
                    : 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                  : 'text-slate-600 dark:text-emerald-100 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-4 h-4" />
              {copy.liveLocationTab}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bazaar')}
              className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors min-h-[44px] cursor-pointer ${
                activeTab === 'bazaar'
                  ? 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                  : 'text-slate-600 dark:text-emerald-100 hover:text-slate-900'
              }`}
            >
              <Store className="w-4 h-4" />
              BazaarTrust
            </button>
          </div>

          {/* Pairing Code & Student Quick Info */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-emerald-200">
            <span>{copy.pairingCodeLabel}:</span>
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/30 hover:border-[#065F46] dark:hover:border-[#F59E0B] font-mono font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums min-h-[40px]"
            >
              <span>{family.familyCode}</span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400 dark:text-emerald-200/70" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowStudentEditor((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#065F46] dark:text-[#F59E0B] hover:underline min-h-[40px]"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {family.studentName ? `Edit ${family.studentName}` : 'Set Student Info'}
            </button>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200 flex items-center justify-between gap-3"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError('')}
              className="underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Regional Quiz-Passed Voice Notification Banner */}
        {family.homeworkVoiceNotifPending &&
          family.homeworkStatus === 'UNLOCKED_PASSED' && (
            <div className="p-5 rounded-3xl bg-emerald-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-300">
                    MashaAllah · Homework Verified Notification
                  </p>
                  <p className="text-sm sm:text-base font-medium text-white mt-0.5">
                    {family.studentName || 'Your child'} passed today’s homework
                    quiz with {family.homeworkLastScore}% and unlocked free time!
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void playVoiceAnnouncement('quiz_passed')}
                className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold min-h-[46px]"
              >
                <Volume2 className="w-4 h-4" />
                Play Voice Notification ({copy.nativeLabel})
              </button>
            </div>
          )}

        {/* Inline Student Details Editor (Optional) */}
        {showStudentEditor && (
          <form
            onSubmit={handleSaveStudentProfile}
            className="bg-white dark:bg-[#064E3B] rounded-3xl border border-stone-200 dark:border-[#F59E0B]/30 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Student Name
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={editStudentName}
                onChange={(e) => setEditStudentName(e.target.value)}
                placeholder="Yusuf Ahmed"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-slate-900 dark:text-[#F8FAFC] text-sm focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Class
              </label>
              <select
                value={editStudentClass}
                onChange={(e) =>
                  setEditStudentClass(e.target.value as StudentClassOption)
                }
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 text-sm bg-white dark:bg-[#042F2E] text-slate-900 dark:text-[#F8FAFC]"
              >
                {STUDENT_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                City
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={editStudentCity}
                onChange={(e) => setEditStudentCity(e.target.value)}
                placeholder="Hyderabad"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-slate-900 dark:text-[#F8FAFC] text-sm focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Student Phone
              </label>
              <input
                type="tel"
                maxLength={24}
                value={editStudentPhone}
                onChange={(e) => setEditStudentPhone(e.target.value)}
                placeholder="+91 98765 00000"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-slate-900 dark:text-[#F8FAFC] text-sm focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
            </div>
            <button
              type="submit"
              disabled={savingStudent}
              className="py-2.5 px-4 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-sm font-semibold hover:bg-emerald-900 dark:hover:bg-amber-400 min-h-[44px]"
            >
              {savingStudent ? 'Saving...' : 'Save Student'}
            </button>
          </form>
        )}

        {activeTab === 'bazaar' ? (
          <BazaarTrustView embedded initialLanguage={lang} />
        ) : activeTab === 'library' ? (
          <IslamicLibraryView defaultLanguage={lang} />
        ) : activeTab === 'videos' ? (
          <SafeVideoVaultView
            mode="parent"
            family={family}
            actorUid={actorUid}
            toolkit={toolkit}
            approvedVideos={approvedVideos}
            pinOverrideActive={true}
            onRequestPinOverride={() => {}}
          />
        ) : activeTab === 'exams' ? (
          <ExamPlannerSection
            family={family}
            actorUid={actorUid}
            examPlans={examPlans}
          />
        ) : activeTab === 'map' ? (
          <ParentLocationMap
            family={family}
            actorUid={actorUid}
            safePlaces={safePlaces}
            mapsApiKey={mapsApiKey}
            copy={copy}
          />
        ) : (
          <div className="space-y-6">
            <p className="text-sm sm:text-base font-medium text-[#065F46] dark:text-amber-200 px-1">
              {parentGreeting}
            </p>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <CompanionProfileCard compact className="lg:col-span-6" />
              <FocusPresetsCard className="lg:col-span-6" />
            </div>
            {/* Hero 2-Column Core Hub: Traffic Light Safety Shield + Zero-Reading Voice Summary Player */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Traffic Light Safety Shield */}
              <section
                className={`lg:col-span-6 rounded-3xl border p-7 sm:p-8 flex flex-col justify-between transition-colors shadow-sm ${
                  isRedAlert
                    ? 'bg-red-700 text-white border-red-800'
                    : 'bg-white dark:bg-[#064E3B] text-slate-900 dark:text-[#F8FAFC] border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`text-xs font-semibold ${
                      isRedAlert ? 'text-amber-300' : 'text-[#065F46] dark:text-[#F59E0B]'
                    }`}
                  >
                    {family.studentName
                      ? `${family.studentName} · ${family.studentClass || 'Student'}`
                      : copy.awaitingStudent}
                  </span>
                  {isRedAlert && (
                    <button
                      type="button"
                      onClick={() => setAlarmMuted((m) => !m)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white min-h-[38px]"
                    >
                      {alarmMuted ? (
                        <>
                          <VolumeX className="w-4 h-4" />
                          {copy.unmuteAlarm}
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" />
                          {copy.muteAlarm}
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="py-6 text-center space-y-4">
                  <div
                    className={`w-28 h-28 rounded-full mx-auto flex items-center justify-center ${
                      isRedAlert
                        ? 'bg-red-500/40 ring-8 ring-red-400/30 animate-pulse'
                        : 'bg-emerald-50 dark:bg-[#042F2E] ring-8 ring-emerald-100/80 dark:ring-[#F59E0B]/25'
                    }`}
                  >
                    {isRedAlert ? (
                      <ShieldAlert className="w-14 h-14 text-white" />
                    ) : (
                      <ShieldCheck className="w-14 h-14 text-[#065F46] dark:text-[#F59E0B]" />
                    )}
                  </div>

                  <div>
                    <h1
                      className={`font-display text-2xl sm:text-3xl font-semibold [text-wrap:balance] ${
                        isRedAlert ? 'text-white' : 'text-[#065F46] dark:text-[#F8FAFC]'
                      }`}
                    >
                      {isRedAlert ? copy.alertTitle : copy.safeTitle}
                    </h1>
                    <p
                      className={`text-sm mt-2 max-w-sm mx-auto ${
                        isRedAlert ? 'text-red-100' : 'text-slate-600 dark:text-emerald-100/85'
                      }`}
                    >
                      {isRedAlert ? copy.alertSubtitle : copy.safeSubtitle}
                    </p>
                  </div>
                </div>

                {isRedAlert ? (
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('map')}
                      className="flex-1 py-3.5 px-5 rounded-2xl bg-white text-red-800 font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[48px]"
                    >
                      <MapPin className="w-4 h-4" />
                      {copy.liveLocationTab}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionError('');
                        void resolveSosEmergency(family, actorUid).catch((err) =>
                          setActionError(
                            formatReadableError(err, 'Could not resolve SOS alert.')
                          )
                        );
                      }}
                      className="flex-1 py-3.5 px-5 rounded-2xl bg-red-900 hover:bg-red-950 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[48px]"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {copy.resolveAlert}
                    </button>
                  </div>
                ) : (
                  <div className="pt-4 border-t border-stone-100 dark:border-emerald-800 flex items-center justify-between text-xs text-slate-500 dark:text-emerald-200/80">
                    <span>
                      {family.lastLocationUpdatedAt
                        ? `Last GPS: ${new Date(
                            family.lastLocationUpdatedAt
                          ).toLocaleTimeString()}`
                        : `City: ${family.studentCity || 'Not paired yet'}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('map')}
                      className="font-semibold text-[#065F46] dark:text-[#F59E0B] hover:underline"
                    >
                      {copy.liveLocationTab} →
                    </button>
                  </div>
                )}
              </section>

              {/* Zero-Reading Voice Summary Player */}
              <section className="lg:col-span-6 bg-[#065F46] islamic-lattice-emerald text-white rounded-3xl p-7 sm:p-8 flex flex-col items-center justify-between text-center shadow-sm">
                <div className="w-full flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-amber-300">
                    Zero-Reading Voice Hub · {copy.nativeLabel}
                  </p>
                  <div className="inline-flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-emerald-100">
                    <label className="inline-flex items-center gap-1.5">
                      <span>Voice:</span>
                      <select
                        aria-label="Select Voice Summary narrator"
                        value={selectedVoice}
                        onChange={(e) =>
                          handleVoiceChange(e.target.value as ParentVoiceId)
                        }
                        className="px-2.5 py-1 rounded-lg bg-black/25 border border-white/20 text-white text-xs font-semibold focus:outline-none focus:border-amber-300 cursor-pointer"
                      >
                        {PARENT_VOICE_OPTIONS.map((v) => (
                          <option
                            key={v.id}
                            value={v.id}
                            className="bg-[#064E3B] text-white"
                          >
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      disabled={voiceState === 'loading'}
                      onClick={() => void previewVoice(selectedVoice)}
                      className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {voiceState === 'playing' ? 'Stop' : 'Test'}
                    </button>
                  </div>
                </div>

                <div className="my-6 relative flex items-center justify-center">
                  {/* Animated Concentric Voice Waves when speaking */}
                  {voiceState === 'playing' && (
                    <>
                      <span className="absolute w-40 h-40 rounded-full border-2 border-amber-300/60 animate-voice-wave pointer-events-none" />
                      <span className="absolute w-40 h-40 rounded-full border-2 border-emerald-200/50 animate-voice-wave-delayed pointer-events-none" />
                    </>
                  )}

                  <button
                    type="button"
                    disabled={voiceState === 'loading'}
                    onClick={() => void playVoiceAnnouncement('daily')}
                    aria-label={copy.playSummary}
                    className="relative z-10 w-40 h-40 rounded-full bg-white text-[#065F46] hover:bg-emerald-50 active:scale-[0.97] shadow-xl flex flex-col items-center justify-center gap-2 px-4 transition-all focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300 cursor-pointer"
                  >
                    {voiceState === 'playing' ? (
                      <>
                        <div className="flex items-end gap-1 h-8">
                          <span className="w-1.5 h-full bg-[#D97706] rounded-full origin-bottom animate-eq-1" />
                          <span className="w-1.5 h-full bg-[#065F46] rounded-full origin-bottom animate-eq-2" />
                          <span className="w-1.5 h-full bg-[#D97706] rounded-full origin-bottom animate-eq-3" />
                          <span className="w-1.5 h-full bg-[#065F46] rounded-full origin-bottom animate-eq-4" />
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 mt-1">
                          <Square className="w-3 h-3 fill-current" />
                          Stop
                        </span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-11 h-11 text-[#065F46]" />
                        <span className="text-xs font-bold leading-tight text-center">
                          {voiceState === 'loading'
                            ? copy.loadingSummary
                            : copy.playSummary}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-3 max-w-md w-full">
                  <p className="text-xs text-emerald-100">{copy.voiceHint}</p>
                  {voiceNotice && (
                    <p className="text-[11px] text-amber-200 bg-black/20 border border-amber-300/30 rounded-xl px-3 py-1.5">
                      {voiceNotice}
                    </p>
                  )}
                  {lastTranscript && (
                    <p className="text-sm text-white bg-white/10 border border-white/15 rounded-2xl px-4 py-3 leading-relaxed">
                      &ldquo;{lastTranscript}&rdquo;
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        stopSpeaking();
                        setShowLiveVoice(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-semibold min-h-[38px]"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      Talk Live (Voice AI)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCoachChat(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold min-h-[38px]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Family Coach Chat
                    </button>
                  </div>
                </div>
              </section>
            </div>

            {/* Two Large Visual Stat Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 sm:p-7 shadow-sm flex items-center justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-slate-600 dark:text-emerald-200/80">
                    {copy.studyMinutesLabel}
                  </p>
                  <p className="font-mono text-5xl font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
                    {studyMinutesToday}
                    <span className="text-lg font-sans font-medium text-slate-400 dark:text-emerald-200/70 ml-1.5">
                      min
                    </span>
                  </p>
                  <div className="w-44 h-2 rounded-full bg-stone-100 dark:bg-[#042F2E] overflow-hidden">
                    <div
                      className="h-full bg-[#065F46] dark:bg-[#F59E0B] rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((studyMinutesToday / 60) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                  <BookOpen className="w-8 h-8" />
                </div>
              </div>

              <div className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 sm:p-7 shadow-sm flex items-center justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-slate-600 dark:text-emerald-200/80">
                    {copy.prayersLoggedLabel}
                  </p>
                  <p className="font-mono text-5xl font-semibold text-[#D97706] dark:text-[#F59E0B] tabular-nums">
                    {prayersCompletedToday}
                    <span className="text-2xl text-slate-300 dark:text-emerald-200/40 font-normal">
                      {' '}
                      / 5
                    </span>
                  </p>
                  <div className="flex items-center gap-1.5">
                    {[0, 1, 2, 3, 4].map((idx) => (
                      <span
                        key={idx}
                        className={`h-2 w-8 rounded-full transition-colors ${
                          idx < prayersCompletedToday
                            ? 'bg-[#D97706] dark:bg-[#F59E0B]'
                            : 'bg-stone-200 dark:bg-[#042F2E]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-[#042F2E] text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                  <Moon className="w-8 h-8" />
                </div>
              </div>
            </div>

            {/* Screen-Time Reward Bank & In-App Study Lock Module Toggles */}
            <ScreenTimeWalletCard
              mode="parent"
              family={family}
              actorUid={actorUid}
              toolkit={toolkit}
              pinOverrideActive={toolkit.manualUnlockOverride}
              onRequestParentSettingsPin={(onVerified) =>
                setPendingPinAction(() => onVerified)
              }
            />

            {/* Parent Activity & Content Alerts Center */}
            <ParentAlertsCenter
              family={family}
              actorUid={actorUid}
              language={lang}
              alerts={mergedAlerts}
              onAlertsChanged={refreshLocalAlerts}
            />

            {/* Weekly "Sunday Report Card" (Multilingual Audio + WhatsApp Share) */}
            <SundayReportCard
              family={family}
              language={lang}
              events={events}
              examPlans={examPlans}
              toolkit={toolkit}
              contentAlerts={mergedAlerts}
              voiceName={selectedVoice}
              onVoiceChange={handleVoiceChange}
            />

            {/* Family Barakah Streaks & Sadaqah Challenge */}
            <FamilyBarakahBoard
              mode="parent"
              family={family}
              actorUid={actorUid}
              toolkit={toolkit}
            />

            {/* Parent Engagement Hub: Bonus Pass, Teach-Me-Back, Exam Voice Alerts, Battery & Safe-Arrival */}
            <ParentEngagementHub
              family={family}
              actorUid={actorUid}
              language={lang}
              copy={copy}
              teachBackNotes={teachBackNotes}
              schedules={schedules}
              safePlaces={safePlaces}
              engagement={engagement}
              voiceName={selectedVoice}
            />

            {/* Assign Today's Work / Unlock Gate (Homework-First App Lock) */}
            <ParentHomeworkCard
              family={family}
              actorUid={actorUid}
              language={lang}
              onRequestManualUnlock={() => setShowManualUnlockPin(true)}
              onSwitchToStudentMode={onSwitchToStudentMode}
            />

            {/* Tab-Switch Distraction Alerts Highlight */}
            {events.some((ev) => ev.type === 'focus_distraction_alert') && (
              <section className="bg-amber-50/90 dark:bg-amber-950/40 rounded-3xl border border-amber-300 dark:border-[#F59E0B]/45 p-5 sm:p-6 shadow-sm space-y-3">
                <div className="flex items-center gap-2 text-amber-950 dark:text-[#F59E0B]">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <h2 className="font-display text-lg font-semibold">
                    Recent Tab-Switch Distraction Alerts
                  </h2>
                </div>
                <div className="space-y-2">
                  {events
                    .filter((ev) => ev.type === 'focus_distraction_alert')
                    .slice(0, 3)
                    .map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3 rounded-2xl bg-white/90 dark:bg-[#042F2E] border border-amber-200 dark:border-[#F59E0B]/25 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                            {ev.title}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-emerald-100/80">
                            {ev.detail}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono text-amber-800 dark:text-[#F59E0B] shrink-0 tabular-nums">
                          {ev.createdAt?.toDate
                            ? ev.createdAt.toDate().toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Just now'}
                        </span>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* Real-Time Family Activity Feed */}
            <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 sm:p-7 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {copy.activityFeedTitle}
                </h2>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="text-xs font-medium text-slate-500 dark:text-emerald-200 hover:text-slate-800 dark:hover:text-white underline"
                >
                  Sign Out
                </button>
              </div>

              {events.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-emerald-200/80 py-4">
                  {copy.noActivityYet}
                </p>
              ) : (
                <div className="divide-y divide-stone-100 dark:divide-emerald-800">
                  {events.slice(0, 12).map((ev) => {
                    const isSosEv =
                      ev.type === 'sos_triggered' ||
                      ev.type === 'focus_distraction_alert';
                    const isPrayerEv =
                      ev.type === 'prayer_completed' ||
                      ev.type === 'barakah_milestone' ||
                      ev.type === 'wallet_credited';
                    return (
                      <div
                        key={ev.id}
                        className="py-3.5 flex items-start justify-between gap-4"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                              isSosEv
                                ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                                : isPrayerEv
                                  ? 'bg-amber-50 dark:bg-[#042F2E] text-[#D97706] dark:text-[#F59E0B]'
                                  : 'bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-emerald-300'
                            }`}
                          >
                            {isSosEv ? (
                              <AlertTriangle className="w-4 h-4" />
                            ) : isPrayerEv ? (
                              <Moon className="w-4 h-4" />
                            ) : (
                              <Clock className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                              {ev.title}
                            </p>
                            <p className="text-xs text-slate-600 dark:text-emerald-100/80 mt-0.5">
                              {ev.detail}
                            </p>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400 dark:text-emerald-200/70 whitespace-nowrap shrink-0 tabular-nums">
                          {ev.createdAt?.toDate
                            ? ev.createdAt.toDate().toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Just now'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        <div className="pt-4 border-t border-stone-200/70 dark:border-emerald-800/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-emerald-200/80">
          <span>Qalbi OS · Wisdom for Excellence</span>
          <StoreReadinessButton compact />
        </div>
      </main>

      {/* Parent PIN Manual Unlock Modal for Homework Gate */}
      {showManualUnlockPin && (
        <PinPadModal
          title="Confirm Manual Unlock"
          subtitle="Enter your 4-digit Parent PIN to unlock your child’s entertainment apps"
          familyCode={family.familyCode}
          pinHash={family.pinHash}
          onCancel={() => setShowManualUnlockPin(false)}
          onSuccess={async () => {
            await manualUnlockHomework(family, actorUid);
            setShowManualUnlockPin(false);
          }}
        />
      )}

      {/* Real-Time Voice Assistant Modal (Gemini 3.8 Live) */}
      {showLiveVoice && (
        <LiveVoiceAssistantModal
          mode="parent"
          family={family}
          language={lang}
          onClose={() => setShowLiveVoice(false)}
        />
      )}

      {/* Parent Family Coach Chatbot Modal */}
      {showCoachChat && (
        <ParentCoachChatModal
          family={family}
          language={lang}
          studyMinutesToday={studyMinutesToday}
          prayersCompletedToday={prayersCompletedToday}
          onClose={() => setShowCoachChat(false)}
        />
      )}

      {/* PIN Verification Modal when Lock Parent Settings is enabled */}
      {pendingPinAction && (
        <PinPadModal
          title="Confirm Study Lock Settings Change"
          subtitle="Enter 4-digit Parent PIN to modify Study Lock & Override settings"
          familyCode={family.familyCode}
          pinHash={family.pinHash}
          onCancel={() => setPendingPinAction(null)}
          onSuccess={() => {
            const action = pendingPinAction;
            setPendingPinAction(null);
            action();
          }}
        />
      )}
    </div>
  );
};
