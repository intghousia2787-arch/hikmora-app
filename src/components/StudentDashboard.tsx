import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  AlertTriangle,
  BatteryLow,
  BatteryMedium,
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  Clock,
  Gamepad2,
  Gift,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Moon,
  Phone,
  Play,
  Radio,
  Send,
  ShieldAlert,
  Smartphone,
  Unlock,
  Youtube,
  Instagram,
  ShoppingBag,
  X,
} from 'lucide-react';
import { CURATED_SAFE_VIDEOS } from '../data/safeVideos';
import {
  BLOCKED_VIDEO_CALM_MESSAGE,
  createContentAlertObject,
  evaluateContentGuard,
  saveLocalContentAlert,
  triggerBrowserAlertNotification,
} from '../lib/contentAlerts';
import {
  addStudyMinutes,
  creditWalletMinutes,
  haversineDistanceMeters,
  logPrayerCompleted,
  manualUnlockHomework,
  markScheduleRevised,
  reportBatteryAndArrivalPing,
  resolveSosEmergency,
  saveContentAlertToFirestore,
  saveTutorExchange,
  shareCheckInLocation,
  triggerSosEmergency,
  updateLockSettings,
} from '../lib/familyService';
import {
  formatReadableError,
  parseApiJson,
  prepareHomeworkImage,
} from '../lib/imageUtils';
import { PWAInstallButton } from './PWAInstallControls';
import {
  computePrayerCountdown,
  getTodayDateKey,
} from '../lib/prayerUtils';
import type {
  ApprovedVideo,
  EngagementState,
  ExamPlan,
  FamilyDoc,
  PrayerTimingsData,
  SafePlace,
  ScheduleItem,
  TeachBackNote,
  ToolkitState,
  TutorMessage,
} from '../lib/types';
import { AppLockOverlay } from './AppLockOverlay';
import { HalalGames } from './HalalGames';
import { ExamPlannerSection } from './ExamPlannerSection';
import { FamilyBarakahBoard } from './FamilyBarakahBoard';
import { GuidedFocusTimer } from './GuidedFocusTimer';
import { QalamStarWatermark } from './HikmoraBrandMarks';
import { HomeworkQuizModal } from './HomeworkQuizModal';
import { IslamicLibraryView } from './IslamicLibraryView';
import { LiveVoiceAssistantModal } from './LiveVoiceAssistantModal';
import { PinPadModal } from './PinPadModal';
import { PracticeQuizModal } from './PracticeQuizModal';
import { PrayerTimesWidget } from './PrayerTimesWidget';
import { SafeVideoVaultView } from './SafeVideoVaultView';
import { SalahPauseOverlay } from './SalahPauseOverlay';
import { ScreenTimeWalletCard } from './ScreenTimeWalletCard';
import { SosEmergencyOverlay } from './SosEmergencyOverlay';
import { TeachBackRecorder } from './TeachBackRecorder';
import { TutorialVideoHeaderLink } from './TutorialVideoModal';
import { ThemeToggleButton } from '../lib/theme';
import studyDeskImg from '../assets/images/ilmsafe_study_desk_1795097814000.jpg';
import { CompanionProfileCard } from './CompanionProfileCard';
import { FocusPresetsCard } from './FocusPresetsCard';
import { useCompanion } from '../lib/companionContext';
import { COMPANION_UI, GREETINGS, formatTemplate, getDaySlot } from '../lib/companionI18n';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
}

interface StudentDashboardProps {
  family: FamilyDoc;
  actorUid: string;
  tutorMessages: TutorMessage[];
  teachBackNotes: TeachBackNote[];
  schedules: ScheduleItem[];
  safePlaces: SafePlace[];
  engagement: EngagementState | null;
  toolkit: ToolkitState;
  approvedVideos: ApprovedVideo[];
  examPlans: ExamPlan[];
  initialView?: 'hub' | 'videos' | 'focus' | 'exams' | 'library';
  embeddedInHub?: boolean;
  onVerifiedExit: () => void;
}

const SUBJECTS = ['Math', 'Science', 'Coding', 'English', 'Social Studies'];

const BLOCKED_APPS = [
  { id: 'playstore', name: 'Google Play Store', icon: ShoppingBag },
  { id: 'youtube', name: 'YouTube', icon: Youtube },
  { id: 'instagram', name: 'Instagram', icon: Instagram },
  { id: 'games', name: 'Mobile Games', icon: Gamepad2 },
];

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  family,
  actorUid,
  tutorMessages,
  teachBackNotes,
  schedules,
  safePlaces,
  engagement,
  toolkit,
  approvedVideos,
  examPlans,
  initialView = 'hub',
  embeddedInHub = false,
  onVerifiedExit,
}) => {
  const studentName = family.studentName || 'Student';
  const studentCity = family.studentCity || 'Hyderabad';
  const {
    language: companionLang,
    presets: companionPresets,
    setPreset: setCompanionPreset,
    setActivePrayerPending,
    awardBarakah,
    openPrayerPause,
    isVaultPauseUnlocked,
  } = useCompanion();
  const companionUi = COMPANION_UI[companionLang];
  const studentGreeting = GREETINGS[companionLang][getDaySlot()];
  const isNewDay = family.todayDateKey !== getTodayDateKey();
  const studyMinutesToday = isNewDay ? 0 : family.studyMinutesToday;
  const prayersCompletedToday = isNewDay ? 0 : family.prayersCompletedToday;
  const prayersLoggedNames = isNewDay ? [] : family.prayersLoggedNames || [];

  // Prayer timings via Aladhan API
  const [prayerData, setPrayerData] = useState<PrayerTimingsData | null>(null);
  const [prayerError, setPrayerError] = useState('');
  const [nowTick, setNowTick] = useState(() => new Date());

  const [activeView, setActiveView] = useState<
    'hub' | 'videos' | 'focus' | 'exams' | 'library'
  >(initialView);
  const [studiedInSession, setStudiedInSession] = useState(false);
  useEffect(() => {
    setActiveView(initialView);
  }, [initialView]);
  const [autoSalahPause, setAutoSalahPause] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hikmora_auto_salah_pause');
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  // Overlays & modals
  const [salahOverlayPrayer, setSalahOverlayPrayer] = useState<string | null>(
    null
  );
  const [dismissedAutoWindow, setDismissedAutoWindow] = useState<string>('');
  const [showExitPinModal, setShowExitPinModal] = useState(false);
  const [showManualUnlockPin, setShowManualUnlockPin] = useState(false);
  const [showModuleOverridePin, setShowModuleOverridePin] = useState(false);
  const [showDailyPracticeQuiz, setShowDailyPracticeQuiz] = useState(false);
  const [showQuizModal, setShowQuizModal] = useState(false);
  const [showLiveVoice, setShowLiveVoice] = useState(false);
  const [blockedAppAttempt, setBlockedAppAttempt] = useState<string | null>(
    null
  );

  const overrideStorageKey = `hikmora_pin_override_${family.familyCode}_${getTodayDateKey()}`;
  const [localPinOverride, setLocalPinOverride] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(overrideStorageKey) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      setLocalPinOverride(sessionStorage.getItem(overrideStorageKey) === '1');
    } catch {
      setLocalPinOverride(false);
    }
  }, [overrideStorageKey]);
  const pinOverrideActive = toolkit.manualUnlockOverride || localPinOverride;

  // AI Tutor state
  const [selectedSubject, setSelectedSubject] = useState('Math');
  const [doubtText, setDoubtText] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [askingTutor, setAskingTutor] = useState(false);
  const [tutorError, setTutorError] = useState('');
  const [deskImgErr, setDeskImgErr] = useState(false);

  // Study Focus Timer (counts live seconds & logs real study minutes)
  const [studyTimerActive, setStudyTimerActive] = useState(false);
  const [studySeconds, setStudySeconds] = useState(0);
  const [loggingStudy, setLoggingStudy] = useState(false);

  // SOS, Location Check-In & Battery monitoring
  const [triggeringSos, setTriggeringSos] = useState(false);
  const [checkinStatus, setCheckinStatus] = useState('');
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [batteryCharging, setBatteryCharging] = useState(false);
  const [simulatingPing, setSimulatingPing] = useState(false);
  const [tabDistractionBanner, setTabDistractionBanner] = useState('');
  const lowBatteryPingedRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const doubtInputRef = useRef<HTMLTextAreaElement | null>(null);
  const tutorSectionRef = useRef<HTMLElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // 1-second clock tick for live prayer countdown & 5-minute quiz cooldown
  useEffect(() => {
    const t = setInterval(() => setNowTick(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // Active Study Timer interval
  useEffect(() => {
    if (!studyTimerActive) return;
    const t = setInterval(() => {
      setStudySeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [studyTimerActive]);

  // Fetch real prayer times from Aladhan API
  useEffect(() => {
    let cancelled = false;
    const loadPrayers = async () => {
      setPrayerError('');
      try {
        const res = await fetch(
          `/api/prayer-times?city=${encodeURIComponent(studentCity)}`
        );
        const data = await parseApiJson<PrayerTimingsData>(
          res,
          'Could not load prayer times.'
        );
        if (!data.timings) {
          throw new Error('Could not load prayer times.');
        }
        if (!cancelled) setPrayerData(data);
      } catch (err) {
        if (!cancelled) {
          setPrayerError(
            formatReadableError(err, 'Prayer times unavailable')
          );
        }
      }
    };
    void loadPrayers();
    return () => {
      cancelled = true;
    };
  }, [studentCity]);

  const countdown = useMemo(() => {
    if (!prayerData?.timings) return null;
    return computePrayerCountdown(prayerData.timings, nowTick);
  }, [prayerData, nowTick]);

  // Automatic Salah & Focus Pause trigger during active 15-minute prayer window
  useEffect(() => {
    if (!autoSalahPause) return;
    const activePrayer = countdown?.activeWindowPrayer;
    if (!activePrayer) return;
    const windowKey = `${getTodayDateKey()}_${activePrayer}`;
    if (
      !prayersLoggedNames.includes(activePrayer) &&
      dismissedAutoWindow !== windowKey &&
      !salahOverlayPrayer &&
      family.safetyStatus !== 'RED_ALERT'
    ) {
      setSalahOverlayPrayer(activePrayer);
    }
  }, [
    autoSalahPause,
    countdown?.activeWindowPrayer,
    dismissedAutoWindow,
    family.safetyStatus,
    prayersLoggedNames,
    salahOverlayPrayer,
  ]);

  useEffect(() => {
    setAutoSalahPause(companionPresets.salahFocus);
  }, [companionPresets.salahFocus]);

  useEffect(() => {
    const active = countdown?.activeWindowPrayer;
    setActivePrayerPending(Boolean(active && !prayersLoggedNames.includes(active)));
  }, [countdown?.activeWindowPrayer, prayersLoggedNames, setActivePrayerPending]);

  const handleToggleAutoSalahPause = (next: boolean) => {
    setAutoSalahPause(next);
    setCompanionPreset('salahFocus', next);
    try {
      localStorage.setItem('hikmora_auto_salah_pause', String(next));
    } catch {
      // Ignore storage failures
    }
  };

  // 5-minute quiz review cooldown calculation
  const cooldownRemainingSec = useMemo(() => {
    if (!family.homeworkCooldownUntil) return 0;
    const targetMs = new Date(family.homeworkCooldownUntil).getTime();
    if (Number.isNaN(targetMs)) return 0;
    return Math.max(0, Math.ceil((targetMs - nowTick.getTime()) / 1000));
  }, [family.homeworkCooldownUntil, nowTick]);

  // 20-Minute Good Deed Bonus Play Pass countdown
  const bonusRemainingSec = useMemo(() => {
    if (!engagement?.bonusPassExpiresAt) return 0;
    const targetMs = new Date(engagement.bonusPassExpiresAt).getTime();
    if (Number.isNaN(targetMs)) return 0;
    return Math.max(0, Math.ceil((targetMs - nowTick.getTime()) / 1000));
  }, [engagement?.bonusPassExpiresAt, nowTick]);

  const hasActiveBonusPass = bonusRemainingSec > 0;
  const isHomeworkLocked = family.homeworkStatus === 'LOCKED_PENDING';
  const isEffectivelyLocked = isHomeworkLocked && !hasActiveBonusPass;
  const isHomeworkUnlocked =
    hasActiveBonusPass ||
    family.homeworkStatus === 'UNLOCKED_PASSED' ||
    family.homeworkStatus === 'UNLOCKED_MANUAL';

  const familyRef = useRef(family);
  familyRef.current = family;
  const studentNameRef = useRef(studentName);
  studentNameRef.current = studentName;

  // Browser Battery Status API monitor (<15% triggers calm low-battery alert to Parent Hub)
  useEffect(() => {
    let mounted = true;
    let batteryObj: BatteryManagerLike | null = null;
    const nav = navigator as NavigatorWithBattery;
    if (!nav.getBattery) return;

    const handleBatteryChange = () => {
      if (!mounted || !batteryObj) return;
      const pct = Math.round(batteryObj.level * 100);
      setBatteryLevel(pct);
      setBatteryCharging(batteryObj.charging);

      if (pct < 15 && !batteryObj.charging && !lowBatteryPingedRef.current) {
        lowBatteryPingedRef.current = true;
        const currentFamily = familyRef.current;
        const currentName = studentNameRef.current;
        void reportBatteryAndArrivalPing(currentFamily, actorUid, {
          batteryLevel: pct,
          batteryCharging: false,
          pingType: 'low_battery',
          pingMessage: `${currentName}'s phone battery dropped to ${pct}%. Please remind them to plug in their charger.`,
        });
      } else if (pct >= 20 || batteryObj.charging) {
        lowBatteryPingedRef.current = false;
      }
    };

    nav
      .getBattery()
      .then((bat) => {
        if (!mounted) return;
        batteryObj = bat;
        handleBatteryChange();
        bat.addEventListener('levelchange', handleBatteryChange);
        bat.addEventListener('chargingchange', handleBatteryChange);
      })
      .catch(() => {
        // Battery API not supported in this browser
      });

    return () => {
      mounted = false;
      if (batteryObj) {
        batteryObj.removeEventListener('levelchange', handleBatteryChange);
        batteryObj.removeEventListener('chargingchange', handleBatteryChange);
      }
    };
  }, [actorUid, family.familyCode]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [tutorMessages.length, askingTutor]);

  // Study-Tab & Reels Distraction Monitor (>15s away during Study Lock or Safe Video Vault)
  const shouldMonitorTabSwitch = isEffectivelyLocked || activeView === 'videos';
  const activeViewRef = useRef(activeView);
  activeViewRef.current = activeView;

  useEffect(() => {
    if (!shouldMonitorTabSwitch) return;

    let awayStartedAt: number | null = null;
    let awayLoggedForEpisode = false;
    let awayTimer: ReturnType<typeof setTimeout> | null = null;

    const recordLeftStudyTabAlert = () => {
      if (awayLoggedForEpisode) return;
      awayLoggedForEpisode = true;
      const inVideoVault = activeViewRef.current === 'videos';
      const currentFam = familyRef.current;
      const alertObj = createContentAlertObject({
        family: currentFam,
        actorUid,
        alertType: 'Left Study Tab',
        queryOrTitle: inVideoVault
          ? 'Left Safe Video Vault tab for >15 seconds'
          : 'Left Study Lock screen for >15 seconds',
        source: inVideoVault ? 'Safe Video Vault' : 'Study Lock',
        reason:
          'Browser tab was switched or minimized for more than 15 seconds during an active study session.',
      });
      saveLocalContentAlert(currentFam.familyCode, alertObj);
      triggerBrowserAlertNotification(
        alertObj,
        currentFam.parentLanguage || 'en'
      );
      void saveContentAlertToFirestore(currentFam, actorUid, alertObj);
      setTabDistractionBanner(
        'Study focus reminder: You left the study screen for more than 15 seconds. Your parent has been notified.'
      );
    };

    const handleLeave = () => {
      if (awayStartedAt === null) {
        awayStartedAt = Date.now();
        awayLoggedForEpisode = false;
        awayTimer = setTimeout(() => {
          recordLeftStudyTabAlert();
        }, 15200);
      }
    };

    const handleReturn = () => {
      if (awayTimer) {
        clearTimeout(awayTimer);
        awayTimer = null;
      }
      if (awayStartedAt !== null && Date.now() - awayStartedAt >= 15000) {
        recordLeftStudyTabAlert();
      }
      awayStartedAt = null;
      awayLoggedForEpisode = false;
    };

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        handleLeave();
      } else {
        handleReturn();
      }
    };

    const onBlur = () => handleLeave();
    const onFocus = () => handleReturn();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);

    return () => {
      if (awayTimer) clearTimeout(awayTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, [shouldMonitorTabSwitch, actorUid]);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setTutorError('');
    try {
      const prepared = await prepareHomeworkImage(file);
      setImagePreview(prepared.dataUrl);
      setImageBase64(prepared.base64);
      setImageMime(prepared.mimeType);
    } catch (err) {
      setTutorError(
        formatReadableError(err, 'Unable to load the selected homework photo.')
      );
    }
  };

  const approvedYoutubeIds = useMemo(() => {
    const customIds = approvedVideos.map((v) => v.youtubeId);
    const curatedIds = CURATED_SAFE_VIDEOS.map((v) => v.youtubeId);
    return [...customIds, ...curatedIds];
  }, [approvedVideos]);

  const handleAskTutor = async (
    e?: React.FormEvent,
    overrideText?: string,
    overrideSubject?: string
  ) => {
    e?.preventDefault();
    const q = (overrideText ?? doubtText).trim();
    if (!q && !imageBase64) return;
    const activeSubject = overrideSubject || selectedSubject;

    setAskingTutor(true);
    setTutorError('');

    // Content Guard on student-typed questions / pasted URLs before hitting AI Tutor
    if (!overrideText && q) {
      const verdict = await evaluateContentGuard({
        queryOrUrl: q,
        context: 'AI Tutor',
        approvedYoutubeIds,
        studentClass: family.studentClass || 'Class 8',
      });
      if (!verdict.approved && verdict.alertType !== 'safe') {
        const alertObj = createContentAlertObject({
          family,
          actorUid,
          alertType: verdict.alertType,
          queryOrTitle: q,
          source: 'AI Tutor',
          reason: verdict.reason,
        });
        saveLocalContentAlert(family.familyCode, alertObj);
        triggerBrowserAlertNotification(
          alertObj,
          family.parentLanguage || 'en'
        );
        void saveContentAlertToFirestore(family, actorUid, alertObj);
        setTutorError(BLOCKED_VIDEO_CALM_MESSAGE);
        setAskingTutor(false);
        return;
      }
    }

    if (!studyTimerActive) setStudyTimerActive(true);

    try {
      const res = await fetch('/api/tutor/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          subject: activeSubject,
          studentName,
          studentClass: family.studentClass || 'Class 8',
          imageBase64: imageBase64 || undefined,
          imageMimeType: imageMime || undefined,
          history: tutorMessages.slice(-6).map((m) => ({
            sender: m.sender,
            text: m.text,
          })),
        }),
      });
      const data = await parseApiJson<{ reply?: string }>(
        res,
        'Tutor could not respond right now.'
      );
      if (!data.reply) {
        throw new Error('Tutor could not respond right now.');
      }

      await saveTutorExchange(
        family,
        actorUid,
        activeSubject,
        q || 'Uploaded homework question photo',
        Boolean(imageBase64),
        data.reply
      );

      // Automatically credit +2 active study minutes per completed tutor turn so Parent Hub updates live
      await addStudyMinutes(family, actorUid, 2, activeSubject);
      awardBarakah(5);

      setDoubtText('');
      setImagePreview(null);
      setImageBase64(null);
      setImageMime(null);
    } catch (err) {
      setTutorError(formatReadableError(err, 'Unable to reach AI Tutor.'));
    } finally {
      setAskingTutor(false);
    }
  };

  const handleLogStudyTimer = async (explicitMinutes?: number) => {
    const mins = explicitMinutes ?? Math.max(1, Math.round(studySeconds / 60));
    setLoggingStudy(true);
    try {
      await addStudyMinutes(family, actorUid, mins, selectedSubject);
      if (!explicitMinutes) {
        setStudySeconds(0);
        setStudyTimerActive(false);
      }
      const studyPts = mins >= 25 ? 20 : 10;
      const warmMsg = formatTemplate(companionUi.toastStudy, { mins, pts: studyPts });
      setCheckinStatus(warmMsg);
      awardBarakah(studyPts, warmMsg);
      setTimeout(() => setCheckinStatus(''), 3500);
    } catch (err) {
      setTutorError(formatReadableError(err, 'Unable to log study minutes right now.'));
    } finally {
      setLoggingStudy(false);
    }
  };

  const handleFocusSessionComplete = React.useCallback(
    (mins: number) => {
      setStudiedInSession(true);
      const pts = mins >= 25 ? 20 : 10;
      awardBarakah(pts, formatTemplate(COMPANION_UI[companionLang].toastStudy, { mins, pts }));
    },
    [awardBarakah, companionLang],
  );

  const handleQuizPassed = React.useCallback(() => {
    awardBarakah(30);
  }, [awardBarakah]);

  const handleHavePrayed = async () => {
    const prayerLabel =
      salahOverlayPrayer || countdown?.nextPrayer || 'Dhuhr';
    try {
      await logPrayerCompleted(family, actorUid, prayerLabel);
      setDismissedAutoWindow(`${getTodayDateKey()}_${prayerLabel}`);
      setSalahOverlayPrayer(null);
      awardBarakah(25, formatTemplate(companionUi.toastPrayer, { pts: 25 }));
    } catch (err) {
      setCheckinStatus(formatReadableError(err, 'Could not save prayer check-in.'));
      setTimeout(() => setCheckinStatus(''), 4000);
    }
  };

  const captureCoords = (): Promise<{ lat: number; lng: number }> =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve({
          lat: family.lastLocationLat || 17.385,
          lng: family.lastLocationLng || 78.4867,
        });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          }),
        () =>
          resolve({
            lat: family.lastLocationLat || 17.385,
            lng: family.lastLocationLng || 78.4867,
          }),
        { enableHighAccuracy: true, timeout: 6000 }
      );
    });

  const handleTriggerSos = async () => {
    setTriggeringSos(true);
    try {
      const coords = await captureCoords();
      await triggerSosEmergency(family, actorUid, coords.lat, coords.lng);
    } catch (err) {
      setCheckinStatus(formatReadableError(err, 'Could not send SOS alert.'));
      setTimeout(() => setCheckinStatus(''), 5000);
    } finally {
      setTriggeringSos(false);
    }
  };

  const handleShareCheckIn = async () => {
    setCheckinStatus('Capturing GPS...');
    try {
      const coords = await captureCoords();
      const matchedPlace = safePlaces.find(
        (place) =>
          haversineDistanceMeters(coords.lat, coords.lng, place.lat, place.lng) <=
          (place.radiusMeters || 250)
      );

      if (matchedPlace) {
        await reportBatteryAndArrivalPing(family, actorUid, {
          batteryLevel: batteryLevel ?? 80,
          batteryCharging,
          pingType: 'safe_arrival',
          pingPlaceName: matchedPlace.name,
          pingPlaceCategory: matchedPlace.category,
          pingMessage: `${studentName} safely arrived at ${matchedPlace.name} (${matchedPlace.category}).`,
          updateCoords: coords,
        });
        setCheckinStatus(`Safe Arrival at ${matchedPlace.name}!`);
      } else {
        await shareCheckInLocation(family, actorUid, coords.lat, coords.lng);
        setCheckinStatus(
          `Shared (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
        );
      }
      setTimeout(() => setCheckinStatus(''), 4500);
    } catch {
      setCheckinStatus('Unable to share location');
    }
  };

  const handleSimulateStudentPing = async (kind: 'low_battery' | 'safe_arrival') => {
    setSimulatingPing(true);
    try {
      if (kind === 'low_battery') {
        setBatteryLevel(12);
        setBatteryCharging(false);
        await reportBatteryAndArrivalPing(family, actorUid, {
          batteryLevel: 12,
          batteryCharging: false,
          pingType: 'low_battery',
          pingMessage: `${studentName}'s phone battery dropped to 12%. Please remind them to charge soon.`,
        });
        setCheckinStatus('Sent 12% Low-Battery Ping to Parent');
      } else {
        const target = safePlaces[0] || {
          name: 'Al-Noor Masjid & School',
          category: 'masjid' as const,
          lat: family.lastLocationLat || 17.385,
          lng: family.lastLocationLng || 78.4867,
        };
        await reportBatteryAndArrivalPing(family, actorUid, {
          batteryLevel: batteryLevel ?? 76,
          batteryCharging,
          pingType: 'safe_arrival',
          pingPlaceName: target.name,
          pingPlaceCategory: target.category,
          pingMessage: `${studentName} safely arrived at ${target.name}.`,
          updateCoords: { lat: target.lat, lng: target.lng },
        });
        setCheckinStatus(`Sent Safe-Arrival Ping (${target.name})`);
      }
      setTimeout(() => setCheckinStatus(''), 4500);
    } catch (err) {
      setCheckinStatus(formatReadableError(err, 'Unable to send ping'));
      setTimeout(() => setCheckinStatus(''), 4500);
    } finally {
      setSimulatingPing(false);
    }
  };

  const formatScheduleCountdown = (iso: string) => {
    const ms = new Date(iso).getTime() - nowTick.getTime();
    if (Number.isNaN(ms)) return 'Scheduled';
    if (ms <= 0) return 'Now / Today';
    const totalHours = Math.floor(ms / (1000 * 60 * 60));
    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    const mins = Math.floor((ms / (1000 * 60)) % 60);
    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h ${mins}m left`;
    return `${Math.max(1, mins)}m left`;
  };

  const handleReviewWeakTopics = (weakTopics: string[]) => {
    setShowQuizModal(false);
    const subj = family.homeworkSubject || 'Science';
    const topicPrompt = `Please help me step-by-step understand these weak topics from my homework quiz (${subj}: ${family.homeworkTopic}): ${weakTopics.join(', ')}`;
    setSelectedSubject(subj);
    setDoubtText(topicPrompt);
    tutorSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => {
      void handleAskTutor(undefined, topicPrompt, subj);
    }, 250);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen pb-28">
      {/* Main Top Header Banner: Deep Emerald Green (#065F46) + Warm Gold (#D97706) accent border + 8% Qalam-and-Star watermark */}
      <header
        className={`${
          embeddedInHub ? 'relative z-20' : 'sticky top-0 z-30 relative'
        } overflow-hidden bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm`}
      >
        <QalamStarWatermark className="hidden sm:block absolute right-4 top-1/2 -translate-y-1/2 w-40 h-24" />
        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 min-h-16 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0">
              <span className="font-display text-xl font-semibold text-white whitespace-nowrap block leading-none">
                Qalbi OS
              </span>
              <span className="text-[10px] font-medium text-amber-300 tracking-wide whitespace-nowrap block mt-0.5">
                Wisdom for Excellence
              </span>
            </div>
            <span className="hidden sm:inline text-emerald-300/40" aria-hidden="true">
              /
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {studentName}
              </p>
              <p className="text-[11px] text-emerald-100/85 truncate">
                {family.studentClass || 'Student'} · {studentCity}
              </p>
            </div>
          </div>

          {/* Primary Student Navigation Tabs */}
          <div className="hidden lg:inline-flex items-center gap-1 p-1 bg-black/20 border border-white/15 rounded-xl">
            {(
              [
                { id: 'hub', label: 'Study Hub' },
                { id: 'videos', label: 'Safe Video Vault' },
                { id: 'focus', label: 'Study & Halal Games' },
                { id: 'exams', label: 'Exam Planner' },
                { id: 'library', label: 'Maktabat al-Hikmah' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'videos' && !isVaultPauseUnlocked && !pinOverrideActive && activeView !== 'videos') {
                    openPrayerPause('vault', () => setActiveView('videos'));
                    return;
                  }
                  setActiveView(tab.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] cursor-pointer ${
                  activeView === tab.id
                    ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 shadow-2xs'
                    : 'text-emerald-100 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Live Next Prayer Countdown */}
          <div className="hidden xl:flex items-center gap-2 text-xs text-emerald-50 font-medium whitespace-nowrap">
            <Moon className="w-4 h-4 text-amber-300 shrink-0" />
            {countdown ? (
              <span className="tabular-nums">
                Next: <strong className="text-amber-300">{countdown.nextPrayer}</strong>{' '}
                in <span className="font-mono font-semibold">{countdown.countdownText}</span>{' '}
                ({countdown.nextTimeLabel})
              </span>
            ) : (
              <span>{prayerError || 'Loading prayer times...'}</span>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
            <PWAInstallButton />
            <TutorialVideoHeaderLink />
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => openPrayerPause('manual')}
              className="hidden sm:inline-flex items-center px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
            >
              {companionUi.prayerPauseBtn}
            </button>
            <button
              type="button"
              onClick={() => setShowExitPinModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Navigation + Prayer Countdown Strip */}
        <div className="lg:hidden relative z-10 px-4 py-2 bg-emerald-950/60 dark:bg-black/30 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-0.5 bg-black/25 rounded-xl overflow-x-auto max-w-full">
            {(
              [
                { id: 'hub', label: 'Hub' },
                { id: 'videos', label: 'Videos' },
                { id: 'focus', label: 'Study & Games' },
                { id: 'exams', label: 'Exams' },
                { id: 'library', label: 'Maktabat al-Hikmah' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'videos' && !isVaultPauseUnlocked && !pinOverrideActive && activeView !== 'videos') {
                    openPrayerPause('vault', () => setActiveView('videos'));
                    return;
                  }
                  setActiveView(tab.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  activeView === tab.id
                    ? 'bg-white text-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950'
                    : 'text-emerald-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {countdown && (
            <span className="hidden sm:inline text-[11px] font-mono text-amber-300 font-semibold tabular-nums shrink-0">
              {countdown.nextPrayer} {countdown.countdownText}
            </span>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-24 space-y-6">
        {tabDistractionBanner && (
          <div
            role="status"
            className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-[#F59E0B]/40 flex items-center justify-between gap-3 text-xs font-medium text-amber-950 dark:text-amber-100"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
              <span>{tabDistractionBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setTabDistractionBanner('')}
              className="underline shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
        {activeView === 'library' ? (
          <IslamicLibraryView
            defaultLanguage={family.parentLanguage || 'en'}
            dailyTargetCompleted={toolkit.dailyAdhkarCompleted}
            onCompleteDailyTarget={async (label) => {
              if (toolkit.dailyAdhkarCompleted) return;
              await creditWalletMinutes(family, actorUid, 'adhkar', 30, label);
              awardBarakah(20);
            }}
          />
        ) : activeView === 'videos' ? (
          <SafeVideoVaultView
            mode="student"
            family={family}
            actorUid={actorUid}
            toolkit={toolkit}
            approvedVideos={approvedVideos}
            pinOverrideActive={pinOverrideActive}
            studyLockOverride={companionPresets.studyLock}
            onRequestPinOverride={() => setShowModuleOverridePin(true)}
            onOpenPrayerPause={() => openPrayerPause('vault')}
            onGoToDailyQuiz={() => setShowDailyPracticeQuiz(true)}
            onGoToLibrary={() => setActiveView('library')}
          />
        ) : activeView === 'focus' ? (
          <div className="space-y-6">
            <GuidedFocusTimer
              family={family}
              actorUid={actorUid}
              defaultSubject={selectedSubject}
              onSessionComplete={handleFocusSessionComplete}
            />
            <FocusPresetsCard />
            <HalalGames
              family={family}
              actorUid={actorUid}
              toolkit={toolkit}
              studyMinutesToday={studyMinutesToday}
              sessionUnlocked={studiedInSession}
              pinOverrideActive={pinOverrideActive}
              onRequestPinOverride={() => setShowModuleOverridePin(true)}
              onGoToDailyQuiz={() => setShowDailyPracticeQuiz(true)}
              onGoToLibrary={() => setActiveView('library')}
            />
          </div>
        ) : activeView === 'exams' ? (
          <ExamPlannerSection
            family={family}
            actorUid={actorUid}
            examPlans={examPlans}
          />
        ) : (
        <>
        <p className="text-sm sm:text-base font-medium text-[#065F46] dark:text-amber-200 px-1">
          {studentGreeting}
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <CompanionProfileCard className="lg:col-span-6" />
          <FocusPresetsCard className="lg:col-span-6" />
        </div>
        {/* Screen-Time Reward Bank Wallet ("Worship & Study First") */}
        <ScreenTimeWalletCard
          mode="student"
          family={family}
          actorUid={actorUid}
          toolkit={toolkit}
          pinOverrideActive={pinOverrideActive}
          onOpenDailyQuiz={() => setShowDailyPracticeQuiz(true)}
          onOpenLibrary={() => setActiveView('library')}
          onOpenVideoVault={() => {
            if (!isVaultPauseUnlocked && !pinOverrideActive) {
              openPrayerPause('vault', () => setActiveView('videos'));
              return;
            }
            setActiveView('videos');
          }}
          onOpenGames={() => setActiveView('focus')}
          onRequestPinOverride={() => setShowModuleOverridePin(true)}
        />
        {/* Celebratory 20-Minute Good Deed Bonus Play Pass Banner */}
        {hasActiveBonusPass && (
          <section className="rounded-3xl bg-gradient-to-r from-[#065F46] via-emerald-800 to-[#D97706] text-white p-5 sm:p-6 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                  <Gift className="w-6 h-6 text-amber-200" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-200">
                    Good Deed Reward · Entertainment Unlocked
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-semibold text-white mt-0.5">
                    MashaAllah! Your parent sent a{' '}
                    {engagement?.bonusPassMinutes || 20}-minute Good Deed Bonus
                    Pass
                  </h2>
                  {engagement?.bonusPassReason && (
                    <p className="text-xs text-emerald-100 mt-1">
                      For: {engagement.bonusPassReason}
                    </p>
                  )}
                </div>
              </div>
              <div className="px-4 py-2.5 rounded-2xl bg-black/25 border border-white/20 text-center shrink-0">
                <p className="text-[10px] uppercase tracking-wider text-amber-200 font-semibold">
                  Bonus Time Left
                </p>
                <p className="font-mono text-2xl font-bold text-white tabular-nums">
                  {formatTimer(bonusRemainingSec)}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Today's Parent-Assigned Task Banner (Homework-First App Lock) */}
        {family.homeworkStatus !== 'NONE' && family.homeworkTopic && (
          <section
            className={`rounded-3xl border p-5 sm:p-6 shadow-sm ${
              isHomeworkLocked
                ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-[#F59E0B]/40'
                : 'bg-emerald-50/70 dark:bg-[#064E3B] border-emerald-200 dark:border-[#F59E0B]/30'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {isHomeworkLocked ? (
                    <span className="inline-flex items-center gap-1.5 text-amber-900 dark:text-[#F59E0B]">
                      <Lock className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
                      {companionUi.homeworkWarmTitle}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[#065F46] dark:text-emerald-300">
                      <Unlock className="w-4 h-4" />
                      MashaAllah! Homework Verified — Entertainment Unlocked
                      {family.homeworkLastScore >= 0
                        ? ` (${family.homeworkLastScore}%)`
                        : ''}
                    </span>
                  )}
                </div>

                <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {family.homeworkSubject}: {family.homeworkTopic}
                </h2>

                {family.homeworkConcepts.length > 0 && (
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-emerald-100/85">
                    Key concepts: {family.homeworkConcepts.join(' · ')}
                  </p>
                )}

                {isHomeworkLocked && family.homeworkMissedConcepts.length > 0 && (
                  <p className="text-xs font-medium text-red-800 dark:text-red-300">
                    Missed in last attempt: {family.homeworkMissedConcepts.join(' · ')}
                  </p>
                )}
              </div>

              {isHomeworkLocked && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const subj = family.homeworkSubject || 'Science';
                      const prompt = `Assalamu Alaikum! Please teach me today's parent-assigned homework step-by-step: ${subj} — ${family.homeworkTopic}. Key concepts: ${family.homeworkConcepts.join(', ')}.`;
                      setSelectedSubject(subj);
                      tutorSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                      void handleAskTutor(undefined, prompt, subj);
                    }}
                    className="px-4 py-3 rounded-xl bg-white dark:bg-[#042F2E] border border-amber-300 dark:border-[#F59E0B]/40 hover:bg-amber-100/60 dark:hover:bg-[#042F2E]/80 text-slate-900 dark:text-[#F8FAFC] text-xs font-semibold min-h-[46px]"
                  >
                    Study Topic with AI Tutor
                  </button>

                  <button
                    type="button"
                    disabled={cooldownRemainingSec > 0}
                    onClick={() => setShowQuizModal(true)}
                    className="px-5 py-3 rounded-xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 min-h-[46px] disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {cooldownRemainingSec > 0
                      ? `Study Review Cooldown (${formatTimer(cooldownRemainingSec)})`
                      : 'I Completed My Work — Take Unlock Quiz'}
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Main 12-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT 8 COLS: "Assalamu Alaikum" AI Study Tutor + 30-Sec Teach-Me-Back Recorder */}
          <div className="lg:col-span-8 space-y-6">
          <section
            ref={tutorSectionRef}
            className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 overflow-hidden shadow-sm"
          >
            {/* Hero Header */}
            <div className="relative bg-[#065F46] text-white p-6 sm:p-7 overflow-hidden">
              {!deskImgErr && (
                <img
                  src={studyDeskImg}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={() => setDeskImgErr(true)}
                  className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-[#065F46]/95 via-[#065F46]/85 to-emerald-950/80 pointer-events-none" />

              <div className="relative z-10 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-amber-300">
                    “Assalamu Alaikum” Guided AI Study Tutor · Step-by-Step
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-emerald-100 tabular-nums">
                      Focus: {formatTimer(studySeconds)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStudyTimerActive((v) => !v)}
                      className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium text-white"
                    >
                      {studyTimerActive ? 'Pause' : 'Start Timer'}
                    </button>
                    {studySeconds >= 30 && (
                      <button
                        type="button"
                        disabled={loggingStudy}
                        onClick={() => void handleLogStudyTimer()}
                        className="px-2.5 py-1 rounded-lg bg-[#D97706] hover:bg-amber-600 text-xs font-semibold text-white"
                      >
                        Save Time
                      </button>
                    )}
                  </div>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-semibold leading-tight [text-wrap:balance]">
                  Assalamu Alaikum {studentName}! Ready to learn?
                </h1>

                <p className="text-sm text-emerald-100 max-w-xl">
                  Snap a photo of any homework question or type a doubt. Your
                  tutor guides you through Step 1, Step 2, Step 3 with helpful
                  questions so you truly master the concept.
                </p>

                {/* Two Required Primary Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleImagePick(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold transition-colors min-h-[46px]"
                  >
                    <Camera className="w-4 h-4" />
                    Upload/Snap Homework Question
                  </button>
                  <button
                    type="button"
                    onClick={() => doubtInputRef.current?.focus()}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-[#065F46] hover:bg-emerald-50 text-sm font-semibold transition-colors min-h-[46px]"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Ask a Doubt
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLiveVoice(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-semibold transition-colors min-h-[46px]"
                  >
                    <Radio className="w-4 h-4 text-amber-300" />
                    Live Voice Coach
                  </button>
                </div>
              </div>
            </div>

            {/* Subject Filter Bar */}
            <div className="px-4 sm:px-6 py-3 bg-[#FAF8F5] dark:bg-[#042F2E] border-b border-stone-100 dark:border-[#F59E0B]/15 flex items-center justify-between gap-3 overflow-x-auto">
              <div className="flex items-center gap-1.5">
                {SUBJECTS.map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSelectedSubject(subj)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] ${
                      selectedSubject === subj
                        ? 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                        : 'bg-white dark:bg-[#064E3B] text-slate-600 dark:text-emerald-100 border border-stone-200 dark:border-[#F59E0B]/20 hover:bg-stone-100'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={loggingStudy}
                onClick={() => void handleLogStudyTimer(10)}
                className="text-xs font-semibold text-[#065F46] dark:text-[#F59E0B] hover:underline whitespace-nowrap shrink-0"
              >
                + Log 10m Session
              </button>
            </div>

            {/* Conversation Stream */}
            <div className="p-5 sm:p-6 space-y-4 max-h-[420px] overflow-y-auto bg-[#FCFDFC] dark:bg-[#053834]">
              {tutorMessages.length === 0 ? (
                <div className="py-8 text-center space-y-2.5">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] mx-auto flex items-center justify-center">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    Start your guided study session
                  </p>
                  <p className="text-xs text-slate-500 dark:text-emerald-200/80 max-w-md mx-auto">
                    Try asking: &ldquo;How do I solve 3x + 7 = 22?&rdquo; or
                    &ldquo;Explain how friction works in Class 8 Science.&rdquo;
                  </p>
                </div>
              ) : (
                tutorMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.sender === 'student' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                        msg.sender === 'student'
                          ? 'bg-[#065F46] dark:bg-[#042F2E] text-white border dark:border-[#F59E0B]/30'
                          : 'bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/20 text-slate-800 dark:text-[#F8FAFC] shadow-2xs'
                      }`}
                    >
                      <p
                        className={`text-[11px] font-semibold mb-1 ${
                          msg.sender === 'student'
                            ? 'text-amber-300'
                            : 'text-[#065F46] dark:text-[#F59E0B]'
                        }`}
                      >
                        {msg.sender === 'student'
                          ? `${studentName} · ${msg.subject}${
                              msg.hasImage ? ' · Photo Attached' : ''
                            }`
                          : 'Qalbi OS AI Study Tutor'}
                      </p>
                      <div className="prose prose-sm max-w-none prose-p:my-1.5 prose-strong:text-inherit dark:prose-invert">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {askingTutor && (
                <div className="flex justify-start">
                  <div className="rounded-2xl px-4 py-3 bg-emerald-50 dark:bg-[#042F2E] border border-emerald-100 dark:border-[#F59E0B]/25 text-xs font-medium text-[#065F46] dark:text-amber-200">
                    Preparing your step-by-step guidance...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => void handleAskTutor(e)}
              className="p-4 sm:p-5 border-t border-stone-200 dark:border-[#F59E0B]/20 bg-white dark:bg-[#064E3B] space-y-3"
            >
              {imagePreview && (
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-stone-50 dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25">
                  <img
                    src={imagePreview}
                    alt="Homework question preview"
                    className="w-14 h-14 rounded-lg object-cover"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      Homework photo attached
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/80">
                      The tutor will inspect it and guide you step-by-step.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setImagePreview(null);
                      setImageBase64(null);
                      setImageMime(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    aria-label="Remove attached photo"
                    className="w-9 h-9 rounded-lg hover:bg-stone-200 dark:hover:bg-white/10 flex items-center justify-center text-slate-600 dark:text-emerald-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {tutorError && (
                <p className="text-xs text-red-700 dark:text-red-200 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2">
                  {tutorError}
                </p>
              )}

              <div className="flex items-end gap-2.5">
                <textarea
                  ref={doubtInputRef}
                  rows={2}
                  value={doubtText}
                  onChange={(e) => setDoubtText(e.target.value)}
                  placeholder={`Ask a ${selectedSubject} doubt or type your answer to the tutor's guiding question...`}
                  className="flex-1 px-4 py-3 rounded-2xl border border-stone-200 dark:border-[#F59E0B]/25 bg-stone-50/70 dark:bg-[#042F2E] focus:bg-white dark:focus:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B] resize-none"
                />
                <button
                  type="submit"
                  disabled={askingTutor || (!doubtText.trim() && !imageBase64)}
                  aria-label="Send doubt to AI Tutor"
                  className="h-12 px-5 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-40 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </section>

          {/* 30-Second "Teach Me Back" Voice Summary Card */}
          <TeachBackRecorder
            family={family}
            actorUid={actorUid}
            defaultSubject={selectedSubject}
            defaultTopic={
              family.homeworkTopic || `${selectedSubject} study topic`
            }
            recentNotes={teachBackNotes}
          />

          {/* Family Barakah Streaks & Sadaqah Challenge */}
          <FamilyBarakahBoard
            mode="student"
            family={family}
            actorUid={actorUid}
            toolkit={toolkit}
          />
          </div>

          {/* RIGHT 4 COLS: Habit Tracker + Upcoming Exams/Tuition + Device App Lock Gate */}
          <div className="lg:col-span-4 space-y-6">
            {/* Prayer Times & Auto Salah Pause Widget */}
            <PrayerTimesWidget
              studentCity={studentCity}
              prayerData={prayerData}
              prayerError={prayerError}
              countdown={countdown}
              prayersLoggedNames={prayersLoggedNames}
              autoPauseEnabled={autoSalahPause}
              onToggleAutoPause={handleToggleAutoSalahPause}
              onStartSalahPause={(prayerName) => setSalahOverlayPrayer(prayerName)}
            />

            {/* Habit Tracker Card */}
            <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                  Today’s Discipline · Synced Live
                </p>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
                  Daily Habit Tracker
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-[#042F2E] border border-emerald-100 dark:border-[#F59E0B]/20">
                  <p className="text-xs text-slate-600 dark:text-emerald-200/80">Study Minutes</p>
                  <p className="font-mono text-3xl font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums mt-1">
                    {studyMinutesToday}
                    <span className="text-xs font-sans font-normal text-slate-500 dark:text-emerald-200/70 ml-1">
                      min
                    </span>
                  </p>
                </div>
                <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-[#042F2E] border border-amber-100 dark:border-[#F59E0B]/20">
                  <p className="text-xs text-slate-600 dark:text-emerald-200/80">Prayers Done</p>
                  <p className="font-mono text-3xl font-semibold text-[#D97706] dark:text-[#F59E0B] tabular-nums mt-1">
                    {prayersCompletedToday}
                    <span className="text-base text-slate-400 dark:text-emerald-200/60">/5</span>
                  </p>
                </div>
              </div>

              {/* Safe Location Check-In & Battery / Safe-Arrival Pings */}
              <div className="pt-2 border-t border-stone-100 dark:border-emerald-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-emerald-200/80">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {batteryLevel !== null && batteryLevel < 15 ? (
                      <BatteryLow className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    ) : (
                      <BatteryMedium className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                    )}
                    {batteryLevel !== null
                      ? `Battery: ${batteryLevel}%${batteryCharging ? ' (Charging)' : ''}`
                      : 'Safe Arrival & Battery Guard Active'}
                  </span>
                  {safePlaces.length > 0 && (
                    <span className="text-[#065F46] dark:text-[#F59E0B] font-semibold">
                      {safePlaces.length} Safe Zone{safePlaces.length > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleShareCheckIn()}
                  className="w-full py-2.5 px-4 rounded-xl bg-stone-100 dark:bg-[#042F2E] hover:bg-stone-200 dark:hover:bg-[#042F2E]/80 border border-transparent dark:border-[#F59E0B]/25 text-slate-800 dark:text-[#F8FAFC] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors min-h-[44px]"
                >
                  <MapPin className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B]" />
                  {checkinStatus || 'Share Safe Location Check-In'}
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={simulatingPing}
                    onClick={() => void handleSimulateStudentPing('low_battery')}
                    className="py-2 px-2.5 rounded-xl bg-amber-50 dark:bg-[#042F2E] hover:bg-amber-100 dark:hover:bg-[#042F2E]/80 border border-amber-200 dark:border-[#F59E0B]/30 text-amber-950 dark:text-[#F59E0B] text-[11px] font-semibold transition-colors min-h-[36px] disabled:opacity-50"
                  >
                    Demo Low Battery
                  </button>
                  <button
                    type="button"
                    disabled={simulatingPing}
                    onClick={() => void handleSimulateStudentPing('safe_arrival')}
                    className="py-2 px-2.5 rounded-xl bg-emerald-50 dark:bg-[#042F2E] hover:bg-emerald-100 dark:hover:bg-[#042F2E]/80 border border-emerald-200 dark:border-emerald-700 text-[#065F46] dark:text-emerald-200 text-[11px] font-semibold transition-colors min-h-[36px] disabled:opacity-50"
                  >
                    Demo Safe Arrival
                  </button>
                </div>
              </div>
            </section>

            {/* Upcoming Exams & Tuition Timetable Countdowns */}
            <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                    Parent Timetable Reminders
                  </p>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    Exams &amp; Tuition
                  </h2>
                </div>
                <CalendarClock className="w-5 h-5 text-[#065F46] dark:text-[#F59E0B] shrink-0" />
              </div>

              {schedules.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-emerald-200/80 leading-relaxed">
                  No upcoming exams or tuition classes scheduled yet. Your parent
                  can add voice reminders from Parent Mode.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {schedules.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl border space-y-2 ${
                        item.revisedByStudent
                          ? 'bg-emerald-50/60 dark:bg-[#042F2E] border-emerald-200 dark:border-[#F59E0B]/35'
                          : 'bg-stone-50 dark:bg-[#042F2E] border-stone-200 dark:border-[#F59E0B]/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                            {item.subject} · {item.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-emerald-200/75 mt-0.5">
                            {item.displayDateTime}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono font-semibold text-[#D97706] dark:text-[#F59E0B] whitespace-nowrap shrink-0 tabular-nums">
                          {formatScheduleCountdown(item.scheduledIso)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-emerald-200/75 capitalize">
                          {item.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            void markScheduleRevised(
                              family,
                              actorUid,
                              item,
                              !item.revisedByStudent
                            ).catch((err) => {
                              setCheckinStatus(
                                formatReadableError(err, 'Could not update schedule status.')
                              );
                              setTimeout(() => setCheckinStatus(''), 4000);
                            });
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold transition-colors min-h-[32px] ${
                            item.revisedByStudent
                              ? 'bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white'
                              : 'bg-white dark:bg-[#064E3B] border border-stone-300 dark:border-[#F59E0B]/30 text-slate-700 dark:text-emerald-100 hover:border-[#065F46]'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {item.revisedByStudent ? 'Revised' : 'Mark Revised'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Device App Lock Gate Card (Homework-First Android Guard) */}
            <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                    Device App Gate
                  </p>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {hasActiveBonusPass
                      ? 'Bonus Pass Unlocked'
                      : isEffectivelyLocked
                        ? 'Entertainment Paused'
                        : isHomeworkUnlocked
                          ? 'Free Time Unlocked'
                          : 'App Access Normal'}
                  </h2>
                </div>
                {isEffectivelyLocked ? (
                  <Lock className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                ) : (
                  <Unlock className="w-5 h-5 text-[#065F46] dark:text-emerald-300 shrink-0" />
                )}
              </div>

              {/* Blocked Apps Grid */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-emerald-200/80">
                  {isEffectivelyLocked
                    ? 'Restricted Until Homework Quiz Passed (Tap to test lock):'
                    : hasActiveBonusPass
                      ? `Good Deed Bonus Pass Active (${formatTimer(bonusRemainingSec)} remaining):`
                      : 'Entertainment & Play Store:'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {BLOCKED_APPS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (isEffectivelyLocked) {
                            setBlockedAppAttempt(item.name);
                          }
                        }}
                        className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-2.5 min-h-[52px] ${
                          isEffectivelyLocked
                            ? 'bg-stone-100/90 dark:bg-[#042F2E]/70 border-stone-200 dark:border-emerald-800 text-slate-500 dark:text-emerald-200/70 hover:border-amber-300 dark:hover:border-[#F59E0B]/50'
                            : 'bg-emerald-50/40 dark:bg-[#042F2E] border-emerald-200 dark:border-[#F59E0B]/25 text-slate-900 dark:text-[#F8FAFC]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">
                            {item.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-emerald-200/75">
                            {isEffectivelyLocked ? 'Paused' : 'Allowed'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Always Allowed Essential Tools */}
              <div className="pt-3 border-t border-stone-100 dark:border-emerald-800 space-y-2">
                <p className="text-[11px] font-semibold text-[#065F46] dark:text-[#F59E0B]">
                  Always Accessible:
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-700 dark:text-emerald-100">
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                    AI Study Tutor
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                    Phone Calls
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                    Emergency SOS
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                    School Tools
                  </span>
                </div>
              </div>

              {isEffectivelyLocked && (
                <button
                  type="button"
                  onClick={() => setShowManualUnlockPin(true)}
                  className="w-full py-2.5 px-3 rounded-xl bg-stone-50 dark:bg-[#042F2E] hover:bg-stone-100 dark:hover:bg-[#042F2E]/80 border border-stone-200 dark:border-[#F59E0B]/30 text-xs font-medium text-slate-700 dark:text-emerald-100 inline-flex items-center justify-center gap-1.5 min-h-[42px]"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                  Manual Unlock (4-Digit Parent PIN)
                </button>
              )}
            </section>
          </div>
        </div>
        </>
        )}
      </main>

      {/* Floating Red SOS EMERGENCY Button (Bottom-Right Corner) */}
      <div className="fixed bottom-5 right-5 z-40">
        <button
          type="button"
          disabled={triggeringSos}
          onClick={() => void handleTriggerSos()}
          className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-2xl bg-red-600 hover:bg-red-700 active:scale-[0.97] text-white font-semibold text-sm shadow-lg shadow-red-900/25 transition-all min-h-[52px]"
        >
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>{triggeringSos ? 'Sending SOS...' : 'SOS EMERGENCY'}</span>
        </button>
      </div>

      {/* Automatic / Demo Salah & Focus Pause Overlay */}
      {salahOverlayPrayer && (
        <SalahPauseOverlay
          prayerName={salahOverlayPrayer}
          studentName={studentName}
          onHavePrayed={handleHavePrayed}
        />
      )}

      {/* Active SOS RED ALERT Overlay (Only dismissible by Parent 4-digit PIN) */}
      {family.safetyStatus === 'RED_ALERT' && (
        <SosEmergencyOverlay
          family={family}
          onDismissWithPin={async () => {
            try {
              await resolveSosEmergency(family, actorUid);
            } catch (err) {
              setCheckinStatus(formatReadableError(err, 'Could not resolve SOS alert.'));
              setTimeout(() => setCheckinStatus(''), 5000);
            }
          }}
        />
      )}

      {/* Blocked Entertainment App Calm Overlay */}
      {blockedAppAttempt && isEffectivelyLocked && (
        <AppLockOverlay
          appName={blockedAppAttempt}
          family={family}
          cooldownRemainingSec={cooldownRemainingSec}
          onClose={() => setBlockedAppAttempt(null)}
          onGoToTutor={() => {
            setBlockedAppAttempt(null);
            tutorSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
            doubtInputRef.current?.focus();
          }}
          onStartQuiz={() => {
            setBlockedAppAttempt(null);
            setShowQuizModal(true);
          }}
          onRequestParentUnlock={() => {
            setBlockedAppAttempt(null);
            setShowManualUnlockPin(true);
          }}
        />
      )}

      {/* Anti-Cheat 50% Unlock Verification Quiz Modal */}
      {showQuizModal && (
        <HomeworkQuizModal
          family={family}
          actorUid={actorUid}
          onClose={() => setShowQuizModal(false)}
          onReviewWeakTopics={handleReviewWeakTopics}
          onRequestManualUnlock={() => {
            setShowQuizModal(false);
            setShowManualUnlockPin(true);
          }}
          onPassed={handleQuizPassed}
        />
      )}

      {/* Student Exit Protection PIN Modal */}
      {showExitPinModal && (
        <PinPadModal
          title="Exit Student Mode"
          subtitle="Enter your Parent’s 4-digit Security PIN to leave Student Mode"
          familyCode={family.familyCode}
          pinHash={family.pinHash}
          onCancel={() => setShowExitPinModal(false)}
          onSuccess={() => {
            setShowExitPinModal(false);
            onVerifiedExit();
          }}
        />
      )}

      {/* Manual Homework Unlock PIN Modal */}
      {showManualUnlockPin && (
        <PinPadModal
          title="Parent Manual Unlock"
          subtitle="Enter 4-digit Parent PIN to lift the Homework App Lock manually"
          familyCode={family.familyCode}
          pinHash={family.pinHash}
          onCancel={() => setShowManualUnlockPin(false)}
          onSuccess={async () => {
            await manualUnlockHomework(family, actorUid);
            setShowManualUnlockPin(false);
          }}
        />
      )}

      {/* Real-Time Voice Study Coach Modal (Gemini 3.8 Live) */}
      {showLiveVoice && (
        <LiveVoiceAssistantModal
          mode="student"
          family={family}
          language={family.parentLanguage || 'en'}
          onClose={() => setShowLiveVoice(false)}
        />
      )}

      {/* 10-Minute Daily Math/Science Practice Quiz (+30m Reward Bank) */}
      {showDailyPracticeQuiz && (
        <PracticeQuizModal
          mode="daily_practice"
          family={family}
          actorUid={actorUid}
          onClose={() => setShowDailyPracticeQuiz(false)}
          onPassed={handleQuizPassed}
        />
      )}

      {/* Study Lock Dual-Gate Parent PIN Override Modal */}
      {showModuleOverridePin && (
        <PinPadModal
          title="Parent PIN Study Override"
          subtitle="Enter 4-digit Parent PIN to unlock Safe Video Vault & Halal Games today"
          familyCode={family.familyCode}
          pinHash={family.pinHash}
          onCancel={() => setShowModuleOverridePin(false)}
          onSuccess={async () => {
            try {
              sessionStorage.setItem(overrideStorageKey, '1');
            } catch {
              // Ignore storage failures
            }
            setLocalPinOverride(true);
            if (actorUid === family.parentUid) {
              await updateLockSettings(family, { manualUnlockOverride: true });
            }
            setShowModuleOverridePin(false);
          }}
        />
      )}
    </div>
  );
};
