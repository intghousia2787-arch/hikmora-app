import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { MessageSquare, Send, X } from 'lucide-react';
import { formatReadableError, parseApiJson } from '../lib/imageUtils';
import type { FamilyDoc, SupportedLanguage } from '../lib/types';

interface ParentCoachChatModalProps {
  family: FamilyDoc;
  language: SupportedLanguage;
  studyMinutesToday: number;
  prayersCompletedToday: number;
  onClose: () => void;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'model';
  text: string;
}

const STARTERS = [
  'How can I encourage my child to revise before exams without stress?',
  'Give me 3 gentle Islamic tips for balancing screen time and Salah.',
  'How should I follow up on today’s homework topic at dinner?',
];

export const ParentCoachChatModal: React.FC<ParentCoachChatModalProps> = ({
  family,
  language,
  studyMinutesToday,
  prayersCompletedToday,
  onClose,
}) => {
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'model',
      text: `Assalamu Alaikum, ${family.parentName}! I’m your Qalbi OS Family Study & Parenting Coach. Ask me anything about supporting ${
        family.studentName || 'your child'
      }’s revision, screen balance, or daily Islamic habits.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const userTurn: ChatTurn = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInput('');
    setSending(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/parent-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, text: m.text })),
          language,
          parentName: family.parentName,
          studentName: family.studentName || 'your child',
          studentClass: family.studentClass || 'Class 8',
          studyMinutes: studyMinutesToday,
          prayersCompleted: prayersCompletedToday,
          homeworkTopic: family.homeworkTopic || '',
        }),
      });
      const data = await parseApiJson<{ reply?: string }>(
        res,
        'Could not reach Parent Coach.'
      );
      if (!data.reply) {
        throw new Error('Could not reach Parent Coach.');
      }
      setMessages((prev) => [
        ...prev,
        { id: `m_${Date.now()}`, role: 'model', text: data.reply! },
      ]);
    } catch (err) {
      setErrorMsg(
        formatReadableError(err, 'Unable to send message right now.')
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Qalbi OS Parent Guidance Chat"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="max-w-xl w-full bg-white dark:bg-[#064E3B] rounded-3xl border border-stone-200 dark:border-[#F59E0B]/30 shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="px-6 py-4 bg-[#065F46] dark:bg-[#042F2E] border-b border-transparent dark:border-[#F59E0B]/25 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-5 h-5 text-amber-300" />
            <div>
              <p className="text-[11px] font-semibold text-amber-300">
                Multi-Turn Family Guidance · Ethical Parenting Coach
              </p>
              <h2 className="font-display text-lg font-semibold">
                Ask Qalbi OS Family Coach
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#FCFDFC] dark:bg-[#042F2E]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                    : 'bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/25 text-slate-800 dark:text-[#F8FAFC]'
                }`}
              >
                <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1">
                  <ReactMarkdown>{m.text}</ReactMarkdown>
                </div>
              </div>
            </div>
          ))}

          {sending && (
            <div className="flex justify-start">
              <div className="rounded-2xl px-4 py-2.5 bg-emerald-50 dark:bg-[#064E3B] border border-emerald-100 dark:border-[#F59E0B]/25 text-xs font-medium text-[#065F46] dark:text-[#F59E0B]">
                Thinking thoughtfully...
              </div>
            </div>
          )}

          {messages.length === 1 && (
            <div className="pt-2 flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="text-left text-xs px-3 py-2 rounded-xl bg-emerald-50/70 dark:bg-[#064E3B] hover:bg-emerald-100 dark:hover:bg-[#065F46] border border-emerald-200 dark:border-[#F59E0B]/30 text-[#065F46] dark:text-[#F8FAFC] font-medium"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <div ref={endRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="p-4 border-t border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] space-y-2"
        >
          {errorMsg && (
            <p className="text-xs text-red-700 dark:text-red-200 bg-red-50 dark:bg-red-950/50 border border-transparent dark:border-red-500/40 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about exam revision, screen balance, or Islamic motivation..."
              className="flex-1 px-4 py-3 rounded-2xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#042F2E] text-sm text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:border-[#065F46] dark:focus:border-[#F59E0B]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="h-12 px-5 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 text-white dark:text-slate-950 font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
              Send
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
