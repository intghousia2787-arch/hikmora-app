import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';
import {
  logFocusSessionCompleted,
  logTabSwitchDistraction,
} from '../lib/familyService';
import { formatReadableError } from '../lib/imageUtils';
import type { FamilyDoc } from '../lib/types';

interface GuidedFocusTimerProps {
  family: FamilyDoc;
  actorUid: string;
  defaultSubject?: string;
  onSessionComplete?: (minutes: number) => void;
}

const PRESET_MINUTES = [15, 25, 45] as const;

export const GuidedFocusTimer: React.FC<GuidedFocusTimerProps> = ({
  family,
  actorUid,
  defaultSubject = 'Math',
  onSessionComplete,
}) => {
  const [presetMinutes, setPresetMinutes] = useState<number>(25);
  const [subject, setSubject] = useState<string>(defaultSubject);
  const [remainingSec, setRemainingSec] = useState<number>(25 * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [fullScreen, setFullScreen] = useState<boolean>(false);
  const [distractionPaused, setDistractionPaused] = useState<boolean>(false);
  const [distractionCount, setDistractionCount] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const lastDistractionLogRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const familyRef = useRef(family);
  familyRef.current = family;

  const playChime = useCallback((urgent: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(urgent ? 660 : 528, ctx.currentTime);
      osc.frequency.setValueAtTime(urgent ? 440 : 660, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.55);
      setTimeout(() => void ctx.close().catch(() => {}), 700);
    } catch {
      // AudioContext requires prior gesture
    }
  }, []);

  const selectPreset = (mins: number) => {
    setPresetMinutes(mins);
    setRemainingSec(mins * 60);
    setRunning(false);
    setDistractionPaused(false);
    setStatusMessage('');
    completedRef.current = false;
  };

  // Countdown tick
  useEffect(() => {
    if (!running || distractionPaused) return;
    const interval = setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, distractionPaused]);

  // Handle natural completion at 00:00
  useEffect(() => {
    if (remainingSec === 0 && running && !completedRef.current) {
      completedRef.current = true;
      setRunning(false);
      playChime(false);
      void logFocusSessionCompleted(familyRef.current, actorUid, presetMinutes, subject)
        .then(() => {
          setStatusMessage(
            `MashaAllah! Completed ${presetMinutes} min ${subject} focus session (+${presetMinutes} study min logged).`
          );
          onSessionComplete?.(presetMinutes);
        })
        .catch((err) => {
          setStatusMessage(
            formatReadableError(err, 'Session completed (could not sync).')
          );
        });
    }
  }, [actorUid, onSessionComplete, playChime, presetMinutes, remainingSec, running, subject]);

  // Tab-Switch / Blur Distraction Listener while focus session is active
  useEffect(() => {
    if (!running || distractionPaused) return;

    const triggerDistractionAlert = () => {
      const now = Date.now();
      if (now - lastDistractionLogRef.current < 1500) return;
      lastDistractionLogRef.current = now;

      setRunning(false);
      setDistractionPaused(true);
      setDistractionCount((c) => c + 1);
      playChime(true);

      void logTabSwitchDistraction(
        familyRef.current,
        actorUid,
        presetMinutes,
        subject
      ).catch(() => {});
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        triggerDistractionAlert();
      }
    };

    const onWindowBlur = () => {
      triggerDistractionAlert();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [actorUid, distractionPaused, playChime, presetMinutes, running, subject]);

  const totalSec = presetMinutes * 60;
  const elapsedSec = totalSec - remainingSec;
  const progress = totalSec > 0 ? elapsedSec / totalSec : 0;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progress);

  const minsText = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secsText = String(remainingSec % 60).padStart(2, '0');

  const handleLogPartialFocus = async () => {
    const elapsedMins = Math.floor(elapsedSec / 60);
    if (elapsedMins < 1) return;
    setRunning(false);
    try {
      await logFocusSessionCompleted(family, actorUid, elapsedMins, subject);
      setStatusMessage(`MashaAllah! Logged ${elapsedMins} focused minutes for ${subject}.`);
      onSessionComplete?.(elapsedMins);
      setRemainingSec(presetMinutes * 60);
    } catch (err) {
      setStatusMessage(formatReadableError(err, 'Could not save focus time.'));
    }
  };

  const containerClass = fullScreen
    ? 'fixed inset-0 z-50 bg-[#042F2E] text-white p-6 sm:p-10 flex flex-col items-center justify-center overflow-y-auto'
    : 'bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-5';

  return (
    <section className={containerClass}>
      <div className={fullScreen ? 'w-full max-w-xl space-y-6 text-center' : 'space-y-5'}>
        <div className="flex items-start justify-between gap-3 text-left">
          <div>
            <p
              className={`text-xs font-semibold ${
                fullScreen
                  ? 'text-amber-300'
                  : 'text-[#D97706] dark:text-[#F59E0B]'
              }`}
            >
              Guided Study Sanctuary · Tab-Switch Guard Active
            </p>
            <h2
              className={`font-display text-xl sm:text-2xl font-semibold mt-0.5 ${
                fullScreen ? 'text-white' : 'text-slate-900 dark:text-[#F8FAFC]'
              }`}
            >
              Guided Focus Timer
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setFullScreen((v) => !v)}
            aria-label={fullScreen ? 'Exit full screen' : 'Expand focus timer'}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold min-h-[38px] cursor-pointer ${
              fullScreen
                ? 'bg-white/15 hover:bg-white/25 text-white'
                : 'bg-stone-100 dark:bg-[#042F2E] text-slate-700 dark:text-emerald-100 hover:bg-stone-200'
            }`}
          >
            {fullScreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                Exit Full-Screen
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                Full-Screen
              </>
            )}
          </button>
        </div>

        {/* Preset durations & Subject */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-stone-100 dark:bg-[#042F2E] border border-stone-200/70 dark:border-[#F59E0B]/20">
            {PRESET_MINUTES.map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={running}
                onClick={() => selectPreset(mins)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[34px] cursor-pointer disabled:opacity-50 ${
                  presetMinutes === mins
                    ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                    : 'text-slate-700 dark:text-emerald-100'
                }`}
              >
                {mins} min
              </button>
            ))}
          </div>

          <select
            value={subject}
            disabled={running}
            onChange={(e) => setSubject(e.target.value)}
            aria-label="Focus subject"
            className={`px-3 py-2 rounded-xl border text-xs font-semibold min-h-[38px] ${
              fullScreen
                ? 'bg-[#064E3B] border-amber-300/35 text-white'
                : 'bg-white dark:bg-[#042F2E] border-stone-200 dark:border-[#F59E0B]/25 text-slate-800 dark:text-[#F8FAFC]'
            }`}
          >
            {['Math', 'Science', 'Coding', 'Exam Revision', 'Quran & Deen'].map(
              (s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              )
            )}
          </select>
        </div>

        {/* Calming Emerald SVG Progress Ring */}
        <div className="flex flex-col items-center justify-center py-3">
          <div className="relative w-40 h-40 flex items-center justify-center">
            <svg className="w-40 h-40 -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={fullScreen ? 'rgba(255,255,255,0.14)' : 'rgba(6,95,70,0.12)'}
                strokeWidth="10"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={distractionPaused ? '#D97706' : fullScreen ? '#F59E0B' : '#065F46'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={`font-mono text-3xl font-bold tabular-nums ${
                  fullScreen ? 'text-white' : 'text-[#065F46] dark:text-[#F59E0B]'
                }`}
              >
                {minsText}:{secsText}
              </span>
              <span
                className={`text-[11px] font-medium mt-0.5 ${
                  fullScreen ? 'text-emerald-200' : 'text-slate-500 dark:text-emerald-200/80'
                }`}
              >
                {distractionPaused
                  ? 'Paused · Tab Switch'
                  : running
                    ? 'Stay Focused'
                    : 'Ready'}
              </span>
            </div>
          </div>
        </div>

        {/* Distraction Alert Notice */}
        {distractionPaused && (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-[#F59E0B]/50 text-left space-y-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-950 dark:text-amber-200">
                  Tab-Switch Distraction Alert Logged to Parent Hub
                </p>
                <p className="text-xs text-amber-900 dark:text-amber-100/90 mt-0.5">
                  You left the Qalbi OS study tab during your {presetMinutes}-minute{' '}
                  {subject} session. Stay on this screen and tap Resume Focus to continue.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDistractionPaused(false);
                setRunning(true);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-xs font-semibold min-h-[42px] cursor-pointer"
            >
              Resume Focus
            </button>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {!distractionPaused && (
            <button
              type="button"
              onClick={() => {
                if (remainingSec === 0) setRemainingSec(presetMinutes * 60);
                completedRef.current = false;
                setStatusMessage('');
                setRunning((r) => !r);
              }}
              className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold min-h-[44px] cursor-pointer ${
                running
                  ? 'bg-amber-100 text-amber-950 hover:bg-amber-200'
                  : fullScreen
                    ? 'bg-[#F59E0B] text-slate-950 hover:bg-amber-400'
                    : 'bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white'
              }`}
            >
              {running ? (
                <>
                  <Pause className="w-4 h-4" />
                  Pause Session
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  {elapsedSec > 0 && remainingSec > 0
                    ? 'Continue Focus'
                    : `Start ${presetMinutes}-Min Focus`}
                </>
              )}
            </button>
          )}

          {elapsedSec >= 60 && remainingSec > 0 && (
            <button
              type="button"
              onClick={() => void handleLogPartialFocus()}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 text-[#065F46] dark:text-[#F59E0B] text-xs font-semibold min-h-[44px] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Finish &amp; Log ({Math.floor(elapsedSec / 60)}m)
            </button>
          )}

          <button
            type="button"
            onClick={() => selectPreset(presetMinutes)}
            aria-label="Reset focus timer"
            className={`inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl text-xs font-semibold min-h-[44px] cursor-pointer ${
              fullScreen
                ? 'bg-white/10 hover:bg-white/20 text-white'
                : 'bg-stone-100 dark:bg-[#042F2E] text-slate-700 dark:text-emerald-100 hover:bg-stone-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>

        <div
          className={`flex flex-wrap items-center justify-between gap-2 text-[11px] pt-2 border-t ${
            fullScreen
              ? 'border-white/15 text-emerald-200'
              : 'border-stone-100 dark:border-emerald-800 text-slate-500 dark:text-emerald-200/80'
          }`}
        >
          <span className="inline-flex items-center gap-1">
            <Timer className="w-3.5 h-3.5" />
            Tab switches pause timer &amp; alert Parent Dashboard
          </span>
          <span className="font-mono tabular-nums">
            Session switches: {distractionCount}
          </span>
        </div>

        {statusMessage && (
          <p className="text-xs font-semibold text-[#065F46] dark:text-[#F59E0B]">
            {statusMessage}
          </p>
        )}
      </div>
    </section>
  );
};
