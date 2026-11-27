import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { markTeachBackListened } from '../lib/familyService';
import type { FamilyDoc, TeachBackNote } from '../lib/types';

interface TeachBackPlayerCardProps {
  family: FamilyDoc;
  teachBackNotes: TeachBackNote[];
}

function base64ToBlobUrl(base64: string, mimeType: string): string | null {
  try {
    const clean = base64.replace(/\s+/g, '');
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'audio/webm' });
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const TeachBackPlayerCard: React.FC<TeachBackPlayerCardProps> = ({
  family,
  teachBackNotes,
}) => {
  const studentName = family.studentName || 'your child';

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    teachBackNotes[0]?.id ?? null
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25>(1);
  const [playbackError, setPlaybackError] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  // Keep selectedNoteId synced when new summaries arrive
  useEffect(() => {
    if (teachBackNotes.length === 0) {
      setSelectedNoteId(null);
      return;
    }
    if (!selectedNoteId || !teachBackNotes.some((n) => n.id === selectedNoteId)) {
      setSelectedNoteId(teachBackNotes[0].id);
    }
  }, [selectedNoteId, teachBackNotes]);

  const activeNote = useMemo(
    () =>
      teachBackNotes.find((n) => n.id === selectedNoteId) ||
      teachBackNotes[0] ||
      null,
    [selectedNoteId, teachBackNotes]
  );

  const unreadCount = useMemo(
    () => teachBackNotes.filter((n) => !n.listenedByParent).length,
    [teachBackNotes]
  );

  // Clean up audio element & Blob URL on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const playNote = async (note: TeachBackNote) => {
    setPlaybackError('');

    // Toggle pause/resume if clicking the currently loaded note
    if (selectedNoteId === note.id && audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.playbackRate = playbackRate;
        await audioRef.current.play().catch(() => {
          setPlaybackError('Could not resume voice playback on this browser.');
          setIsPlaying(false);
        });
        setIsPlaying(true);
      }
      return;
    }

    stopAudio();
    setSelectedNoteId(note.id);
    setDuration(note.durationSeconds || 1);

    const blobUrl = base64ToBlobUrl(
      note.audioBase64,
      note.audioMimeType || 'audio/webm'
    );
    const src =
      blobUrl ||
      `data:${note.audioMimeType || 'audio/webm'};base64,${note.audioBase64}`;
    if (blobUrl) blobUrlRef.current = blobUrl;

    const audio = new Audio(src);
    audio.playbackRate = playbackRate;
    audioRef.current = audio;

    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    audio.ontimeupdate = () => {
      setCurrentTime(audio.currentTime);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    audio.onended = () => {
      setIsPlaying(false);
      setCurrentTime(0);
    };
    audio.onerror = () => {
      setIsPlaying(false);
      setPlaybackError('Unable to decode this voice recording on your browser.');
    };

    try {
      await audio.play();
      setIsPlaying(true);
      if (!note.listenedByParent) {
        void markTeachBackListened(family.familyCode, note.id);
      }
    } catch {
      setIsPlaying(false);
      setPlaybackError('Tap Play again to start audio playback.');
    }
  };

  const handleSeek = (nextSec: number) => {
    setCurrentTime(nextSec);
    if (audioRef.current) {
      audioRef.current.currentTime = nextSec;
    }
  };

  const handleRestart = () => {
    if (!activeNote) return;
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      if (!isPlaying) {
        void audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    } else {
      void playNote(activeNote);
    }
  };

  const handleToggleSpeed = () => {
    const next: 1 | 1.25 = playbackRate === 1 ? 1.25 : 1;
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  const effectiveDuration = Math.max(
    1,
    duration || activeNote?.durationSeconds || 1
  );
  const progressPercent = Math.min(
    100,
    Math.max(0, (currentTime / effectiveDuration) * 100)
  );

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm flex flex-col justify-between space-y-4 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-xs font-semibold text-[#065F46] dark:text-[#F59E0B]">
              “Teach Me Back” · 30-Sec Student Voice Notes
            </p>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold">
                {unreadCount} New
              </span>
            )}
          </div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
            Hear {studentName}’s Explanation
          </h2>
        </div>
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center shrink-0">
          <Headphones className="w-5 h-5" />
        </div>
      </div>

      {activeNote ? (
        <div className="space-y-3.5">
          {/* Featured One-Tap Audio Player Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-950 text-white space-y-3.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-amber-300 truncate">
                {activeNote.subject} · {activeNote.durationSeconds}s
              </span>
              {activeNote.listenedByParent ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-200 shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  Listened
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 text-[11px] font-semibold shrink-0">
                  New
                </span>
              )}
            </div>

            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-emerald-50 line-clamp-2">
                {activeNote.topic}
              </p>
              {isPlaying && (
                <div
                  className="flex items-end gap-0.5 h-5 shrink-0 pt-0.5"
                  aria-hidden="true"
                >
                  <span className="w-1 h-full bg-amber-300 rounded-full origin-bottom animate-eq-1" />
                  <span className="w-1 h-full bg-emerald-300 rounded-full origin-bottom animate-eq-2" />
                  <span className="w-1 h-full bg-amber-300 rounded-full origin-bottom animate-eq-3" />
                  <span className="w-1 h-full bg-emerald-300 rounded-full origin-bottom animate-eq-4" />
                </div>
              )}
            </div>

            {/* Scrubbable Progress Bar & Clock */}
            <div className="space-y-1.5">
              <div className="relative flex items-center">
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[#D97706] rounded-full transition-all duration-150"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={effectiveDuration}
                  step={0.1}
                  value={Math.min(currentTime, effectiveDuration)}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  aria-label="Seek voice summary playback"
                  className="absolute inset-0 w-full opacity-0 cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-200 tabular-nums">
                <span>{formatClock(currentTime)}</span>
                <span>{formatClock(effectiveDuration)}</span>
              </div>
            </div>

            {playbackError && (
              <p className="text-[11px] text-amber-200 bg-white/10 rounded-xl px-3 py-1.5">
                {playbackError}
              </p>
            )}

            {/* Playback Controls */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void playNote(activeNote)}
                className="flex-1 py-3 px-4 rounded-xl bg-white hover:bg-emerald-50 text-[#065F46] font-semibold text-xs sm:text-sm inline-flex items-center justify-center gap-2 min-h-[46px] transition-colors"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-4 h-4 fill-current shrink-0" />
                    Pause {studentName}’s Voice Summary
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current shrink-0" />
                    Listen to {studentName}’s Explanation
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleRestart}
                title="Replay from start"
                aria-label="Replay from start"
                className="w-11 h-[46px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleSpeed}
                title="Toggle playback speed"
                className="px-2.5 h-[46px] rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 font-mono text-xs font-semibold shrink-0 transition-colors"
              >
                {playbackRate}x
              </button>
            </div>
          </div>

          {/* All Recent Voice Summaries */}
          {teachBackNotes.length > 1 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-emerald-200/80">
                Recent Voice Summaries ({teachBackNotes.length})
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {teachBackNotes.slice(0, 6).map((note) => {
                  const isSelected = note.id === activeNote.id;
                  const isNotePlaying = isSelected && isPlaying;
                  const timeStr = note.createdAt?.toDate
                    ? note.createdAt.toDate().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'Just now';

                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => void playNote(note)}
                      className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-[#042F2E] border-emerald-300 dark:border-[#F59E0B]/40 text-emerald-950 dark:text-[#F8FAFC]'
                          : 'bg-stone-50 dark:bg-[#042F2E]/60 hover:bg-stone-100 dark:hover:bg-[#042F2E] border-stone-200 dark:border-emerald-800 text-slate-800 dark:text-emerald-100'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                            isNotePlaying
                              ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                              : 'bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-700 text-[#065F46] dark:text-[#F59E0B]'
                          }`}
                        >
                          {isNotePlaying ? (
                            <Pause className="w-3 h-3 fill-current" />
                          ) : (
                            <Play className="w-3 h-3 fill-current" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {note.subject}: {note.topic}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-emerald-200/70">
                            {timeStr} ·{' '}
                            {note.listenedByParent ? 'Listened' : 'New'}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#065F46] dark:text-[#F59E0B] shrink-0 tabular-nums">
                        {note.durationSeconds}s
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="py-7 px-4 rounded-2xl bg-stone-50 dark:bg-[#042F2E]/70 border border-dashed border-stone-200 dark:border-[#F59E0B]/30 text-center space-y-2">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] mx-auto flex items-center justify-center">
            <Volume2 className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-slate-700 dark:text-[#F8FAFC]">
            No voice explanation recorded yet today
          </p>
          <p className="text-xs text-slate-500 dark:text-emerald-200/80 max-w-sm mx-auto leading-relaxed">
            After {studentName} studies a topic or passes today’s unlock quiz,
            they can record a 30-second “Teach Me Back” summary from Student
            Mode for you to listen here.
          </p>
        </div>
      )}
    </section>
  );
};
