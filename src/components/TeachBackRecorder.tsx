import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Mic,
  Play,
  RotateCcw,
  Send,
  Square,
} from 'lucide-react';
import { saveTeachBackNote } from '../lib/familyService';
import { formatReadableError } from '../lib/imageUtils';
import type { FamilyDoc, TeachBackNote } from '../lib/types';

interface TeachBackRecorderProps {
  family: FamilyDoc;
  actorUid: string;
  defaultSubject?: string;
  defaultTopic?: string;
  recentNotes?: TeachBackNote[];
  compact?: boolean;
  onSaved?: () => void;
}

const MAX_SECONDS = 30;
const WAVE_BAR_COUNT = 14;
const SPEAKING_CUES = ['Main concept', 'Key formula / rule', 'Example I solved'];

export const TeachBackRecorder: React.FC<TeachBackRecorderProps> = ({
  family,
  actorUid,
  defaultSubject = 'Science',
  defaultTopic = '',
  recentNotes = [],
  compact = false,
  onSaved,
}) => {
  const [topic, setTopic] = useState(
    defaultTopic || family.homeworkTopic || 'What I learned today'
  );
  const [subject, setSubject] = useState(
    defaultSubject || family.homeworkSubject || 'General Studies'
  );
  const [status, setStatus] = useState<
    'idle' | 'recording' | 'preview' | 'saving' | 'saved'
  >('idle');
  const [elapsed, setElapsed] = useState(0);
  const [recordedDuration, setRecordedDuration] = useState(0);
  const [waveLevels, setWaveLevels] = useState<number[]>(() =>
    Array(WAVE_BAR_COUNT).fill(18)
  );
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState('audio/webm');
  const [errorMsg, setErrorMsg] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    if (defaultTopic) setTopic(defaultTopic);
  }, [defaultTopic]);

  useEffect(() => {
    if (defaultSubject) setSubject(defaultSubject);
  }, [defaultSubject]);

  const cleanupVisualizer = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveLevels(Array(WAVE_BAR_COUNT).fill(18));
  };

  const cleanupTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      cleanupVisualizer();
      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== 'inactive'
      ) {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupTracks();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    cleanupVisualizer();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const startRecording = async () => {
    setErrorMsg('');
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setErrorMsg('Microphone recording is not supported on this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported(
        'audio/webm;codecs=opus'
      )
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : MediaRecorder.isTypeSupported('audio/ogg')
              ? 'audio/ogg'
              : '';

      const options: MediaRecorderOptions = preferredMime
        ? { mimeType: preferredMime, audioBitsPerSecond: 20000 }
        : { audioBitsPerSecond: 20000 };

      const recorder = new MediaRecorder(stream, options);
      chunksRef.current = [];
      startTimeRef.current = Date.now();
      setElapsed(0);
      setRecordedDuration(0);

      // Keep clean base MIME type for maximum cross-browser <audio> compatibility
      const rawMime = recorder.mimeType || preferredMime || 'audio/webm';
      setAudioMime(rawMime.split(';')[0] || 'audio/webm');

      // Attach live Web Audio API analyser for real-time voice bars
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const renderWave = () => {
            analyser.getByteFrequencyData(dataArray);
            const nextBars: number[] = [];
            for (let i = 0; i < WAVE_BAR_COUNT; i++) {
              const binIdx = Math.min(
                dataArray.length - 1,
                Math.floor((i / WAVE_BAR_COUNT) * (dataArray.length * 0.75))
              );
              const val = dataArray[binIdx] || 0;
              nextBars.push(Math.max(14, Math.min(100, Math.round((val / 255) * 100))));
            }
            setWaveLevels(nextBars);
            rafRef.current = requestAnimationFrame(renderWave);
          };
          rafRef.current = requestAnimationFrame(renderWave);
        }
      } catch {
        // Non-fatal if AudioContext is unavailable
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        cleanupVisualizer();
        cleanupTracks();

        const exactSecs = Math.max(
          1,
          Math.min(
            MAX_SECONDS,
            Math.round((Date.now() - startTimeRef.current) / 1000)
          )
        );
        setRecordedDuration(exactSecs);

        const blobType = (recorder.mimeType || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: blobType });
        if (blob.size < 400) {
          setErrorMsg(
            'Recording was too short. Please speak for at least 2 seconds.'
          );
          setStatus('idle');
          return;
        }

        const url = URL.createObjectURL(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return url;
        });

        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          const b64 = dataUrl.split(',')[1] || '';
          if (b64.length > 445000) {
            setErrorMsg(
              'Voice clip is slightly large. Please keep it under 30 seconds.'
            );
            setStatus('idle');
            return;
          }
          setAudioBase64(b64);
          setStatus('preview');
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setStatus('recording');

      timerRef.current = setInterval(() => {
        const secs = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsed(Math.min(MAX_SECONDS, secs));
        if (secs >= MAX_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch {
      cleanupVisualizer();
      cleanupTracks();
      setErrorMsg(
        'Please allow microphone access to record your 30-second summary.'
      );
      setStatus('idle');
    }
  };

  const handleReset = () => {
    setAudioBase64(null);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setElapsed(0);
    setRecordedDuration(0);
    setStatus('idle');
    setErrorMsg('');
  };

  const handleSave = async () => {
    if (!audioBase64) return;
    setStatus('saving');
    setErrorMsg('');
    try {
      await saveTeachBackNote(family, actorUid, {
        subject,
        topic: topic.trim() || 'Today’s Study Topic',
        durationSeconds: Math.max(1, recordedDuration || elapsed || 5),
        audioBase64,
        audioMimeType: audioMime,
      });
      setStatus('saved');
      onSaved?.();
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Could not send voice note.'));
      setStatus('preview');
    }
  };

  const remaining = Math.max(0, MAX_SECONDS - elapsed);

  return (
    <section
      className={`rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] shadow-sm transition-colors ${
        compact ? 'p-4 space-y-3 bg-emerald-50/60 dark:bg-[#042F2E]/80 rounded-2xl' : 'p-6 space-y-4'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            “Teach Me Back” · 30-Second Voice Summary
          </p>
          <h2
            className={`font-display font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5 ${
              compact ? 'text-base' : 'text-xl'
            }`}
          >
            Explain What You Learned to {family.parentName}
          </h2>
          <p className="text-xs text-slate-600 dark:text-emerald-100/80 mt-1">
            Teaching a concept aloud in 30 seconds locks it into memory and lets{' '}
            {family.parentName} listen with one tap.
          </p>
        </div>

        {status === 'recording' ? (
          <span className="font-mono text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-xl tabular-nums shrink-0 animate-pulse">
            0:{String(remaining).padStart(2, '0')} left
          </span>
        ) : (
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
            <Mic className="w-5 h-5" />
          </div>
        )}
      </div>

      {!compact && status === 'idle' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              maxLength={60}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (e.g. Science)"
              className="px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-stone-50/70 dark:bg-[#042F2E] focus:bg-white dark:focus:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
            />
            <input
              type="text"
              maxLength={180}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="What topic are you explaining?"
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-stone-50/70 dark:bg-[#042F2E] focus:bg-white dark:focus:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-emerald-200/80">
            <span className="font-semibold text-slate-600 dark:text-emerald-100">Try covering:</span>
            {SPEAKING_CUES.map((cue) => (
              <span
                key={cue}
                className="px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] font-medium"
              >
                {cue}
              </span>
            ))}
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-100 rounded-xl px-3.5 py-2.5">
          {errorMsg}
        </p>
      )}

      {status === 'idle' && (
        <button
          type="button"
          onClick={() => void startRecording()}
          className="w-full py-3.5 px-4 rounded-2xl bg-[#065F46] hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors min-h-[48px] shadow-xs"
        >
          <Mic className="w-4 h-4 text-amber-300" />
          Record 30-Sec Teach-Me-Back Summary
        </button>
      )}

      {status === 'recording' && (
        <div className="space-y-3 p-4 rounded-2xl bg-emerald-950 text-white">
          {/* Live Microphone Waveform Visualizer */}
          <div
            className="flex items-center justify-center gap-1.5 h-12"
            aria-label="Recording voice audio levels"
          >
            {waveLevels.map((lvl, idx) => (
              <span
                key={idx}
                className="w-1.5 rounded-full bg-amber-300 transition-all duration-75"
                style={{ height: `${Math.max(16, lvl)}%` }}
              />
            ))}
          </div>

          <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-[#D97706] transition-all duration-200"
              style={{
                width: `${Math.min(100, (elapsed / MAX_SECONDS) * 100)}%`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={stopRecording}
            className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 min-h-[46px]"
          >
            <Square className="w-4 h-4 fill-current" />
            Stop Recording ({elapsed}s / {MAX_SECONDS}s)
          </button>
        </div>
      )}

      {(status === 'preview' || status === 'saving') && audioUrl && (
        <div className="space-y-3 p-4 rounded-2xl bg-emerald-50/70 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30">
          <div className="flex items-center justify-between text-xs font-semibold text-[#065F46] dark:text-[#F59E0B]">
            <span>Preview your {recordedDuration || elapsed}s voice summary</span>
            <span className="font-mono text-slate-500 dark:text-emerald-200/80">
              {subject}
            </span>
          </div>
          <div className="flex items-center gap-2 bg-white dark:bg-[#064E3B] p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-700">
            <Play className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B] shrink-0 ml-1" />
            <audio controls src={audioUrl} className="w-full h-9" />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={status === 'saving'}
              onClick={() => void handleSave()}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] hover:bg-emerald-900 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 min-h-[46px] disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {status === 'saving'
                ? 'Sending to Parent Hub...'
                : `Send to ${family.parentName}`}
            </button>
            <button
              type="button"
              disabled={status === 'saving'}
              onClick={handleReset}
              className="py-2.5 px-3.5 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-700 hover:bg-stone-50 dark:hover:bg-emerald-900 text-slate-700 dark:text-emerald-100 text-xs font-semibold inline-flex items-center gap-1.5 min-h-[46px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Re-record
            </button>
          </div>
        </div>
      )}

      {status === 'saved' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 rounded-2xl px-4 py-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46] dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            MashaAllah! Voice summary sent to {family.parentName}’s Parent Hub.
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B] hover:underline shrink-0 self-start sm:self-auto"
          >
            Record Another
          </button>
        </div>
      )}

      {/* Compact Recent Sent Clips Status (Student View) */}
      {!compact && recentNotes.length > 0 && (
        <div className="pt-3 border-t border-stone-100 dark:border-emerald-800/70 space-y-2">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-emerald-200/80">
            Recently Sent to {family.parentName} ({recentNotes.length})
          </p>
          <div className="space-y-1.5">
            {recentNotes.slice(0, 3).map((note) => (
              <div
                key={note.id}
                className="px-3 py-2 rounded-xl bg-stone-50 dark:bg-[#042F2E]/75 border border-stone-200/80 dark:border-emerald-800 flex items-center justify-between gap-2 text-xs"
              >
                <span className="truncate font-medium text-slate-800 dark:text-[#F8FAFC]">
                  {note.subject}: {note.topic}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${
                    note.listenedByParent ? 'text-[#065F46] dark:text-emerald-300' : 'text-[#D97706] dark:text-[#F59E0B]'
                  }`}
                >
                  <Headphones className="w-3 h-3" />
                  {note.listenedByParent
                    ? `${family.parentName} listened`
                    : `${note.durationSeconds}s · Sent`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
