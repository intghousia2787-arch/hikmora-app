import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatteryCharging,
  BatteryLow,
  BatteryMedium,
  CalendarClock,
  CheckCircle2,
  Gift,
  MapPin,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  acknowledgeEngagementPing,
  addScheduleItem,
  deleteScheduleItem,
  grantBonusPlayPass,
  reportBatteryAndArrivalPing,
} from '../lib/familyService';
import { formatReadableError, parseApiJson } from '../lib/imageUtils';
import { getTodayDateKey } from '../lib/prayerUtils';
import {
  DEFAULT_PARENT_VOICE,
  playAudioPayload,
  preparePlayableAudio,
  speakNaturalBrowserVoice,
  stopAllBrowserSpeech,
  type ActiveAudioHandle,
  type ParentVoiceId,
} from '../lib/speechAudio';
import type { ParentCopy } from '../lib/i18n';
import type {
  EngagementState,
  FamilyDoc,
  SafePlace,
  ScheduleCategory,
  ScheduleItem,
  SupportedLanguage,
  TeachBackNote,
} from '../lib/types';
import { TeachBackPlayerCard } from './TeachBackPlayerCard';

interface ParentEngagementHubProps {
  family: FamilyDoc;
  actorUid: string;
  language: SupportedLanguage;
  copy: ParentCopy;
  teachBackNotes: TeachBackNote[];
  schedules: ScheduleItem[];
  safePlaces: SafePlace[];
  engagement: EngagementState | null;
  voiceName?: ParentVoiceId;
}

const GOOD_DEED_REASONS = [
  'Helped at home',
  'Prayed on time',
  'Respectful adab',
  'Extra revision',
];

export const ParentEngagementHub: React.FC<ParentEngagementHubProps> = ({
  family,
  actorUid,
  language,
  copy,
  teachBackNotes,
  schedules,
  safePlaces,
  engagement,
  voiceName = DEFAULT_PARENT_VOICE,
}) => {
  const studentName = family.studentName || 'your child';
  const [nowTick, setNowTick] = useState(() => Date.now());

  // 2. Exam & Tuition Voice Schedule State
  const [isRecordingSched, setIsRecordingSched] = useState(false);
  const [extractingSched, setExtractingSched] = useState(false);
  const [typedSchedule, setTypedSchedule] = useState('');
  const [scheduleFeedback, setScheduleFeedback] = useState('');
  const [scheduleError, setScheduleError] = useState('');
  const [speakingEvening, setSpeakingEvening] = useState(false);
  const [eveningTranscript, setEveningTranscript] = useState('');
  const schedRecorderRef = useRef<MediaRecorder | null>(null);
  const schedStreamRef = useRef<MediaStream | null>(null);
  const schedChunksRef = useRef<Blob[]>([]);
  const autoEveningTriggeredRef = useRef<string>('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeSpeakHandleRef = useRef<ActiveAudioHandle | null>(null);
  const speakSeqRef = useRef(0);

  // 3. Low-Battery & Safe-Arrival Ping State
  const [pingTranscript, setPingTranscript] = useState('');
  const [speakingPing, setSpeakingPing] = useState(false);
  const [simulatingPing, setSimulatingPing] = useState(false);
  const lastSpokenPingIdRef = useRef<string>('');

  // 4. Bonus Play Pass State
  const [selectedReason, setSelectedReason] = useState(GOOD_DEED_REASONS[0]);
  const [grantingPass, setGrantingPass] = useState(false);
  const [passSentToast, setPassSentToast] = useState(false);

  // Live 1-second tick for Bonus Pass countdown
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Cleanup recorder, microphone stream, timers, and speech on unmount
  useEffect(() => {
    return () => {
      speakSeqRef.current += 1;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (activeSpeakHandleRef.current) {
        activeSpeakHandleRef.current.stop();
        activeSpeakHandleRef.current = null;
      }
      if (schedRecorderRef.current && schedRecorderRef.current.state !== 'inactive') {
        try {
          schedRecorderRef.current.onstop = null;
          schedRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors
        }
      }
      if (schedStreamRef.current) {
        schedStreamRef.current.getTracks().forEach((t) => t.stop());
        schedStreamRef.current = null;
      }
      stopAllBrowserSpeech();
    };
  }, []);

  const speakText = useCallback(
    async (
      text: string,
      options?: {
        unlockedAudio?: HTMLAudioElement | null;
        allowGeminiTts?: boolean;
        kind?: string;
        onEnd?: () => void;
      }
    ) => {
      const onEnd = options?.onEnd;
      if (!text) {
        onEnd?.();
        return;
      }

      const seq = ++speakSeqRef.current;
      if (activeSpeakHandleRef.current) {
        activeSpeakHandleRef.current.stop();
        activeSpeakHandleRef.current = null;
      }
      stopAllBrowserSpeech();

      const fallbackBrowser = () => {
        void speakNaturalBrowserVoice({
          text,
          locale: copy.speechLocale,
          voiceId: voiceName,
          onEnd,
          onError: onEnd,
        });
      };

      if (!options?.allowGeminiTts) {
        fallbackBrowser();
        return;
      }

      try {
        const res = await fetch('/api/voice/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            language,
            voiceName,
            kind: options.kind || 'update',
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          audioBase64?: string | null;
          mimeType?: string | null;
        };
        if (speakSeqRef.current !== seq) return;

        if (data.audioBase64) {
          const handle = await playAudioPayload({
            unlockedAudio: options.unlockedAudio,
            audioBase64: data.audioBase64,
            mimeType: data.mimeType,
            onEnded: () => {
              if (speakSeqRef.current === seq) {
                activeSpeakHandleRef.current = null;
                onEnd?.();
              }
            },
            onError: () => {
              if (speakSeqRef.current === seq) {
                activeSpeakHandleRef.current = null;
                fallbackBrowser();
              }
            },
          });
          if (speakSeqRef.current === seq) {
            activeSpeakHandleRef.current = handle;
          } else {
            handle.stop();
          }
          return;
        }
      } catch {
        // Fall through to natural browser speech
      }

      if (speakSeqRef.current === seq) {
        fallbackBrowser();
      }
    },
    [copy.speechLocale, language, voiceName]
  );

  // --- Feature 2: Voice Schedule & Exam Reminder + Evening Spoken Status Update ---
  const submitScheduleExtraction = async (payload: {
    audioBase64?: string;
    audioMimeType?: string;
    transcriptText?: string;
  }) => {
    setExtractingSched(true);
    setScheduleError('');
    setScheduleFeedback('');
    try {
      const res = await fetch('/api/schedule/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          language,
          currentIso: new Date().toISOString(),
        }),
      });
      const data = await parseApiJson<{
        title?: string;
        subject?: string;
        category?: ScheduleCategory;
        scheduledIso?: string;
        displayDateTime?: string;
        spokenNote?: string;
      }>(res, 'Could not understand schedule reminder.');
      if (!data.title) {
        throw new Error('Could not understand schedule reminder.');
      }

      await addScheduleItem(family, actorUid, {
        title: data.title,
        subject: data.subject || 'General',
        category: data.category || 'exam',
        scheduledIso: data.scheduledIso || new Date(Date.now() + 86400000).toISOString(),
        displayDateTime: data.displayDateTime || 'Upcoming',
        spokenNote: data.spokenNote || data.title,
      });

      setTypedSchedule('');
      setScheduleFeedback(
        `Saved: ${data.title} (${data.displayDateTime})`
      );
      if (data.spokenNote) {
        void speakText(data.spokenNote, { allowGeminiTts: false });
      }
    } catch (err) {
      setScheduleError(
        formatReadableError(err, 'Unable to save schedule alert.')
      );
    } finally {
      setExtractingSched(false);
    }
  };

  const handleToggleScheduleMic = async () => {
    if (isRecordingSched) {
      schedRecorderRef.current?.stop();
      setIsRecordingSched(false);
      return;
    }

    setScheduleError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setScheduleError('Microphone unavailable — type the exam/tuition date below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      schedStreamRef.current = stream;
      const mime = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
          ? 'audio/mp4'
          : '';
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      schedChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) schedChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (schedStreamRef.current === stream) {
          schedStreamRef.current = null;
        }
        const blob = new Blob(schedChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });
        if (blob.size < 256) {
          setScheduleError('Voice note was too short. Please speak clearly or type below.');
          return;
        }
        if (blob.size > 10 * 1024 * 1024) {
          setScheduleError('Voice note exceeded 10 MB. Please record a brief reminder.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const b64 = String(reader.result || '').split(',')[1];
          if (b64) {
            void submitScheduleExtraction({
              audioBase64: b64,
              audioMimeType: recorder.mimeType || 'audio/webm',
            });
          } else {
            setScheduleError('Could not read recorded voice note. Please type below.');
          }
        };
        reader.readAsDataURL(blob);
      };
      schedRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingSched(true);
    } catch {
      setScheduleError('Please allow microphone access or type the exam reminder below.');
    }
  };

  const playEveningRevisionUpdate = useCallback(
    async (fromUserGesture = false) => {
      const unlockedAudio = fromUserGesture ? preparePlayableAudio() : null;
      setSpeakingEvening(true);
      try {
        const res = await fetch('/api/voice/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'evening_revision',
            language,
            studentName,
            schedules: schedules.slice(0, 6).map((s) => ({
              title: s.title,
              subject: s.subject,
              displayDateTime: s.displayDateTime,
              revisedByStudent: s.revisedByStudent,
            })),
          }),
        });
        const data = await parseApiJson<{ transcript?: string }>(
          res,
          'Evening status update unavailable.'
        );
        const text =
          data.transcript ||
          `Assalamu Alaikum! Evening update for ${studentName}.`;
        setEveningTranscript(text);
        await speakText(text, {
          unlockedAudio,
          allowGeminiTts: fromUserGesture,
          kind: 'evening_revision',
          onEnd: () => setSpeakingEvening(false),
        });
      } catch {
        setSpeakingEvening(false);
      }
    },
    [language, schedules, speakText, studentName]
  );

  // Automatic evening spoken status check once per evening (>= 18:00 local) if schedules exist
  useEffect(() => {
    const now = new Date();
    const dayKey = getTodayDateKey();
    if (
      now.getHours() >= 18 &&
      schedules.length > 0 &&
      autoEveningTriggeredRef.current !== dayKey
    ) {
      autoEveningTriggeredRef.current = dayKey;
      void playEveningRevisionUpdate(false);
    }
  }, [playEveningRevisionUpdate, schedules.length]);

  // --- Feature 3: Calm Spoken Voice Ping for Low-Battery & Safe-Arrival ---
  const speakActivePing = useCallback(
    async (eng: EngagementState, fromUserGesture = false) => {
      if (eng.pingType === 'none') return;
      const unlockedAudio = fromUserGesture ? preparePlayableAudio() : null;
      setSpeakingPing(true);
      try {
        const res = await fetch('/api/voice/ping', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: eng.pingType,
            language,
            studentName,
            batteryLevel: eng.batteryLevel >= 0 ? eng.batteryLevel : 12,
            placeName: eng.pingPlaceName || 'School',
            placeCategory:
              eng.pingPlaceCategory !== 'none' ? eng.pingPlaceCategory : 'school',
          }),
        });
        const data = await parseApiJson<{ transcript?: string }>(
          res,
          'Ping announcement unavailable.'
        );
        const spoken = data.transcript || eng.pingMessage;
        setPingTranscript(spoken);
        await speakText(spoken, {
          unlockedAudio,
          allowGeminiTts: fromUserGesture,
          kind: eng.pingType,
          onEnd: () => setSpeakingPing(false),
        });
      } catch {
        setPingTranscript(eng.pingMessage);
        await speakText(eng.pingMessage, {
          unlockedAudio,
          allowGeminiTts: fromUserGesture,
          kind: eng.pingType,
          onEnd: () => setSpeakingPing(false),
        });
      }
    },
    [language, speakText, studentName]
  );

  // Auto-speak calm voice ping in parent's language whenever a fresh unacknowledged ping arrives
  useEffect(() => {
    if (
      engagement &&
      engagement.pingType !== 'none' &&
      !engagement.pingAcknowledged &&
      engagement.pingId &&
      lastSpokenPingIdRef.current !== engagement.pingId
    ) {
      lastSpokenPingIdRef.current = engagement.pingId;
      void speakActivePing(engagement, false);
    }
  }, [engagement, speakActivePing]);

  const handleSimulateLowBattery = async () => {
    setSimulatingPing(true);
    try {
      await reportBatteryAndArrivalPing(family, actorUid, {
        batteryLevel: 12,
        batteryCharging: false,
        pingType: 'low_battery',
        pingPlaceName: '',
        pingPlaceCategory: 'none',
        pingMessage: `${studentName}'s device battery dropped to 12%. Please remind them to plug in their charger.`,
      });
    } catch (err) {
      setScheduleError(formatReadableError(err, 'Could not simulate low-battery ping.'));
    } finally {
      setSimulatingPing(false);
    }
  };

  const handleSimulateSafeArrival = async (
    category: 'school' | 'tuition' | 'masjid'
  ) => {
    setSimulatingPing(true);
    try {
      const matched = safePlaces.find((p) => p.category === category);
      const label =
        matched?.name ||
        (category === 'school'
          ? 'Al-Huda High School'
          : category === 'tuition'
            ? 'Al-Ilm Tuition Center'
            : 'Masjid-e-Noor');
      const coords = matched
        ? { lat: matched.lat, lng: matched.lng }
        : {
            lat: family.lastLocationLat || 17.385,
            lng: family.lastLocationLng || 78.4867,
          };

      await reportBatteryAndArrivalPing(family, actorUid, {
        batteryLevel:
          engagement && engagement.batteryLevel >= 0
            ? engagement.batteryLevel
            : 78,
        batteryCharging: false,
        pingType: 'safe_arrival',
        pingPlaceName: label,
        pingPlaceCategory: category,
        pingMessage: `Alhamdulillah! ${studentName} arrived safely at ${label}.`,
        updateCoords: coords,
      });
    } catch (err) {
      setScheduleError(formatReadableError(err, 'Could not simulate safe-arrival ping.'));
    } finally {
      setSimulatingPing(false);
    }
  };

  // --- Feature 4: One-Tap 20-Min Bonus Play Pass ---
  const bonusRemainingSec = useMemo(() => {
    if (!engagement?.bonusPassExpiresAt) return 0;
    const exp = new Date(engagement.bonusPassExpiresAt).getTime();
    if (Number.isNaN(exp)) return 0;
    return Math.max(0, Math.ceil((exp - nowTick) / 1000));
  }, [engagement?.bonusPassExpiresAt, nowTick]);

  const handleSendBonusPass = async () => {
    setGrantingPass(true);
    try {
      await grantBonusPlayPass(family, actorUid, 20, selectedReason);
      setPassSentToast(true);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => setPassSentToast(false), 3500);
    } catch (err) {
      setScheduleError(formatReadableError(err, 'Could not send bonus play pass.'));
    } finally {
      setGrantingPass(false);
    }
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const batteryPct = engagement?.batteryLevel ?? -1;
  const hasUnreadPing =
    engagement &&
    engagement.pingType !== 'none' &&
    !engagement.pingAcknowledged;

  return (
    <div className="space-y-6">
      {/* Live Calm Voice Notification Banner for Low-Battery / Safe-Arrival Ping */}
      {hasUnreadPing && engagement && (
        <div
          className={`p-5 rounded-3xl border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            engagement.pingType === 'low_battery'
              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-500/40 text-amber-950 dark:text-amber-100'
              : 'bg-emerald-50 dark:bg-[#064E3B] border-emerald-300 dark:border-[#F59E0B]/40 text-emerald-950 dark:text-[#F8FAFC]'
          }`}
        >
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                engagement.pingType === 'low_battery'
                  ? 'bg-amber-200/70 dark:bg-amber-900/60 text-[#D97706] dark:text-[#F59E0B]'
                  : 'bg-emerald-200/70 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B]'
              }`}
            >
              {engagement.pingType === 'low_battery' ? (
                <BatteryLow className="w-6 h-6" />
              ) : (
                <MapPin className="w-6 h-6" />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide">
                {engagement.pingType === 'low_battery'
                  ? `Low-Battery Voice Ping (${engagement.batteryLevel}%)`
                  : `Safe-Arrival Ping · ${engagement.pingPlaceName}`}
              </p>
              <p className="text-sm font-medium mt-0.5">
                {pingTranscript || engagement.pingMessage}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={speakingPing}
              onClick={() => void speakActivePing(engagement, true)}
              className="px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 min-h-[42px] cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              {speakingPing ? 'Speaking...' : `Speak (${copy.nativeLabel})`}
            </button>
            <button
              type="button"
              onClick={() => void acknowledgeEngagementPing(family.familyCode)}
              className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/30 hover:bg-stone-50 dark:hover:bg-[#042F2E]/80 text-slate-700 dark:text-[#F8FAFC] text-xs font-semibold min-h-[42px]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* 2x2 Parent Engagement Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* FEATURE 4: One-Tap "Bonus Play Pass" for Good Deeds */}
        <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm flex flex-col justify-between space-y-5 transition-colors">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                  Positive Islamic Reinforcement
                </p>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
                  Good Deed Bonus Play Pass
                </h2>
              </div>
              <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-[#042F2E] text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
                <Gift className="w-5 h-5" />
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-emerald-100/80">
              Reward {studentName} immediately with 20 minutes of unlocked entertainment &amp; games for good character or helping at home.
            </p>

            {/* Quick Good Deed Reason Selector */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {GOOD_DEED_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setSelectedReason(reason)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors min-h-[34px] ${
                    selectedReason === reason
                      ? 'bg-emerald-950 dark:bg-[#F59E0B] text-white dark:text-slate-950'
                      : 'bg-stone-100 dark:bg-[#042F2E] text-slate-700 dark:text-emerald-100 hover:bg-stone-200 dark:hover:bg-[#042F2E]/80'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {bonusRemainingSec > 0 && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/35 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46] dark:text-[#F8FAFC]">
                  <Sparkles className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
                  <span>
                    Active Pass: {engagement?.bonusPassReason || 'Good Deeds'}
                  </span>
                </div>
                <span className="font-mono text-sm font-bold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
                  {formatCountdown(bonusRemainingSec)}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={grantingPass}
              onClick={() => void handleSendBonusPass()}
              className="w-full py-3.5 px-5 rounded-2xl bg-[#D97706] hover:bg-amber-600 active:scale-[0.99] text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 shadow-sm transition-all min-h-[52px] disabled:opacity-60"
            >
              <Gift className="w-5 h-5" />
              {grantingPass
                ? 'Sending Bonus Pass...'
                : 'Send 20-Min Bonus Play Pass'}
            </button>

            {passSentToast && (
              <p className="text-xs font-semibold text-[#065F46] dark:text-emerald-300 text-center">
                MashaAllah! 20-Minute Good Deed Bonus Pass sent live to {studentName}’s screen.
              </p>
            )}
          </div>
        </section>

        {/* FEATURE 1: "Teach Me Back" 30-Second Student Voice Summary Player */}
        <TeachBackPlayerCard
          family={family}
          teachBackNotes={teachBackNotes}
        />

        {/* FEATURE 2: Exam & Tuition Timetable Voice Alerts */}
        <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-4 transition-colors">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                AI Voice Schedule Extraction · {copy.nativeLabel}
              </p>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
                Exam &amp; Tuition Timetable Voice Alerts
              </h2>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-[#042F2E] text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={extractingSched}
              onClick={() => void handleToggleScheduleMic()}
              className={`flex-1 py-3 px-4 rounded-2xl font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 transition-colors min-h-[48px] ${
                isRecordingSched
                  ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                  : 'bg-[#065F46] dark:bg-[#042F2E] hover:bg-emerald-900 text-white border border-transparent dark:border-[#F59E0B]/30'
              }`}
            >
              {isRecordingSched ? (
                <>
                  <Square className="w-4 h-4 fill-current" />
                  Stop &amp; Save Voice Reminder
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 text-amber-300" />
                  {extractingSched
                    ? 'Extracting Date & Time...'
                    : 'Voice Schedule & Exam Reminder'}
                </>
              )}
            </button>

            <button
              type="button"
              disabled={speakingEvening}
              onClick={() => void playEveningRevisionUpdate(true)}
              className="py-3 px-4 rounded-2xl bg-amber-50 dark:bg-[#042F2E] hover:bg-amber-100 dark:hover:bg-[#042F2E]/80 border border-amber-200 dark:border-[#F59E0B]/30 text-amber-950 dark:text-[#F59E0B] font-semibold text-xs inline-flex items-center justify-center gap-1.5 min-h-[48px] shrink-0 cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
              {speakingEvening ? 'Speaking...' : 'Evening Status Update'}
            </button>
          </div>

          {/* Quick Text Input Fallback for Exam/Tuition */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (typedSchedule.trim()) {
                void submitScheduleExtraction({ transcriptText: typedSchedule.trim() });
              }
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              maxLength={180}
              value={typedSchedule}
              onChange={(e) => setTypedSchedule(e.target.value)}
              placeholder='Or type: "Math exam Friday 9 AM" or "Science tuition tomorrow 5 PM"'
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
            />
            <button
              type="submit"
              disabled={extractingSched || !typedSchedule.trim()}
              className="px-4 py-2.5 rounded-xl bg-stone-900 dark:bg-[#F59E0B] hover:bg-slate-800 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-semibold disabled:opacity-40"
            >
              Add
            </button>
          </form>

          {scheduleFeedback && (
            <p className="text-xs font-semibold text-[#065F46] dark:text-emerald-200 bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200/70 dark:border-emerald-700 rounded-xl px-3 py-2">
              {scheduleFeedback}
            </p>
          )}
          {scheduleError && (
            <p className="text-xs text-red-700 dark:text-red-200 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-500/40 rounded-xl px-3 py-2">
              {scheduleError}
            </p>
          )}
          {eveningTranscript && (
            <p className="text-xs text-slate-700 dark:text-emerald-100 bg-amber-50/70 dark:bg-[#042F2E] border border-amber-200 dark:border-[#F59E0B]/30 rounded-xl px-3.5 py-2.5">
              <strong className="dark:text-[#F59E0B]">Evening Voice Update:</strong> &ldquo;{eveningTranscript}&rdquo;
            </p>
          )}

          {/* Active Timetable List */}
          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {schedules.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-emerald-200/80 py-2">
                Speak in Telugu, Urdu, Hindi, or English to schedule an exam or tuition reminder.
              </p>
            ) : (
              schedules.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/75 border border-stone-200 dark:border-emerald-800 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-700 text-slate-700 dark:text-emerald-100">
                        {item.category}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-emerald-200/80 mt-1">
                      {item.subject} · {item.displayDateTime}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg ${
                        item.revisedByStudent
                          ? 'bg-emerald-100 dark:bg-emerald-900/60 text-[#065F46] dark:text-emerald-200'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      {item.revisedByStudent && <CheckCircle2 className="w-3 h-3" />}
                      {item.revisedByStudent ? 'Revised' : 'Not Revised'}
                    </span>
                    <button
                      type="button"
                      aria-label="Delete schedule item"
                      onClick={() =>
                        void deleteScheduleItem(family.familyCode, item.id).catch(
                          (err) =>
                            setScheduleError(
                              formatReadableError(err, 'Could not delete schedule item.')
                            )
                        )
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* FEATURE 3: Low-Battery & Safe-Arrival Ping Card */}
        <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm flex flex-col justify-between space-y-4 transition-colors">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#065F46] dark:text-[#F59E0B]">
                  Battery Status API &amp; Safe-Zone Geofence
                </p>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
                  Low-Battery &amp; Safe-Arrival Ping
                </h2>
              </div>
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  batteryPct >= 0 && batteryPct < 15
                    ? 'bg-red-50 text-red-600'
                    : 'bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B]'
                }`}
              >
                {engagement?.batteryCharging ? (
                  <BatteryCharging className="w-5 h-5" />
                ) : batteryPct >= 0 && batteryPct < 15 ? (
                  <BatteryLow className="w-5 h-5" />
                ) : (
                  <BatteryMedium className="w-5 h-5" />
                )}
              </div>
            </div>

            {/* Live Device Telemetry Strip */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/75 border border-stone-200 dark:border-emerald-800">
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/80">Student Battery</p>
                <p
                  className={`font-mono text-2xl font-semibold tabular-nums mt-0.5 ${
                    batteryPct >= 0 && batteryPct < 15
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-slate-900 dark:text-[#F8FAFC]'
                  }`}
                >
                  {batteryPct >= 0 ? `${batteryPct}%` : 'Monitoring'}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-emerald-200/70 mt-0.5">
                  {engagement?.batteryCharging
                    ? 'Charging'
                    : batteryPct >= 0 && batteryPct < 15
                      ? 'Below 15% alert active'
                      : 'Alert triggers < 15%'}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/75 border border-stone-200 dark:border-emerald-800">
                <p className="text-[11px] text-slate-500 dark:text-emerald-200/80">Saved Safe Zones</p>
                <p className="font-mono text-2xl font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums mt-0.5">
                  {safePlaces.length}
                </p>
                <p className="text-[10px] text-slate-500 dark:text-emerald-200/70 mt-0.5">
                  School · Tuition · Masjid
                </p>
              </div>
            </div>

            {engagement?.pingMessage && (
              <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-[#042F2E] border border-emerald-100 dark:border-[#F59E0B]/25 text-xs text-slate-700 dark:text-emerald-100">
                <span className="font-semibold text-[#065F46] dark:text-[#F59E0B]">Latest Ping: </span>
                {engagement.pingMessage}
              </div>
            )}
          </div>

          {/* Demo Testing Controls */}
          <div className="pt-3 border-t border-stone-100 dark:border-emerald-800 space-y-2">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-emerald-200/80">
              Simulate Low Battery / Safe Arrival (Triggers Calm Voice Alert in {copy.nativeLabel}):
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={simulatingPing}
                onClick={() => void handleSimulateLowBattery()}
                className="py-2.5 px-3 rounded-xl bg-amber-50 dark:bg-[#042F2E] hover:bg-amber-100 dark:hover:bg-[#042F2E]/80 border border-amber-200 dark:border-[#F59E0B]/30 text-amber-950 dark:text-[#F59E0B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[42px]"
              >
                <BatteryLow className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
                Simulate 12% Battery
              </button>
              <button
                type="button"
                disabled={simulatingPing}
                onClick={() => void handleSimulateSafeArrival('school')}
                className="py-2.5 px-3 rounded-xl bg-emerald-50 dark:bg-[#042F2E] hover:bg-emerald-100 dark:hover:bg-[#042F2E]/80 border border-emerald-200 dark:border-emerald-700 text-[#065F46] dark:text-emerald-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[42px]"
              >
                <MapPin className="w-4 h-4" />
                Arrived at School
              </button>
              <button
                type="button"
                disabled={simulatingPing}
                onClick={() => void handleSimulateSafeArrival('tuition')}
                className="py-2.5 px-3 rounded-xl bg-stone-100 dark:bg-[#042F2E]/80 hover:bg-stone-200 dark:hover:bg-[#042F2E] text-slate-800 dark:text-emerald-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[42px]"
              >
                <MapPin className="w-3.5 h-3.5 text-[#065F46] dark:text-emerald-300" />
                Arrived at Tuition
              </button>
              <button
                type="button"
                disabled={simulatingPing}
                onClick={() => void handleSimulateSafeArrival('masjid')}
                className="py-2.5 px-3 rounded-xl bg-stone-100 dark:bg-[#042F2E]/80 hover:bg-stone-200 dark:hover:bg-[#042F2E] text-slate-800 dark:text-emerald-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[42px]"
              >
                <MapPin className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                Arrived at Masjid
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
