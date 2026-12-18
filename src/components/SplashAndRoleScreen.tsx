import React, { useState } from 'react';
import { ArrowRight, BookOpen, PlayCircle, ShieldCheck, Store, Volume2, Clock, MapPin } from 'lucide-react';
import type { UserRole } from '../lib/types';
import { ThemeToggleButton } from '../lib/theme';
import { QalamStarWatermark } from './HikmoraBrandMarks';
import {
  PWAInstallButton,
  StoreReadinessButton,
} from './PWAInstallControls';
import {
  TutorialVideoHeaderLink,
  useTutorialVideo,
} from './TutorialVideoModal';

interface SplashAndRoleScreenProps {
  initialStep?: 'splash' | 'role';
  onSelectRole: (role: UserRole) => void;
  onOpenBazaarTrust?: () => void;
}

export const SplashAndRoleScreen: React.FC<SplashAndRoleScreenProps> = ({
  initialStep = 'splash',
  onSelectRole,
  onOpenBazaarTrust,
}) => {
  const [step, setStep] = useState<'splash' | 'role'>(initialStep);
  const [imgError, setImgError] = useState(false);
  const { openVideo } = useTutorialVideo();

  if (step === 'splash') {
    return (
      <div className="min-h-screen flex flex-col">
        <header className="relative overflow-hidden bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm">
          <QalamStarWatermark className="hidden sm:block absolute right-6 top-1/2 -translate-y-1/2 w-40 h-24" />
          <div className="relative z-10 w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
            <div>
              <span className="font-display text-2xl font-semibold tracking-tight text-white whitespace-nowrap block leading-none">
                Hikmora
              </span>
              <span className="text-[11px] font-medium text-amber-300 tracking-wide block mt-0.5">
                Wisdom for Excellence
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              {onOpenBazaarTrust && (
                <button
                  type="button"
                  onClick={onOpenBazaarTrust}
                  className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-emerald-100 hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                >
                  <Store className="w-4 h-4 text-amber-300 shrink-0" />
                  BazaarTrust
                </button>
              )}
              <PWAInstallButton />
              <TutorialVideoHeaderLink />
              <ThemeToggleButton />
              <button
                type="button"
                onClick={() => setStep('role')}
                className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-amber-600 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[42px] cursor-pointer"
              >
                Get Started
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-medium text-[#D97706] dark:text-[#F59E0B]">
              Hikmora · Wisdom for Excellence · Classes 6–12
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#1C1917] dark:text-[#F8FAFC] tracking-tight leading-[1.1] [text-wrap:balance]">
              Ethical Halal learning, grounded in faith and safety.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-emerald-100/90 max-w-xl leading-relaxed">
              Hikmora pairs a patient, step-by-step Islamic-values AI tutor and
              Maktabat al-Hikmah offline library for students with a zero-reading
              multilingual voice hub and live safety shield for parents.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setStep('role')}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-2xl bg-[#065F46] text-white text-base font-semibold hover:bg-emerald-900 active:scale-[0.99] transition-all shadow-sm min-h-[52px] cursor-pointer"
              >
                Choose Your Role
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={openVideo}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-2xl bg-white dark:bg-[#064E3B] border-2 border-[#065F46] dark:border-[#F59E0B] text-[#065F46] dark:text-[#F8FAFC] text-base font-semibold hover:bg-emerald-50 dark:hover:bg-[#042F2E] active:scale-[0.99] transition-all shadow-xs min-h-[52px] cursor-pointer"
              >
                <PlayCircle className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                Watch How Hikmora Works (2 Min)
              </button>
              <PWAInstallButton variant="hero" />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <StoreReadinessButton compact />
            </div>

            <div className="pt-6 border-t border-stone-200/80 dark:border-[#F59E0B]/20 grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Guided AI Tutor
                </p>
                <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1">
                  Teaches in steps, never shortcuts homework answers.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Maktabat al-Hikmah
                </p>
                <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1">
                  Offline Quran, 8 Hadith books &amp; Hisn al-Muslim Duas.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  4-Language Voice Hub
                </p>
                <p className="text-xs text-slate-500 dark:text-emerald-200/80 mt-1">
                  English, Telugu, Urdu, and Hindi spoken daily summaries.
                </p>
              </div>
            </div>

            {onOpenBazaarTrust && (
              <div className="pt-4 border-t border-stone-200/80 dark:border-[#F59E0B]/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#065F46] dark:text-amber-300">
                    BazaarTrust · Local Community Directory
                  </p>
                  <p className="text-xs text-slate-600 dark:text-emerald-100/80 mt-0.5">
                    Find verified barbers, auto drivers, halal meat shops, clinics, and masjids near you.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenBazaarTrust}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 text-sm font-semibold text-[#065F46] dark:text-[#F8FAFC] hover:text-[#D97706] dark:hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                >
                  Open BazaarTrust
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-md aspect-square rounded-3xl overflow-hidden bg-white dark:bg-[#064E3B] border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/30 shadow-sm relative">
              {!imgError ? (
                <img
                  src="/src/assets/images/ilmsafe_arch_emblem_1795097812578.jpg"
                  alt="Hikmora emerald Islamic arch framing an open book and glowing brass lantern"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover scale-105"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#065F46] to-emerald-900 flex flex-col items-center justify-center p-10 text-white text-center">
                  <ShieldCheck className="w-16 h-16 text-amber-400 mb-4" />
                  <p className="font-display text-3xl font-semibold">Hikmora</p>
                  <p className="text-sm text-emerald-100 mt-2">
                    Wisdom for Excellence
                  </p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="relative overflow-hidden bg-[#065F46] dark:bg-[#042F2E] islamic-lattice-header text-white border-b-2 border-[#D97706] dark:border-[#F59E0B] shadow-sm">
        <QalamStarWatermark className="hidden sm:block absolute right-6 top-1/2 -translate-y-1/2 w-40 h-24" />
        <div className="relative z-10 w-full max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => setStep('splash')}
            className="text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="font-display text-2xl font-semibold tracking-tight text-white block leading-none">
              Hikmora
            </span>
            <span className="text-[11px] font-medium text-amber-300 tracking-wide block mt-0.5">
              Wisdom for Excellence
            </span>
          </button>
          <div className="flex items-center gap-2.5">
            {onOpenBazaarTrust && (
              <button
                type="button"
                onClick={onOpenBazaarTrust}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-sm font-medium text-emerald-100 hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
              >
                <Store className="w-4 h-4 text-amber-300 shrink-0" />
                BazaarTrust
              </button>
            )}
            <PWAInstallButton />
            <TutorialVideoHeaderLink />
            <ThemeToggleButton />
            <span className="hidden sm:inline text-xs font-medium text-emerald-100">
              Select Role to Continue
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-8 lg:py-12 flex flex-col justify-center">
        <div className="text-center max-w-xl mx-auto mb-10">
          <p className="text-sm font-medium text-[#D97706] dark:text-[#F59E0B] mb-2">
            Assalamu Alaikum
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold text-[#1C1917] dark:text-[#F8FAFC] tracking-tight [text-wrap:balance]">
            Who is using Hikmora today?
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-emerald-100/85 mt-2.5">
            Parent and Student accounts stay synchronized in real time via a
            secure 6-character Pairing Code.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* Student Card */}
          <button
            type="button"
            onClick={() => onSelectRole('student')}
            className="group text-left bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/30 hover:border-[#065F46] dark:hover:border-[#F59E0B] p-8 transition-all shadow-sm hover:shadow-md flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#065F46] cursor-pointer"
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-[#042F2E] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center mb-6 group-hover:bg-[#065F46] group-hover:text-white transition-colors">
                <BookOpen className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mb-2">
                I am a Student
              </h2>
              <p className="text-sm text-slate-600 dark:text-emerald-100/85 leading-relaxed mb-6">
                Classes 6–12 study workspace with guided AI homework help,
                real-time Salah countdowns, habit tracking, and one-tap SOS
                safety.
              </p>

              <div className="space-y-2.5 text-sm text-slate-700 dark:text-emerald-100 border-t border-stone-100 dark:border-emerald-800 pt-5">
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-[#065F46] dark:text-emerald-300 shrink-0" />
                  <span>Step-by-step homework &amp; photo doubt solver</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                  <span>Automatic Salah focus pause &amp; prayer logging</span>
                </div>
              </div>
            </div>

            <div className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#065F46] dark:text-[#F59E0B] group-hover:translate-x-1 transition-transform">
              Continue as Student
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>

          {/* Parent Card */}
          <button
            type="button"
            onClick={() => onSelectRole('parent')}
            className="group text-left bg-[#065F46] rounded-3xl border border-emerald-800 hover:bg-emerald-900 p-8 transition-all shadow-sm hover:shadow-md flex flex-col justify-between text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-white/10 text-amber-300 flex items-center justify-center mb-6">
                <ShieldCheck className="w-7 h-7" />
              </div>
              <h2 className="text-2xl font-semibold text-white mb-2">
                I am a Parent
              </h2>
              <p className="text-sm text-emerald-100 leading-relaxed mb-6">
                PIN-protected Zero-Reading Voice Hub with a Traffic Light Safety
                Shield, spoken updates in English, Telugu, Urdu, or Hindi, and
                live GPS routes.
              </p>

              <div className="space-y-2.5 text-sm text-emerald-50 border-t border-white/15 pt-5">
                <div className="flex items-center gap-2.5">
                  <Volume2 className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>One-tap multilingual daily voice summary</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Instant SOS Red Alert &amp; Google Maps route</span>
                </div>
              </div>
            </div>

            <div className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-amber-300 group-hover:translate-x-1 transition-transform">
              Continue as Parent
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        </div>

        {onOpenBazaarTrust && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={onOpenBazaarTrust}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#065F46] dark:text-amber-300 hover:underline underline-offset-4 min-h-[44px] px-4 cursor-pointer"
            >
              <Store className="w-4 h-4" />
              Browse BazaarTrust local directory without signing in
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
};
