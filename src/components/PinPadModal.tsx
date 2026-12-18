import React, { useEffect, useState } from 'react';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { verifyPin } from '../lib/crypto';

interface PinPadModalProps {
  title: string;
  subtitle: string;
  familyCode: string;
  pinHash: string;
  onSuccess: () => void | Promise<void>;
  onCancel?: () => void;
  fullScreen?: boolean;
  embedded?: boolean;
  accentVariant?: 'emerald' | 'danger';
  dir?: 'ltr' | 'rtl';
}

export const PinPadModal: React.FC<PinPadModalProps> = ({
  title,
  subtitle,
  familyCode,
  pinHash,
  onSuccess,
  onCancel,
  fullScreen = false,
  embedded = false,
  accentVariant = 'emerald',
  dir = 'ltr',
}) => {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  const handleDigit = async (num: string) => {
    if (verifying || digits.length >= 4) return;
    const next = digits + num;
    setDigits(next);
    setError('');

    if (next.length === 4) {
      setVerifying(true);
      try {
        const ok = await verifyPin(next, familyCode, pinHash);
        if (ok) {
          await onSuccess();
          setDigits('');
        } else {
          setError('Incorrect 4-digit Parent PIN. Please try again.');
          setDigits('');
        }
      } finally {
        setVerifying(false);
      }
    }
  };

  const handleBackspace = () => {
    if (verifying) return;
    setDigits((prev) => prev.slice(0, -1));
    setError('');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        void handleDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape' && onCancel) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const isDanger = accentVariant === 'danger';

  const card = (
    <div
      dir={dir}
      className="w-full max-w-sm bg-white dark:bg-[#064E3B] rounded-3xl border border-stone-200 dark:border-[#F59E0B]/30 p-7 shadow-xl relative"
    >
      {onCancel && !fullScreen && (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close PIN prompt"
          className="absolute top-4 right-4 w-11 h-11 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#042F2E] flex items-center justify-center transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      )}

      <div className="text-center mb-6">
        <div
          className={`w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center ${
            isDanger
              ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300'
              : 'bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B]'
          }`}
        >
          {isDanger ? (
            <ShieldCheck className="w-7 h-7" />
          ) : (
            <Lock className="w-6 h-6" />
          )}
        </div>
        <h2 className="text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] tracking-tight">
          {title}
        </h2>
        <p className="text-sm text-slate-600 dark:text-emerald-100/80 mt-1.5">{subtitle}</p>
      </div>

      {/* 4-dot PIN Indicator */}
      <div
        className="flex items-center justify-center gap-4 mb-5"
        aria-label={`${digits.length} of 4 PIN digits entered`}
      >
        {[0, 1, 2, 3].map((idx) => {
          const filled = idx < digits.length;
          return (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full transition-all duration-150 ${
                filled
                  ? isDanger
                    ? 'bg-red-600 scale-110'
                    : 'bg-[#065F46] dark:bg-[#F59E0B] scale-110'
                  : 'bg-stone-200 dark:bg-[#042F2E]'
              }`}
            />
          );
        })}
      </div>

      {error ? (
        <p
          role="alert"
          className="text-center text-xs font-medium text-red-700 dark:text-red-200 bg-red-50 dark:bg-red-950/50 rounded-xl py-2 px-3 mb-4"
        >
          {error}
        </p>
      ) : (
        <div className="h-8 mb-1 flex items-center justify-center">
          {verifying && (
            <span className="text-xs font-medium text-slate-500 dark:text-emerald-200">
              Verifying PIN...
            </span>
          )}
        </div>
      )}

      {/* Numeric Keypad */}
      <div className="grid grid-cols-3 gap-3" dir="ltr">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            disabled={verifying}
            onClick={() => void handleDigit(n)}
            className="h-14 rounded-2xl bg-stone-50 dark:bg-[#042F2E] hover:bg-emerald-50 dark:hover:bg-emerald-900 active:scale-[0.97] border border-stone-200/80 dark:border-[#F59E0B]/25 text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] font-mono tabular-nums transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#065F46]"
          >
            {n}
          </button>
        ))}
        <div className="h-14 flex items-center justify-center">
          {onCancel && fullScreen && (
            <button
              type="button"
              onClick={onCancel}
              className="text-xs font-medium text-slate-500 dark:text-emerald-200 hover:text-slate-800 dark:hover:text-white px-3 py-2 min-h-[44px]"
            >
              Back
            </button>
          )}
        </div>
        <button
          type="button"
          disabled={verifying}
          onClick={() => void handleDigit('0')}
          className="h-14 rounded-2xl bg-stone-50 dark:bg-[#042F2E] hover:bg-emerald-50 dark:hover:bg-emerald-900 active:scale-[0.97] border border-stone-200/80 dark:border-[#F59E0B]/25 text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] font-mono tabular-nums transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#065F46]"
        >
          0
        </button>
        <button
          type="button"
          disabled={verifying || digits.length === 0}
          onClick={handleBackspace}
          aria-label="Delete digit"
          className="h-14 rounded-2xl bg-stone-50 dark:bg-[#042F2E] hover:bg-stone-100 dark:hover:bg-emerald-900 active:scale-[0.97] border border-stone-200/80 dark:border-[#F59E0B]/25 text-slate-700 dark:text-emerald-100 flex items-center justify-center transition-all disabled:opacity-40"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-5">
        <div className="mb-5 text-center">
          <span className="font-display text-2xl font-semibold text-[#065F46] dark:text-[#F59E0B] tracking-tight">
            Qalbi OS
          </span>
        </div>
        {card}
      </div>
    );
  }

  if (embedded) {
    return card;
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-5">
      {card}
    </div>
  );
};
