import React from 'react';
import { BookOpen, CheckCircle2, KeyRound, Lock, X } from 'lucide-react';
import type { FamilyDoc } from '../lib/types';

interface AppLockOverlayProps {
  appName: string;
  family: FamilyDoc;
  cooldownRemainingSec: number;
  onClose: () => void;
  onGoToTutor: () => void;
  onStartQuiz: () => void;
  onRequestParentUnlock: () => void;
}

export const AppLockOverlay: React.FC<AppLockOverlayProps> = ({
  appName,
  family,
  cooldownRemainingSec,
  onClose,
  onGoToTutor,
  onStartQuiz,
  onRequestParentUnlock,
}) => {
  const mins = Math.floor(cooldownRemainingSec / 60);
  const secs = cooldownRemainingSec % 60;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${appName} is paused`}
      className="fixed inset-0 z-50 bg-[#065F46] text-white flex items-center justify-center p-6 overflow-y-auto"
    >
      <div className="max-w-lg w-full bg-white text-slate-900 rounded-3xl p-7 sm:p-9 shadow-2xl relative space-y-6">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close app lock screen"
          className="absolute top-4 right-4 w-11 h-11 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-stone-100 flex items-center justify-center"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center space-y-3 pt-2">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#065F46] mx-auto flex items-center justify-center">
            <Lock className="w-8 h-8" />
          </div>
          <p className="text-xs font-semibold text-[#D97706]">
            {appName} · LOCKED — HOMEWORK PENDING
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 [text-wrap:balance]">
            Entertainment &amp; Play Store are paused until you complete today’s
            work!
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Hikmora keeps your AI Study Tutor, phone calls, and Emergency SOS
            open while you finish{' '}
            <strong className="text-slate-900">
              {family.homeworkSubject}: {family.homeworkTopic}
            </strong>
            .
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onGoToTutor}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#065F46] hover:bg-emerald-900 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px]"
          >
            <BookOpen className="w-4 h-4" />
            Study with “Assalamu Alaikum” AI Tutor
          </button>

          <button
            type="button"
            disabled={cooldownRemainingSec > 0}
            onClick={onStartQuiz}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#D97706] hover:bg-amber-600 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 min-h-[50px] disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {cooldownRemainingSec > 0
              ? `Study Review Cooldown (${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')})`
              : 'I Completed My Work — Take Unlock Quiz'}
          </button>

          <button
            type="button"
            onClick={onRequestParentUnlock}
            className="w-full py-3 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-slate-700 font-medium text-xs inline-flex items-center justify-center gap-2 min-h-[44px]"
          >
            <KeyRound className="w-4 h-4" />
            Manual Unlock (Requires 4-Digit Parent PIN)
          </button>
        </div>
      </div>
    </div>
  );
};
