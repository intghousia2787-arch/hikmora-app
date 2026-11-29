import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Lock,
  Mic,
  MicOff,
  Send,
  Unlock,
  Upload,
} from 'lucide-react';
import { assignDailyHomework } from '../lib/familyService';
import {
  formatReadableError,
  parseApiJson,
  prepareHomeworkImage,
} from '../lib/imageUtils';
import type { FamilyDoc, SupportedLanguage } from '../lib/types';

interface ParentHomeworkCardProps {
  family: FamilyDoc;
  actorUid: string;
  language: SupportedLanguage;
  onRequestManualUnlock: () => void;
  onSwitchToStudentMode?: () => void;
}

const FREE_TIME_OPTIONS = [
  { label: '60 min', minutes: 60 },
  { label: '2 hours', minutes: 120 },
  { label: 'Rest of Day', minutes: 480 },
];

export const ParentHomeworkCard: React.FC<ParentHomeworkCardProps> = ({
  family,
  actorUid,
  language,
  onRequestManualUnlock,
  onSwitchToStudentMode,
}) => {
  const [inputMode, setInputMode] = useState<'photo' | 'voice'>('photo');
  const [freeTimeMinutes, setFreeTimeMinutes] = useState(
    family.homeworkFreeTimeMinutes || 120
  );

  useEffect(() => {
    if (family.homeworkFreeTimeMinutes) {
      setFreeTimeMinutes(family.homeworkFreeTimeMinutes);
    }
  }, [family.homeworkFreeTimeMinutes]);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoBase64, setPhotoBase64] = useState<string | null>(null);
  const [photoMime, setPhotoMime] = useState<string | null>(null);

  const [photoNote, setPhotoNote] = useState('');
  const [optimizingPhoto, setOptimizingPhoto] = useState(false);

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [voiceAudioBase64, setVoiceAudioBase64] = useState<string | null>(null);
  const [voiceAudioMime, setVoiceAudioMime] = useState<string | null>(null);
  const [voiceTextNote, setVoiceTextNote] = useState('');

  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoNoteRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore recorder stop errors during unmount
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
    };
  }, []);

  const processSelectedFile = async (file: File) => {
    setError('');
    setSuccessMsg('');
    setOptimizingPhoto(true);
    try {
      const prepared = await prepareHomeworkImage(file);
      setPhotoPreview(prepared.dataUrl);
      setPhotoBase64(prepared.base64);
      setPhotoMime(prepared.mimeType);
    } catch (err) {
      setPhotoPreview(null);
      setPhotoBase64(null);
      setPhotoMime(null);
      setError(
        formatReadableError(err, 'Could not process the selected homework photo.')
      );
    } finally {
      setOptimizingPhoto(false);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value so picking the same file again still triggers onChange
    e.target.value = '';
    if (!file) return;
    await processSelectedFile(file);
  };

  const toggleRecording = async () => {
    setError('');
    setSuccessMsg('');
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      if (recordTimerRef.current) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      return;
    }

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError(
        'Microphone recording is unavailable in this browser. Type the homework topic below instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : MediaRecorder.isTypeSupported('audio/ogg')
              ? 'audio/ogg'
              : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (mediaStreamRef.current === stream) {
          mediaStreamRef.current = null;
        }
        const resolvedMime = (recorder.mimeType || preferredMime || 'audio/webm').split(';')[0];
        const blob = new Blob(audioChunksRef.current, { type: resolvedMime });
        if (blob.size < 256) {
          setError('Voice recording was too short. Please hold/speak for at least 1–2 seconds or type the topic below.');
          return;
        }
        if (blob.size > 10 * 1024 * 1024) {
          setError('Voice recording is too long. Please keep it under 60 seconds.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result || '');
          setVoiceAudioBase64(result.split(',')[1] || null);
          setVoiceAudioMime(resolvedMime);
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      setVoiceAudioBase64(null);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError(
        'Microphone permission was blocked. You can type the spoken homework topic below instead.'
      );
    }
  };

  const handleAssignSubmit = async () => {
    setError('');
    setSuccessMsg('');

    const hasPhoto = inputMode === 'photo' && Boolean(photoBase64);
    const hasPhotoNote = inputMode === 'photo' && Boolean(photoNote.trim());
    const hasVoice =
      inputMode === 'voice' &&
      (Boolean(voiceAudioBase64) || Boolean(voiceTextNote.trim()));

    if (!hasPhoto && !hasPhotoNote && !hasVoice) {
      setError(
        inputMode === 'photo'
          ? 'Please snap or upload a school diary / homework sheet photo (or type a homework topic note).'
          : 'Please record a voice assignment or enter the homework topic.'
      );
      return;
    }

    setExtracting(true);
    try {
      const res = await fetch('/api/homework/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: hasPhoto ? photoBase64 : undefined,
          imageMimeType: hasPhoto ? photoMime || 'image/jpeg' : undefined,
          audioBase64:
            inputMode === 'voice' && voiceAudioBase64
              ? voiceAudioBase64
              : undefined,
          audioMimeType:
            inputMode === 'voice' && voiceAudioMime ? voiceAudioMime : undefined,
          transcriptText:
            inputMode === 'voice'
              ? voiceTextNote.trim()
              : photoNote.trim() || undefined,
          language,
          studentClass: family.studentClass || 'Class 8',
        }),
      });

      const data = await parseApiJson<{
        subject?: string;
        topic?: string;
        concepts?: string[];
      }>(res, 'Could not extract homework concepts.');

      const resolvedTopic = (
        data.topic ||
        (inputMode === 'photo' ? photoNote.trim() : voiceTextNote.trim())
      ).trim();

      if (!resolvedTopic) {
        photoNoteRef.current?.focus();
        throw new Error(
          'Could not read homework text from the photo. Please type a short topic note below and submit again.'
        );
      }

      await assignDailyHomework(family, actorUid, {
        subject: data.subject || 'Daily Schoolwork',
        topic: resolvedTopic,
        concepts:
          Array.isArray(data.concepts) && data.concepts.length > 0
            ? data.concepts
            : [resolvedTopic],
        freeTimeMinutes,
      });

      setPhotoPreview(null);
      setPhotoBase64(null);
      setPhotoMime(null);
      setPhotoNote('');
      setVoiceAudioBase64(null);
      setVoiceTextNote('');
      setRecordSeconds(0);
      setSuccessMsg(
        `Device locked! Student entertainment apps are paused until they pass a 50% AI quiz on "${resolvedTopic}".`
      );
    } catch (err) {
      const msg = formatReadableError(
        err,
        'Unable to assign homework right now.'
      );
      setError(msg);
      if (msg.toLowerCase().includes('note below') || msg.toLowerCase().includes('clearer')) {
        photoNoteRef.current?.focus();
      }
    } finally {
      setExtracting(false);
    }
  };

  const isLocked = family.homeworkStatus === 'LOCKED_PENDING';
  const isUnlocked =
    family.homeworkStatus === 'UNLOCKED_PASSED' ||
    family.homeworkStatus === 'UNLOCKED_MANUAL';

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 sm:p-7 shadow-sm space-y-5 transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            Homework-First App Lock &amp; Unlock Gate
          </p>
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
            Assign Today’s Work / Unlock Gate
          </h2>
          <p className="text-sm text-slate-600 dark:text-emerald-100/80 mt-1">
            Snap a school diary page or speak today’s homework in English,
            Telugu, Urdu, or Hindi. Entertainment apps pause automatically until
            your child passes a 50% AI verification quiz.
          </p>
        </div>

        {/* Live Status Label (Dual-coded icon + text) */}
        <div
          className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border ${
            isLocked
              ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-500/40 text-amber-900 dark:text-amber-200'
              : isUnlocked
                ? 'bg-emerald-50 dark:bg-[#042F2E] border-emerald-200 dark:border-emerald-500/40 text-[#065F46] dark:text-emerald-200'
                : 'bg-stone-50 dark:bg-[#042F2E] border-stone-200 dark:border-[#F59E0B]/25 text-slate-600 dark:text-emerald-100'
          }`}
        >
          {isLocked ? (
            <>
              <Lock className="w-4 h-4 text-[#D97706]" />
              <span>LOCKED — HOMEWORK PENDING</span>
            </>
          ) : isUnlocked ? (
            <>
              <Unlock className="w-4 h-4 text-[#065F46]" />
              <span>
                {family.homeworkStatus === 'UNLOCKED_PASSED'
                  ? `UNLOCKED · PASSED (${family.homeworkLastScore}%)`
                  : 'UNLOCKED · PARENT PIN'}
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 text-slate-400" />
              <span>No Active Homework Lock</span>
            </>
          )}
        </div>
      </div>

      {/* Currently Assigned Task Summary */}
      {family.homeworkStatus !== 'NONE' && family.homeworkTopic && (
        <div className="p-4 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/80 border border-stone-200/80 dark:border-[#F59E0B]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs text-slate-500 dark:text-emerald-200/80">
              Active Assignment · {family.homeworkSubject}
              {family.homeworkLastScore >= 0
                ? ` · Last Quiz: ${family.homeworkLastScore}%`
                : ''}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {family.homeworkTopic}
            </p>
            {family.homeworkConcepts.length > 0 && (
              <p className="text-xs text-slate-600 dark:text-emerald-100/80">
                Concepts: {family.homeworkConcepts.join(' · ')}
              </p>
            )}
          </div>

          {isLocked && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {onSwitchToStudentMode && (
                <button
                  type="button"
                  onClick={onSwitchToStudentMode}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 hover:bg-emerald-100 dark:hover:bg-[#065F46] text-[#065F46] dark:text-[#F8FAFC] text-xs font-semibold min-h-[44px]"
                >
                  View Student Lock
                </button>
              )}
              <button
                type="button"
                onClick={onRequestManualUnlock}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#042F2E] border border-stone-300 dark:border-[#F59E0B]/30 hover:bg-stone-100 dark:hover:bg-[#065F46] text-slate-800 dark:text-[#F8FAFC] text-xs font-semibold min-h-[44px]"
              >
                <KeyRound className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
                Manual Unlock (4-Digit PIN)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-[#042F2E] rounded-xl">
          <button
            type="button"
            onClick={() => {
              setInputMode('photo');
              setError('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors min-h-[40px] ${
              inputMode === 'photo'
                ? 'bg-white dark:bg-[#065F46] text-[#065F46] dark:text-[#F8FAFC] shadow-xs'
                : 'text-slate-600 dark:text-emerald-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Camera className="w-4 h-4" />
            Snap School Diary / Photo
          </button>
          <button
            type="button"
            onClick={() => {
              setInputMode('voice');
              setError('');
            }}
            className={`px-4 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors min-h-[40px] ${
              inputMode === 'voice'
                ? 'bg-white dark:bg-[#065F46] text-[#065F46] dark:text-[#F8FAFC] shadow-xs'
                : 'text-slate-600 dark:text-emerald-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Mic className="w-4 h-4" />
            Voice Assignment
          </button>
        </div>

        {/* Free-time Reward Window */}
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-emerald-100">
          <span>Unlock window:</span>
          <div className="inline-flex items-center gap-1 p-1 bg-stone-100 dark:bg-[#042F2E] rounded-lg">
            {FREE_TIME_OPTIONS.map((opt) => (
              <button
                key={opt.minutes}
                type="button"
                onClick={() => setFreeTimeMinutes(opt.minutes)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  freeTimeMinutes === opt.minutes
                    ? 'bg-white dark:bg-[#065F46] text-slate-900 dark:text-[#F8FAFC] shadow-xs'
                    : 'text-slate-600 dark:text-emerald-200 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Input Area */}
      {inputMode === 'photo' ? (
        <div className="space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handlePhotoSelect(e)}
            className="hidden"
          />
          {photoPreview ? (
            <div className="space-y-2.5">
              <div className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-[#F59E0B]/25 bg-stone-50 dark:bg-[#042F2E]">
                <img
                  src={photoPreview}
                  alt="School diary preview"
                  className="w-full max-h-56 object-contain"
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoPreview(null);
                    setPhotoBase64(null);
                    setPhotoMime(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-slate-900/80 text-white text-xs font-medium"
                >
                  Replace Photo
                </button>
              </div>
              <input
                ref={photoNoteRef}
                type="text"
                maxLength={180}
                value={photoNote}
                onChange={(e) => setPhotoNote(e.target.value)}
                placeholder="Optional note (e.g., Do questions 1–5 on Friction)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={optimizingPhoto}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) void processSelectedFile(dropped);
                }}
                className="w-full py-8 px-6 rounded-2xl border-2 border-dashed border-stone-300 dark:border-[#F59E0B]/35 hover:border-[#065F46] dark:hover:border-[#F59E0B] bg-stone-50/60 dark:bg-[#042F2E]/70 hover:bg-emerald-50/30 dark:hover:bg-[#042F2E] transition-colors flex flex-col items-center justify-center gap-2 text-center disabled:opacity-60"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  {optimizingPhoto
                    ? 'Preparing homework photo...'
                    : 'Tap to Snap, Upload, or Drop School Diary / Textbook Page'}
                </p>
                <p className="text-xs text-slate-500 dark:text-emerald-200/80">
                  Supports JPG, PNG, or WebP · Automatically optimized for clear
                  handwriting &amp; textbook extraction
                </p>
              </button>
              <input
                ref={photoNoteRef}
                type="text"
                maxLength={180}
                value={photoNote}
                onChange={(e) => setPhotoNote(e.target.value)}
                placeholder="Optional quick topic note (e.g., Class 8 Science: Friction exercises 1–5)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/75 border border-stone-200 dark:border-[#F59E0B]/25 flex flex-col sm:flex-row items-center gap-5">
            <button
              type="button"
              onClick={() => void toggleRecording()}
              className={`w-20 h-20 rounded-full flex items-center justify-center shrink-0 transition-all shadow-sm ${
                recording
                  ? 'bg-red-600 text-white scale-105'
                  : 'bg-[#065F46] hover:bg-emerald-900 text-white'
              }`}
              aria-label={recording ? 'Stop recording' : 'Start voice assignment'}
            >
              {recording ? (
                <MicOff className="w-8 h-8" />
              ) : (
                <Mic className="w-8 h-8" />
              )}
            </button>
            <div className="text-center sm:text-left space-y-1 flex-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {recording
                  ? `Recording Voice Assignment (${recordSeconds}s)... Tap to stop`
                  : voiceAudioBase64
                    ? `Voice Note Captured (${recordSeconds}s) — Ready to Extract`
                    : 'Tap Microphone & Speak in English, Telugu, Urdu, or Hindi'}
              </p>
              <p className="text-xs text-slate-600 dark:text-emerald-100/80">
                Example: &ldquo;Today’s homework is Class 8 Science chapter on
                Friction and 5 math problems on fractions.&rdquo;
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-emerald-200 mb-1.5">
              Or type/edit today’s homework topic directly:
            </label>
            <input
              type="text"
              maxLength={220}
              value={voiceTextNote}
              onChange={(e) => setVoiceTextNote(e.target.value)}
              placeholder="e.g., Class 8 Science chapter on Friction and 5 math problems on fractions"
              className="w-full px-4 py-3 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
            />
          </div>
        </div>
      )}

      {error && (
        <p className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-500/40 text-xs text-red-800 dark:text-red-200">
          {error}
        </p>
      )}
      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/35 text-xs text-[#065F46] dark:text-emerald-200 font-medium flex flex-wrap items-center justify-between gap-2">
          <span>{successMsg}</span>
          {onSwitchToStudentMode && (
            <button
              type="button"
              onClick={onSwitchToStudentMode}
              className="font-semibold underline text-[#065F46] dark:text-[#F59E0B]"
            >
              Open Student Mode →
            </button>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={extracting || recording || optimizingPhoto}
        onClick={() => void handleAssignSubmit()}
        className="w-full py-3.5 px-6 rounded-2xl bg-[#065F46] hover:bg-emerald-900 text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 transition-colors min-h-[50px] disabled:opacity-50"
      >
        <Send className="w-4 h-4" />
        {extracting
          ? 'Extracting Concepts & Locking Student Device...'
          : 'Assign Work & Activate Homework-First Lock'}
      </button>
    </section>
  );
};
