import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, HelpCircle, RefreshCw, Sparkles, X } from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../lib/companionContext';
import {
  COMPANION_UI,
  DHIKR_OPTIONS,
  PAUSE_QUIZ_QUESTIONS,
  QURAN_PAUSE_VERSES,
  formatTemplate,
} from '../lib/companionI18n';

type PauseTab = 'dhikr' | 'quran' | 'quiz';

export const PrayerPauseOverlay: React.FC = () => {
  const {
    name,
    language,
    prayerPause,
    closePrayerPause,
    completePrayerPause,
  } = useCompanion();

  const [tab, setTab] = useState<PauseTab>('dhikr');
  const [dhikrIdx, setDhikrIdx] = useState(0);
  const [target, setTarget] = useState<12 | 33>(12);
  const [count, setCount] = useState(0);
  const [verseIdx, setVerseIdx] = useState(0);
  const [quizIdx, setQuizIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [wrongAttempt, setWrongAttempt] = useState(false);
  const [quizSolved, setQuizSolved] = useState(false);
  const [donePoints, setDonePoints] = useState<number | null>(null);

  useEffect(() => {
    if (!prayerPause.open) return;
    setTab('dhikr');
    setCount(0);
    setTarget(12);
    setSelectedOpt(null);
    setWrongAttempt(false);
    setQuizSolved(false);
    setDonePoints(null);
    setVerseIdx(Math.floor(Math.random() * QURAN_PAUSE_VERSES.length));
    setQuizIdx(Math.floor(Math.random() * PAUSE_QUIZ_QUESTIONS.length));
  }, [prayerPause.open]);

  useEffect(() => {
    if (!prayerPause.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePrayerPause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prayerPause.open, closePrayerPause]);

  const ui = COMPANION_UI[language];
  const isRtl = language === 'ur';
  const currentDhikr = DHIKR_OPTIONS[dhikrIdx] ?? DHIKR_OPTIONS[0];
  const currentVerse = QURAN_PAUSE_VERSES[verseIdx] ?? QURAN_PAUSE_VERSES[0];
  const currentQuiz = PAUSE_QUIZ_QUESTIONS[quizIdx] ?? PAUSE_QUIZ_QUESTIONS[0];

  const ringRadius = 74;
  const ringCircumference = useMemo(() => 2 * Math.PI * ringRadius, []);
  const progressRatio = Math.min(1, count / target);
  const strokeDashoffset = ringCircumference * (1 - progressRatio);

  if (!prayerPause.open) return null;

  const handleDhikrTap = () => {
    if (donePoints !== null) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(18);
    }
    const next = count + 1;
    setCount(next);
    if (next >= target) {
      const reward = target === 33 ? 25 : 15;
      setDonePoints(reward);
    }
  };

  const handleSelectTarget = (nextTarget: 12 | 33) => {
    setTarget(nextTarget);
    setCount(0);
  };

  const handleCompleteReading = () => {
    setDonePoints(15);
  };

  const handleAnswerQuiz = (idx: number) => {
    if (quizSolved) return;
    setSelectedOpt(idx);
    if (idx === currentQuiz.correctIndex) {
      setWrongAttempt(false);
      setQuizSolved(true);
    } else {
      setWrongAttempt(true);
    }
  };

  const handleFinish = () => {
    if (donePoints === null) return;
    const dhikrAdded = tab === 'dhikr' ? target : 0;
    completePrayerPause(donePoints, dhikrAdded);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prayer-pause-title"
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#041F1E]/95 backdrop-blur-md text-amber-50 overflow-y-auto"
    >
      <div className="habibi-pop relative w-full max-w-lg rounded-[28px] bg-[#042F2E] border border-amber-400/25 shadow-2xl p-6 sm:p-7 my-auto space-y-6">
        <button
          type="button"
          onClick={closePrayerPause}
          aria-label={ui.pauseClose}
          className="absolute top-4 end-4 w-9 h-9 rounded-full flex items-center justify-center text-emerald-100/75 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3.5 pe-8">
          <CompanionAvatar
            variant="avatar"
            name={name}
            className="w-12 h-12 rounded-2xl border border-amber-400/35 shrink-0"
          />
          <div>
            <h2 id="prayer-pause-title" className="font-display text-2xl font-bold text-amber-100">
              {ui.pauseTitle}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/80 leading-snug mt-0.5">
              {formatTemplate(
                prayerPause.reason === 'vault' ? ui.pauseSubtitleVault : ui.pauseSubtitleManual,
                { name },
              )}
            </p>
          </div>
        </div>

        {donePoints !== null ? (
          <div className="py-6 text-center space-y-5">
            <div className="mx-auto w-24 h-24 rounded-3xl overflow-hidden border border-amber-400/40 shadow-lg">
              <CompanionAvatar mood="thriving" name={name} className="w-full h-full" animate />
            </div>
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-amber-300 text-sm font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                {ui.pauseDoneTitle}
              </div>
              <p className="text-sm sm:text-base text-emerald-50/90 max-w-sm mx-auto leading-relaxed">
                {formatTemplate(
                  prayerPause.reason === 'vault' ? ui.pauseDoneVault : ui.pauseDoneManual,
                  { name, pts: donePoints },
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleFinish}
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-[#042F2E] font-bold text-sm sm:text-base transition-colors cursor-pointer"
            >
              {prayerPause.reason === 'vault' ? ui.pauseContinueVault : ui.pauseReturn}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#041F1E]/85 border border-amber-400/15">
              {(
                [
                  { id: 'dhikr', label: ui.pauseTabDhikr, icon: <Sparkles className="w-3.5 h-3.5" /> },
                  { id: 'quran', label: ui.pauseTabQuran, icon: <BookOpen className="w-3.5 h-3.5" /> },
                  { id: 'quiz', label: ui.pauseTabQuiz, icon: <HelpCircle className="w-3.5 h-3.5" /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    tab === t.id
                      ? 'bg-emerald-800 text-amber-100 shadow-sm'
                      : 'text-emerald-100/70 hover:text-amber-100'
                  }`}
                >
                  {t.icon}
                  <span className="truncate">{t.label}</span>
                </button>
              ))}
            </div>

            {tab === 'dhikr' && (
              <div className="space-y-5 text-center">
                <div className="flex flex-wrap justify-center gap-2">
                  {DHIKR_OPTIONS.map((opt, idx) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setDhikrIdx(idx);
                        setCount(0);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border cursor-pointer ${
                        idx === dhikrIdx
                          ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                          : 'bg-white/5 border-white/10 text-emerald-100/75 hover:bg-white/10'
                      }`}
                    >
                      {opt.translit}
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  <p className="font-arabic text-3xl sm:text-4xl text-amber-200 leading-relaxed" dir="rtl">
                    {currentDhikr.arabic}
                  </p>
                  <p className="text-xs sm:text-sm text-emerald-100/80">
                    {currentDhikr.meaning[language]}
                  </p>
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleDhikrTap}
                    className="relative w-44 h-44 rounded-full flex items-center justify-center bg-[#041F1E]/90 border border-amber-400/20 active:scale-95 transition-transform shadow-inner cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                  >
                    <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 176 176" aria-hidden="true">
                      <circle
                        cx="88"
                        cy="88"
                        r={ringRadius}
                        stroke="rgba(245, 158, 11, 0.16)"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="88"
                        cy="88"
                        r={ringRadius}
                        stroke="#F59E0B"
                        strokeWidth="8"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-200"
                      />
                    </svg>
                    <div className="relative text-center">
                      <p className="text-4xl font-display font-bold text-amber-100 tabular-nums">
                        {count}
                        <span className="text-base text-emerald-200/60 font-sans">/{target}</span>
                      </p>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90 mt-1">
                        {ui.pauseTapToCount}
                      </p>
                    </div>
                  </button>
                </div>

                <div className="flex items-center justify-center gap-3 text-xs">
                  <span className="text-emerald-100/70">{ui.pauseTarget}:</span>
                  {([12, 33] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleSelectTarget(t)}
                      className={`px-3 py-1 rounded-xl font-semibold tabular-nums transition-colors cursor-pointer ${
                        target === t
                          ? 'bg-amber-500 text-[#042F2E]'
                          : 'bg-white/10 text-emerald-100 hover:bg-white/15'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                  <span className="text-emerald-100/65 tabular-nums">
                    · {formatTemplate(ui.pauseRemaining, { count: Math.max(0, target - count) })}
                  </span>
                </div>
              </div>
            )}

            {tab === 'quran' && (
              <div className="space-y-5">
                <div className="rounded-2xl bg-[#041F1E]/90 border border-amber-400/20 p-5 sm:p-6 text-center space-y-4">
                  <p className="font-arabic text-2xl sm:text-3xl text-amber-200 leading-loose" dir="rtl">
                    {currentVerse.arabic}
                  </p>
                  <p className="text-base text-emerald-50 font-medium leading-relaxed">
                    “{currentVerse.translation[language]}”
                  </p>
                  <p className="text-xs font-semibold text-amber-300/90">{currentVerse.ref}</p>
                  <p className="text-xs sm:text-sm text-emerald-100/75 border-t border-white/10 pt-3">
                    {currentVerse.reflection[language]}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVerseIdx((prev) => (prev + 1) % QURAN_PAUSE_VERSES.length)}
                    className="sm:flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-emerald-50 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    {ui.pauseNextVerse}
                  </button>
                  <button
                    type="button"
                    onClick={handleCompleteReading}
                    className="sm:flex-1 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-[#042F2E] text-sm font-bold transition-colors cursor-pointer"
                  >
                    {ui.pauseCompletedReading}
                  </button>
                </div>
              </div>
            )}

            {tab === 'quiz' && (
              <div className="space-y-4">
                <p className="text-base sm:text-lg font-display font-semibold text-amber-50 leading-snug">
                  {currentQuiz.question[language]}
                </p>

                <div className="space-y-2.5">
                  {currentQuiz.options[language].map((opt, idx) => {
                    const isSelected = selectedOpt === idx;
                    const isCorrect = idx === currentQuiz.correctIndex;
                    let cls =
                      'bg-[#041F1E]/85 border-white/15 text-emerald-50 hover:border-amber-400/40';
                    if (quizSolved && isCorrect) {
                      cls = 'bg-emerald-700/60 border-emerald-400 text-white';
                    } else if (isSelected && wrongAttempt && !isCorrect) {
                      cls = 'bg-amber-900/50 border-amber-400/60 text-amber-100';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleAnswerQuiz(idx)}
                        className={`w-full text-start px-4 py-3 rounded-2xl border text-sm font-medium transition-colors cursor-pointer ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {wrongAttempt && !quizSolved && (
                  <p className="text-xs sm:text-sm text-amber-200/90">
                    {formatTemplate(ui.pauseQuizRetry, { name })}
                  </p>
                )}

                {quizSolved && (
                  <div className="rounded-2xl bg-emerald-900/50 border border-emerald-400/30 p-4 space-y-3">
                    <p className="text-xs sm:text-sm font-semibold text-emerald-200">
                      {ui.pauseQuizCorrect}
                    </p>
                    <p className="text-xs sm:text-sm text-emerald-50/90">
                      {currentQuiz.explanation[language]}
                    </p>
                    <button
                      type="button"
                      onClick={() => setDonePoints(20)}
                      className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#042F2E] text-sm font-bold transition-colors cursor-pointer"
                    >
                      {ui.pauseNextQuestion}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
