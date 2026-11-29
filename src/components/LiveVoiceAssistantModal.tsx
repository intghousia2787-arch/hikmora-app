import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Radio, Volume2, X } from 'lucide-react';
import type { FamilyDoc, SupportedLanguage } from '../lib/types';

interface LiveVoiceAssistantModalProps {
  mode: 'parent' | 'student';
  family: FamilyDoc;
  language: SupportedLanguage;
  onClose: () => void;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm24kToAudioBuffer(
  ctx: AudioContext,
  base64: string
): AudioBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const buffer = ctx.createBuffer(1, int16.length, 24000);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < int16.length; i++) {
    channel[i] = int16[i] / 32768;
  }
  return buffer;
}

export const LiveVoiceAssistantModal: React.FC<LiveVoiceAssistantModalProps> = ({
  mode,
  family,
  language,
  onClose,
}) => {
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>(
    'idle'
  );
  const [muted, setMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [transcripts, setTranscripts] = useState<
    Array<{ id: string; sender: 'user' | 'ai'; text: string }>
  >([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const mutedRef = useRef(false);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  mutedRef.current = muted;

  const clearPlaybackQueue = useCallback(() => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped
      }
    }
    activeSourcesRef.current = [];
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    }
  }, []);

  const disconnect = useCallback(() => {
    clearPlaybackQueue();
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close();
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, [clearPlaybackQueue]);

  useEffect(() => () => disconnect(), [disconnect]);

  const startLiveSession = async () => {
    setErrorMsg('');
    setStatus('connecting');
    setTranscripts([]);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = new URLSearchParams({
        mode,
        lang: language,
        studentName: family.studentName || 'Student',
        parentName: family.parentName || 'Parent',
        studentClass: family.studentClass || 'Class 8',
        topic: family.homeworkTopic || '',
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/api/live?${qs.toString()}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            audio?: string;
            text?: string;
            error?: string;
          };

          if (msg.type === 'ready') {
            setStatus('live');
            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;
            source.connect(processor);
            processor.connect(inputCtx.destination);

            processor.onaudioprocess = (ev) => {
              if (mutedRef.current || ws.readyState !== WebSocket.OPEN) return;
              const pcmBase64 = float32ToPcm16Base64(
                ev.inputBuffer.getChannelData(0)
              );
              ws.send(JSON.stringify({ audio: pcmBase64 }));
            };
          } else if (msg.type === 'audio' && msg.audio && outputCtxRef.current) {
            const ctx = outputCtxRef.current;
            if (ctx.state === 'suspended') void ctx.resume();
            const buffer = base64Pcm24kToAudioBuffer(ctx, msg.audio);
            const src = ctx.createBufferSource();
            src.buffer = buffer;
            src.connect(ctx.destination);
            const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
            src.start(startAt);
            nextStartTimeRef.current = startAt + buffer.duration;
            activeSourcesRef.current.push(src);
            src.onended = () => {
              activeSourcesRef.current = activeSourcesRef.current.filter(
                (s) => s !== src
              );
            };
          } else if (msg.type === 'interrupted') {
            clearPlaybackQueue();
          } else if (msg.type === 'inputTranscript' && msg.text) {
            setTranscripts((prev) => [
              ...prev.slice(-10),
              { id: `u_${Date.now()}_${Math.random()}`, sender: 'user', text: msg.text! },
            ]);
          } else if (msg.type === 'outputTranscript' && msg.text) {
            setTranscripts((prev) => [
              ...prev.slice(-10),
              { id: `a_${Date.now()}_${Math.random()}`, sender: 'ai', text: msg.text! },
            ]);
          } else if (msg.type === 'error') {
            setErrorMsg(msg.error || 'Live voice session encountered an error.');
            setStatus('error');
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      ws.onerror = () => {
        setErrorMsg('Could not connect to Live Voice server.');
        setStatus('error');
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === 'error' ? prev : 'idle'));
      };
    } catch {
      setErrorMsg('Microphone permission is required for Live Voice Conversation.');
      setStatus('error');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Live Voice Conversation"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="max-w-lg w-full bg-white dark:bg-[#064E3B] rounded-3xl border border-stone-200 dark:border-[#F59E0B]/30 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-[#065F46] dark:bg-[#042F2E] border-b border-transparent dark:border-[#F59E0B]/25 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-amber-300" />
            <div>
              <p className="text-[11px] font-semibold text-amber-300">
                Real-Time Voice Conversation · Live Audio
              </p>
              <h2 className="font-display text-lg font-semibold">
                {mode === 'parent'
                  ? 'Hikmora Live Voice Hub'
                  : 'Assalamu Alaikum Live Voice Tutor'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              disconnect();
              onClose();
            }}
            aria-label="Close live voice modal"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="text-center space-y-3">
            <div
              className={`w-24 h-24 rounded-full mx-auto flex items-center justify-center transition-all ${
                status === 'live'
                  ? 'bg-emerald-50 dark:bg-[#042F2E] ring-8 ring-emerald-200/70 dark:ring-[#F59E0B]/40 animate-pulse'
                  : 'bg-stone-100 dark:bg-[#042F2E]'
              }`}
            >
              <Volume2
                className={`w-10 h-10 ${
                  status === 'live'
                    ? 'text-[#065F46] dark:text-[#F59E0B]'
                    : 'text-slate-400 dark:text-emerald-200/60'
                }`}
              />
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                {status === 'live'
                  ? muted
                    ? 'Microphone Muted — Listening for replies'
                    : 'Live & Listening — Speak naturally now'
                  : status === 'connecting'
                    ? 'Connecting real-time audio stream...'
                    : 'Tap Start to talk naturally in real time'}
              </p>
              <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1">
                {mode === 'parent'
                  ? 'Ask about study routines, exam prep, or Islamic guidance in your preferred language.'
                  : 'Ask your homework doubt aloud — your tutor guides you step-by-step verbally.'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-100 dark:border-red-500/40 text-xs text-red-700 dark:text-red-200 text-center">
              {errorMsg}
            </div>
          )}

          {/* Live Transcripts */}
          {transcripts.length > 0 && (
            <div className="max-h-44 overflow-y-auto space-y-2 p-3 rounded-2xl bg-stone-50 dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 text-xs">
              {transcripts.map((t) => (
                <div
                  key={t.id}
                  className={`p-2.5 rounded-xl ${
                    t.sender === 'user'
                      ? 'bg-emerald-50 dark:bg-[#065F46] text-[#065F46] dark:text-[#F8FAFC] font-medium ml-6'
                      : 'bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-700 text-slate-800 dark:text-emerald-100 mr-6'
                  }`}
                >
                  {t.text}
                </div>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="flex items-center justify-center gap-3 pt-1">
            {status !== 'live' ? (
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={() => void startLiveSession()}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px] disabled:opacity-60"
              >
                <Mic className="w-5 h-5 text-amber-300 dark:text-slate-950" />
                {status === 'connecting' ? 'Connecting...' : 'Start Live Voice Conversation'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`flex-1 py-3.5 px-5 rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px] ${
                    muted
                      ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-950 dark:text-amber-200'
                      : 'bg-stone-100 dark:bg-[#042F2E] hover:bg-stone-200 dark:hover:bg-[#042F2E]/80 text-slate-800 dark:text-[#F8FAFC] border border-transparent dark:border-[#F59E0B]/25'
                  }`}
                >
                  {muted ? (
                    <>
                      <MicOff className="w-5 h-5" />
                      Unmute Mic
                    </>
                  ) : (
                    <>
                      <Mic className="w-5 h-5 text-[#065F46] dark:text-[#F59E0B]" />
                      Mute Mic
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    disconnect();
                    setStatus('idle');
                  }}
                  className="py-3.5 px-6 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px]"
                >
                  <PhoneOff className="w-5 h-5" />
                  End Call
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
