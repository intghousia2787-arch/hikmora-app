import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../lib/companionContext';
import { COMPANION_UI, formatTemplate } from '../lib/companionI18n';
import salahSerenityImg from '../assets/images/ilmsafe_salah_serenity_1795097812990.jpg';

interface SalahPauseOverlayProps {
  prayerName: string;
  studentName: string;
  onHavePrayed: () => Promise<void>;
}

const FIFTEEN_MINUTES_SEC = 15 * 60;

export const SalahPauseOverlay: React.FC<SalahPauseOverlayProps> = ({
  prayerName,
  studentName,
  onHavePrayed,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(FIFTEEN_MINUTES_SEC);
  const [submitting, setSubmitting] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { name: companionName, language: companionLang } = useCompanion();
  const warmLine = formatTemplate(COMPANION_UI[companionLang].salahPauseWarm, {
    name: companionName,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      await onHavePrayed();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Salah and Focus Pause"
      className="fixed inset-0 z-50 bg-[#065F46] text-white flex items-center justify-center p-6 overflow-y-auto"
    >
      {/* Cropped Serene Mosque Backdrop */}
      {!imgError && (
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src={salahSerenityImg}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover scale-125 opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#065F46]/85 via-[#065F46]/70 to-emerald-950/95" />
        </div>
      )}

      <div className="relative z-10 max-w-lg w-full text-center space-y-6 py-8">
        <CompanionAvatar
          mood="sleepy"
          name={companionName}
          className="w-24 h-24 rounded-3xl mx-auto border border-amber-300/40 shadow-lg"
        />

        <div>
          <p className="text-sm font-medium text-amber-300 tracking-wide">
            Salah &amp; Focus Pause
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white mt-2 [text-wrap:balance]">
            Time for {prayerName}, {studentName || 'Student'}
          </h1>
          <p className="text-sm sm:text-base text-emerald-100 mt-3 max-w-md mx-auto leading-relaxed">
            {warmLine}
          </p>
        </div>

        {/* 15-Minute Countdown Timer */}
        <div className="py-6 px-8 rounded-3xl bg-white/10 border border-white/15 backdrop-blur-md inline-block">
          <p className="text-xs text-emerald-200 mb-1">
            Focus Pause Remaining
          </p>
          <p className="font-mono text-5xl sm:text-6xl font-semibold text-white tabular-nums tracking-tight">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </p>
        </div>

        <div className="pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
            className="w-full sm:w-auto min-w-[260px] py-4 px-8 rounded-2xl bg-[#D97706] hover:bg-amber-600 active:scale-[0.98] text-white font-semibold text-lg inline-flex items-center justify-center gap-3 shadow-lg transition-all min-h-[56px] disabled:opacity-60"
          >
            <CheckCircle2 className="w-6 h-6" />
            {submitting ? 'Logging Prayer...' : 'I Have Prayed'}
          </button>
          <p className="text-xs text-emerald-200/80 mt-4">
            Tapping &ldquo;I Have Prayed&rdquo; records this prayer and updates
            your Parent’s dashboard immediately.
          </p>
        </div>
      </div>
    </div>
  );
};
