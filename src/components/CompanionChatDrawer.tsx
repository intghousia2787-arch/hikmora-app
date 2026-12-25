import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Loader2, MessageCircleHeart, RotateCcw, Send, X } from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../lib/companionContext';
import {
  COMPANION_LANG_OPTIONS,
  COMPANION_UI,
  formatTemplate,
  getLevelInfo,
} from '../lib/companionI18n';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface CompanionChatDrawerProps {
  hidden?: boolean;
}

export const CompanionChatDrawer: React.FC<CompanionChatDrawerProps> = ({ hidden = false }) => {
  const {
    name,
    language,
    setLanguage,
    mood,
    barakahPoints,
    prayersToday,
    dhikrToday,
    studyMinutesToday,
    prayerPause,
    chatOpen,
    setChatOpen,
  } = useCompanion();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const ui = COMPANION_UI[language];
  const isRtl = language === 'ur';
  const levelInfo = getLevelInfo(barakahPoints, language);

  useEffect(() => {
    if (!chatOpen) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading, chatOpen]);

  useEffect(() => {
    if (!chatOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChatOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatOpen, setChatOpen]);

  if (hidden || prayerPause.open) return null;

  const sendMessage = async (rawText: string, isRetry = false) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    setLastPrompt(trimmed);

    const priorHistory = isRetry
      ? messages.filter((m, i) => !(i === messages.length - 1 && m.role === 'user' && m.text === trimmed))
      : messages;

    if (!isRetry) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text: trimmed },
      ]);
      setInput('');
    }

    setLoading(true);
    const controller = new AbortController();
    const reqTimer = window.setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch('/api/companion/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          history: priorHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          language,
          companionName: name,
          mood,
          prayersToday,
          dhikrToday,
          studyMinutesToday,
          level: levelInfo.level,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        const rawErr = data.error || '';
        const friendlyErr =
          !rawErr || /^[A-Z0-9_]+$/.test(rawErr)
            ? formatTemplate(ui.chatErrorFallback, { name })
            : rawErr;
        throw new Error(friendlyErr);
      }
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.reply as string },
      ]);
      setLastPrompt(null);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? formatTemplate(ui.chatErrorFallback, { name })
          : !rawMsg || /^[A-Z0-9_]+$/.test(rawMsg)
            ? formatTemplate(ui.chatErrorFallback, { name })
            : rawMsg;
      setErrorMsg(msg);
    } finally {
      window.clearTimeout(reqTimer);
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <>
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label={formatTemplate(ui.chatFabLabel, { name })}
          className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2.5 ps-1.5 pe-4 py-1.5 rounded-full bg-[#065F46] hover:bg-[#054e3a] text-white shadow-xl border border-amber-300/40 active:scale-95 transition-all cursor-pointer"
        >
          <CompanionAvatar
            variant="avatar"
            name={name}
            className="w-9 h-9 rounded-full border border-amber-200/70 shrink-0"
          />
          <span className="text-sm font-semibold tracking-tight flex items-center gap-1.5">
            {formatTemplate(ui.chatFabLabel, { name })}
            <MessageCircleHeart className="w-3.5 h-3.5 text-amber-300" />
          </span>
        </button>
      )}

      {chatOpen && (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className="habibi-pop fixed bottom-4 left-4 right-4 sm:right-auto sm:w-[390px] z-50 rounded-[24px] bg-[#FAF8F5] dark:bg-[#042F2E] border border-emerald-800/20 dark:border-amber-400/30 shadow-2xl flex flex-col overflow-hidden max-h-[min(560px,calc(100vh-2.5rem))]"
        >
          <div className="px-4 py-3.5 bg-[#065F46] text-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <CompanionAvatar
                variant="avatar"
                name={name}
                className="w-10 h-10 rounded-xl border border-amber-300/50 shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-base font-bold truncate">
                  {formatTemplate(ui.chatTitle, { name })}
                </p>
                <p className="text-[11px] text-emerald-100/85 truncate">{ui.chatSubtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label={ui.pauseClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-emerald-100 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3.5 py-2 bg-[#F5EFE6] dark:bg-emerald-950/70 border-b border-stone-900/10 dark:border-amber-300/15 flex items-center gap-1.5 overflow-x-auto">
            {COMPANION_LANG_OPTIONS.map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLanguage(opt.code)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  language === opt.code
                    ? 'bg-[#065F46] text-white'
                    : 'text-stone-700 dark:text-emerald-100/80 hover:bg-stone-900/5 dark:hover:bg-white/10'
                }`}
              >
                {opt.native}
              </button>
            ))}
          </div>

          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <CompanionAvatar
                variant="avatar"
                name={name}
                className="w-7 h-7 rounded-lg shrink-0 mt-0.5"
              />
              <div className="rounded-2xl rounded-ts-md bg-[#F5EFE6] dark:bg-emerald-900/65 border border-stone-900/10 dark:border-amber-300/15 px-3.5 py-2.5 text-xs sm:text-sm text-stone-800 dark:text-amber-50 leading-relaxed">
                {formatTemplate(ui.chatWelcome, { name })}
              </div>
            </div>

            {messages.length === 0 && (
              <div className="flex flex-col gap-1.5 pt-1">
                {ui.chatStarters.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => void sendMessage(starter)}
                    className="text-start px-3.5 py-2 rounded-xl text-xs font-medium bg-white dark:bg-emerald-950/75 border border-emerald-800/15 dark:border-amber-300/20 text-emerald-900 dark:text-amber-100 hover:bg-[#EFE7DA] dark:hover:bg-emerald-900/80 transition-colors cursor-pointer"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex items-start gap-2 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {m.role === 'assistant' && (
                  <CompanionAvatar
                    variant="avatar"
                    name={name}
                    className="w-7 h-7 rounded-lg shrink-0 mt-0.5"
                  />
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#065F46] text-white rounded-te-md'
                      : 'bg-[#F5EFE6] dark:bg-emerald-900/65 border border-stone-900/10 dark:border-amber-300/15 text-stone-800 dark:text-amber-50 rounded-ts-md prose prose-sm dark:prose-invert max-w-none [&>p]:my-1 [&>ul]:my-1 [&>ol]:my-1'
                  }`}
                >
                  {m.role === 'assistant' ? (
                    <ReactMarkdown>{m.text}</ReactMarkdown>
                  ) : (
                    <span>{m.text}</span>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-emerald-100/75 ps-9">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700 dark:text-amber-300" />
                {formatTemplate(ui.chatThinking, { name })}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-amber-100/80 dark:bg-amber-950/60 border border-amber-500/40 px-3 py-2.5 text-xs text-amber-950 dark:text-amber-100 space-y-2">
                <p>{errorMsg}</p>
                {lastPrompt && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(lastPrompt, true)}
                    className="inline-flex items-center gap-1 font-semibold text-emerald-900 dark:text-amber-300 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {ui.chatRetry}
                  </button>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#F5EFE6] dark:bg-emerald-950/80 border-t border-stone-900/10 dark:border-amber-300/15 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              maxLength={1200}
              disabled={loading}
              onChange={(e) => setInput(e.target.value)}
              placeholder={formatTemplate(ui.chatPlaceholder, { name })}
              className="flex-1 px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-[#042F2E] border border-emerald-800/20 dark:border-amber-300/25 text-stone-900 dark:text-amber-50 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-700/35 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label={ui.chatSend}
              className="w-10 h-10 rounded-xl bg-[#065F46] hover:bg-[#054e3a] disabled:opacity-50 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
