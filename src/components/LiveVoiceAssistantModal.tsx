import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Radio, Send, Volume2, X } from 'lucide-react';
import { getSavedParentVoice } from '../lib/speechAudio';
import type { FamilyDoc, SupportedLanguage } from '../lib/types';

interface LiveVoiceAssistantModalProps {
  mode: 'parent' | 'student';
  family: FamilyDoc;
  language: SupportedLanguage;
  onClose: () => void;
}

function downsampleTo16k(
  float32: Float32Array,
  inputSampleRate: number
): Float32Array {
  if (!inputSampleRate || inputSampleRate === 16000) return float32;
  const ratio = inputSampleRate / 16000;
  const newLength = Math.max(1, Math.round(float32.length / ratio));
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(float32.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += float32[j];
      count++;
    }
    result[i] = count > 0 ? sum / count : float32[Math.min(start, float32.length - 1)] || 0;
  }
  return result;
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

function createAudioContextSafe(desiredRate?: number): AudioContext {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    throw new Error('Web Audio is not supported in this browser.');
  }
  if (desiredRate) {
    try {
      return new AudioCtx({ sampleRate: desiredRate });
    } catch {
      return new AudioCtx();
    }
  }
  return new AudioCtx();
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
  const [textInput, setTextInput] = useState('');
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
      void inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      void outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, [clearPlaybackQueue]);

  useEffect(() => () => disconnect(), [disconnect]);

  const startLiveSession = async () => {
    disconnect();
    setErrorMsg('');
    setStatus('connecting');
    setTranscripts([]);

    let stream: MediaStream | null = null;
    try {
      if (navigator.mediaDevices?.getUserMedia) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
      }
    } catch (err) {
      const domName = err instanceof DOMException ? err.name : '';
      if (domName === 'NotAllowedError' || domName === 'PermissionDeniedError') {
        setErrorMsg(
          'Microphone permission was denied. Allow mic access in your browser to speak aloud.'
        );
        setStatus('error');
        return;
      }
      // Allow text-assisted live connection when mic hardware is absent
      setMuted(true);
    }

    try {
      const outputCtx = createAudioContextSafe(24000);
      if (outputCtx.state === 'suspended') {
        await outputCtx.resume().catch(() => {});
      }
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      let inputCtx: AudioContext | null = null;
      if (stream) {
        inputCtx = createAudioContextSafe(16000);
        if (inputCtx.state === 'suspended') {
          await inputCtx.resume().catch(() => {});
        }
        inputCtxRef.current = inputCtx;
      }

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const voice = mode === 'parent' ? getSavedParentVoice() : 'Charon';
      const qs = new URLSearchParams({
        mode,
        lang: language,
        voice,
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
            if (stream && inputCtx) {
              const source = inputCtx.createMediaStreamSource(stream);
              const processor = inputCtx.createScriptProcessor(4096, 1, 1);
              processorRef.current = processor;
              source.connect(processor);
              processor.connect(inputCtx.destination);

              processor.onaudioprocess = (ev) => {
                if (mutedRef.current || ws.readyState !== WebSocket.OPEN) return;
                const rawChannel = ev.inputBuffer.getChannelData(0);
                const pcm16k = downsampleTo16k(rawChannel, inputCtx.sampleRate);
                const pcmBase64 = float32ToPcm16Base64(pcm16k);
                ws.send(JSON.stringify({ audio: pcmBase64 }));
              };
            }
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
        setErrorMsg('Could not connect to Live Voice server. Please try again.');
        setStatus('error');
      };

      ws.onclose = () => {
        setStatus((prev) => (prev === 'error' ? prev : 'idle'));
      };
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to start audio device for Live Voice.'
      );
      setStatus('error');
    }
  };

  const handleSendTextTurn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = textInput.trim();
    if (!cleaned || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }
    wsRef.current.send(JSON.stringify({ text: cleaned }));
    setTranscripts((prev) => [
      ...prev.slice(-10),
      { id: `u_${Date.now()}_${Math.random()}`, sender: 'user', text: cleaned },
    ]);
    setTextInput('');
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
                  ? 'Qalbi OS Live Voice Hub'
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
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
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
                    ? 'Microphone Muted — Type or unmute to speak'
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

          {/* Optional Text Prompt During Active Live Session */}
          {status === 'live' && (
            <form onSubmit={handleSendTextTurn} className="flex gap-2">
              <input
                type="text"
                maxLength={240}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Or type a quick question aloud..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
              />
              <button
                type="submit"
                disabled={!textInput.trim()}
                aria-label="Send live message"
                className="px-3.5 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Controls */}
          <div className="flex items-center justify-center gap-3 pt-1">
            {status !== 'live' ? (
              <button
                type="button"
                disabled={status === 'connecting'}
                onClick={() => void startLiveSession()}
                className="flex-1 py-3.5 px-6 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px] disabled:opacity-60 cursor-pointer"
              >
                <Mic className="w-5 h-5 text-amber-300 dark:text-slate-950" />
                {status === 'connecting' ? 'Connecting...' : 'Start Live Voice Conversation'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`flex-1 py-3.5 px-5 rounded-2xl font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px] cursor-pointer ${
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
                  className="py-3.5 px-6 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px] cursor-pointer"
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

