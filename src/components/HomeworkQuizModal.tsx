import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  EyeOff,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { recordHomeworkQuizAttempt } from '../lib/familyService';
import { formatReadableError, parseApiJson } from '../lib/imageUtils';
import type { FamilyDoc, QuizQuestion } from '../lib/types';
import { TeachBackRecorder } from './TeachBackRecorder';

interface HomeworkQuizModalProps {
  family: FamilyDoc;
  actorUid: string;
  onClose: () => void;
  onReviewWeakTopics: (weakTopics: string[]) => void;
  onRequestManualUnlock: () => void;
  onPassed?: (scorePercent: number) => void;
}

const QUESTION_SECONDS = 45;
const READ_LOCK_SECONDS = 4;
const AWAY_CANCEL_MS = 3000;

export const HomeworkQuizModal: React.FC<HomeworkQuizModalProps> = ({
  family,
  actorUid,
  onClose,
  onReviewWeakTopics,
  onRequestManualUnlock,
  onPassed,
}) => {
  const [phase, setPhase] = useState<
    'loading' | 'active' | 'submitting' | 'sync_error' | 'passed' | 'failed' | 'cancelled' | 'error'
  >('loading');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number | null>>({});
  const [secondsLeft, setSecondsLeft] = useState(QUESTION_SECONDS);
  const [readLockLeft, setReadLockLeft] = useState(READ_LOCK_SECONDS);
  const [errorMsg, setErrorMsg] = useState('');
  const [briefSwitchWarning, setBriefSwitchWarning] = useState(false);
  const [pendingPassed, setPendingPassed] = useState(false);

  // Result state (only computed after entire quiz finishes!)
  const [finalScore, setFinalScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [missedConcepts, setMissedConcepts] = useState<string[]>([]);

  const leftAtRef = useRef<number | null>(null);
  const cancelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const familyRef = useRef(family);
  familyRef.current = family;
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const hasInitializedRef = useRef(false);

  const fetchFreshQuiz = useCallback(async () => {
    const f = familyRef.current;
    setPhase('loading');
    setErrorMsg('');
    setAnswers({});
    setCurrentIndex(0);
    setSecondsLeft(QUESTION_SECONDS);
    setReadLockLeft(READ_LOCK_SECONDS);
    setBriefSwitchWarning(false);

    try {
      const res = await fetch('/api/homework/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: f.homeworkSubject,
          topic: f.homeworkTopic,
          concepts: f.homeworkConcepts,
          studentClass: f.studentClass || 'Class 8',
          attemptNumber: (f.homeworkAttemptCount || 0) + 1,
          missedConcepts: f.homeworkMissedConcepts || [],
        }),
      });
      const data = await parseApiJson<{
        questions?: QuizQuestion[];
      }>(res, 'Unable to generate verification quiz.');
      if (!data.questions || data.questions.length === 0) {
        throw new Error('Unable to generate verification quiz.');
      }
      setQuestions(data.questions);
      setPhase('active');
    } catch (err) {
      setErrorMsg(
        formatReadableError(err, 'Failed to load verification quiz.')
      );
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    void fetchFreshQuiz();
  }, [fetchFreshQuiz]);

  // Anti-Cheating Safeguard #3: Monitor tab/app switching (>3s cancels attempt)
  useEffect(() => {
    const startAwayCheck = () => {
      if (phaseRef.current !== 'active') return;
      if (leftAtRef.current !== null) return;
      leftAtRef.current = Date.now();
      cancelTimerRef.current = setTimeout(() => {
        if (phaseRef.current === 'active' && leftAtRef.current !== null) {
          setPhase('cancelled');
        }
      }, AWAY_CANCEL_MS);
    };

    const stopAwayCheck = () => {
      if (cancelTimerRef.current) {
        clearTimeout(cancelTimerRef.current);
        cancelTimerRef.current = null;
      }
      if (leftAtRef.current !== null && phaseRef.current === 'active') {
        const awayDuration = Date.now() - leftAtRef.current;
        leftAtRef.current = null;
        if (awayDuration > AWAY_CANCEL_MS) {
          setPhase('cancelled');
        } else if (awayDuration > 400) {
          setBriefSwitchWarning(true);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        startAwayCheck();
      } else {
        stopAwayCheck();
      }
    };

    const handleBlur = () => startAwayCheck();
    const handleFocus = () => stopAwayCheck();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      if (cancelTimerRef.current) clearTimeout(cancelTimerRef.current);
    };
  }, []);

  const finishQuiz = useCallback(
    async (finalAnswers: Record<number, number | null>) => {
      const f = familyRef.current;
      setPhase('submitting');
      const total = questions.length;
      let correct = 0;
      const missedSet = new Set<string>();

      questions.forEach((q, idx) => {
        const picked = finalAnswers[idx];
        if (picked === q.correctIndex) {
          correct += 1;
        } else {
          missedSet.add(q.concept || f.homeworkTopic);
        }
      });

      const scorePercent = total > 0 ? Math.round((correct / total) * 100) : 0;
      const passed = scorePercent >= 50;
      const missedList = Array.from(missedSet);

      setCorrectCount(correct);
      setFinalScore(scorePercent);
      setMissedConcepts(missedList);
      setPendingPassed(passed);

      try {
        await recordHomeworkQuizAttempt(f, actorUid, {
          scorePercent,
          passed,
          missedConcepts: missedList,
        });
        setPhase(passed ? 'passed' : 'failed');
        if (passed) onPassed?.(scorePercent);
      } catch (err) {
        setErrorMsg(
          formatReadableError(
            err,
            'Could not save quiz score to Parent Hub. Please retry.'
          )
        );
        setPhase('sync_error');
      }
    },
    [actorUid, onPassed, questions]
  );

  const retrySyncAttempt = async () => {
    setPhase('submitting');
    setErrorMsg('');
    try {
      await recordHomeworkQuizAttempt(familyRef.current, actorUid, {
        scorePercent: finalScore,
        passed: pendingPassed,
        missedConcepts,
      });
      setPhase(pendingPassed ? 'passed' : 'failed');
      if (pendingPassed) onPassed?.(finalScore);
    } catch (err) {
      setErrorMsg(
        formatReadableError(
          err,
          'Could not save quiz score to Parent Hub. Please retry.'
        )
      );
      setPhase('sync_error');
    }
  };

  // Anti-Cheating Safeguard #2: 45-second per-question countdown + 4-second read lock
  useEffect(() => {
    if (phase !== 'active') return;
    setSecondsLeft(QUESTION_SECONDS);
    setReadLockLeft(READ_LOCK_SECONDS);

    const interval = setInterval(() => {
      setReadLockLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [phase, currentIndex]);

  // Auto-advance when 45s timer hits 0
  useEffect(() => {
    if (phase !== 'active' || secondsLeft > 0) return;
    const latest = answersRef.current;
    const nextAnswers = {
      ...latest,
      [currentIndex]: latest[currentIndex] ?? null,
    };
    answersRef.current = nextAnswers;
    setAnswers(nextAnswers);
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      void finishQuiz(nextAnswers);
    }
  }, [secondsLeft, phase, currentIndex, questions.length, finishQuiz]);

  const currentQuestion = questions[currentIndex];
  const selectedOption = answers[currentIndex];

  const handleSelectOption = (optionIdx: number) => {
    if (readLockLeft > 0 || phase !== 'active') return;
    setAnswers((prev) => ({ ...prev, [currentIndex]: optionIdx }));
  };

  const handleNext = () => {
    if (selectedOption === undefined || selectedOption === null) return;
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      void finishQuiz(answers);
    }
  };

  // Anti-Cheating Safeguard #1: Block copy, cut, context menu, and text selection
  const blockCheatEvent = (e: React.SyntheticEvent) => {
    e.preventDefault();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Homework Verification Quiz"
      onCopy={blockCheatEvent}
      onCut={blockCheatEvent}
      onContextMenu={blockCheatEvent}
      onDragStart={blockCheatEvent}
      style={{
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto select-none"
    >
      <div className="max-w-2xl w-full bg-white dark:bg-[#042F2E] rounded-3xl border border-stone-200 dark:border-[#F59E0B]/35 shadow-2xl overflow-hidden my-auto">
        {/* Top Bar */}
        <div className="px-6 py-4 bg-[#065F46] text-white flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-amber-300 font-medium">
              Qalbi OS Homework Verification · 50% Required to Unlock
            </p>
            <h2 className="font-display text-lg sm:text-xl font-semibold truncate">
              {family.homeworkSubject || 'Daily Homework'} — {family.homeworkTopic}
            </h2>
          </div>
          {phase !== 'active' && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quiz"
              className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-6 sm:p-8">
          {phase === 'loading' && (
            <div className="py-12 text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] mx-auto flex items-center justify-center animate-pulse">
                <BookOpen className="w-7 h-7" />
              </div>
              <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Preparing Your Fresh Quiz...
              </h3>
              <p className="text-sm text-slate-600 dark:text-emerald-100/85 max-w-md mx-auto">
                Generating randomized questions strictly from today’s parent-assigned
                topic. Please stay on this screen while answering.
              </p>
            </div>
          )}

          {phase === 'error' && (
            <div className="py-8 text-center space-y-4">
              <AlertTriangle className="w-12 h-12 text-[#D97706] dark:text-[#F59E0B] mx-auto" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Could not generate quiz
              </h3>
              <p className="text-sm text-slate-600 dark:text-emerald-100/85">{errorMsg}</p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void fetchFreshQuiz()}
                  className="px-5 py-3 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white text-sm font-semibold hover:bg-emerald-900 min-h-[44px]"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl bg-stone-100 dark:bg-[#064E3B] text-slate-700 dark:text-emerald-100 text-sm font-semibold hover:bg-stone-200 min-h-[44px]"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {phase === 'cancelled' && (
            <div className="py-8 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 mx-auto flex items-center justify-center">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-semibold text-red-900 dark:text-red-200">
                  Quiz Attempt Cancelled
                </h3>
                <p className="text-sm text-slate-600 dark:text-emerald-100/85 mt-2 max-w-md mx-auto leading-relaxed">
                  You left the Qalbi OS quiz screen for more than 3 seconds. To
                  keep verification fair and honest, please stay on this screen
                  without switching apps or tabs.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void fetchFreshQuiz()}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white text-sm font-semibold hover:bg-emerald-900 min-h-[48px]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Restart Fresh Quiz
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-3 rounded-xl bg-stone-100 dark:bg-[#064E3B] text-slate-700 dark:text-emerald-100 text-sm font-semibold hover:bg-stone-200 min-h-[48px]"
                >
                  Return to Study
                </button>
              </div>
            </div>
          )}

          {phase === 'active' && currentQuestion && (
            <div className="space-y-6">
              {/* Safeguard Status Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-stone-100 dark:border-emerald-800">
                <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-emerald-200/80">
                  <span className="font-semibold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
                    Question {currentIndex + 1} of {questions.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Stay on screen · Copy disabled</span>
                </div>
                <div
                  className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${
                    secondsLeft <= 10 ? 'text-red-700 dark:text-red-300' : 'text-[#065F46] dark:text-[#F59E0B]'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{secondsLeft}s remaining</span>
                </div>
              </div>

              {briefSwitchWarning && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-[#F59E0B]/40 text-xs text-amber-900 dark:text-amber-100 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
                  <span>
                    Please stay on the quiz screen. Leaving for more than 3
                    seconds will cancel your attempt.
                  </span>
                </div>
              )}

              {/* Question Text */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#D97706] dark:text-[#F59E0B]">
                  Concept: {currentQuestion.concept}
                </p>
                <h3 className="text-lg sm:text-xl font-semibold text-slate-900 dark:text-[#F8FAFC] leading-snug">
                  {currentQuestion.question}
                </h3>
              </div>

              {/* 4-Second Anti-Random-Tap Notice */}
              {readLockLeft > 0 ? (
                <div className="p-3 rounded-xl bg-stone-50 dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/25 text-xs font-medium text-slate-600 dark:text-emerald-100 flex items-center justify-between">
                  <span className="inline-flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
                    Read the question carefully before selecting an answer...
                  </span>
                  <span className="font-mono font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
                    Unlocks in {readLockLeft}s
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-emerald-200/80">
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>
                    Answers are graded at the end of the quiz once all questions
                    are submitted.
                  </span>
                </div>
              )}

              {/* Options */}
              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={readLockLeft > 0}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all flex items-start gap-3.5 min-h-[52px] ${
                        readLockLeft > 0
                          ? 'bg-stone-50 dark:bg-[#064E3B]/50 border-stone-200 dark:border-emerald-800 text-slate-400 dark:text-emerald-200/40 cursor-not-allowed opacity-75'
                          : isSelected
                            ? 'bg-emerald-50 dark:bg-[#064E3B] border-[#065F46] dark:border-[#F59E0B] text-slate-900 dark:text-[#F8FAFC] shadow-xs'
                            : 'bg-white dark:bg-[#064E3B]/70 border-stone-200 dark:border-[#F59E0B]/20 hover:border-emerald-300 dark:hover:border-[#F59E0B]/60 hover:bg-stone-50/70 text-slate-800 dark:text-[#F8FAFC]'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-semibold shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                            : 'bg-stone-100 dark:bg-[#042F2E] text-slate-600 dark:text-emerald-100'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm sm:text-base leading-snug">
                        {opt}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Next / Submit Action */}
              <div className="pt-2 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs font-medium text-slate-500 dark:text-emerald-200/80 hover:text-slate-800 dark:hover:text-white py-2 min-h-[44px]"
                >
                  Cancel Quiz
                </button>
                <button
                  type="button"
                  disabled={
                    readLockLeft > 0 ||
                    selectedOption === undefined ||
                    selectedOption === null
                  }
                  onClick={handleNext}
                  className="px-6 py-3 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-sm font-semibold transition-colors min-h-[48px] disabled:opacity-40"
                >
                  {currentIndex + 1 < questions.length
                    ? 'Next Question'
                    : 'Submit & Verify Answers'}
                </button>
              </div>
            </div>
          )}

          {phase === 'submitting' && (
            <div className="py-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] mx-auto flex items-center justify-center animate-pulse">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <p className="text-base font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Verifying your answers &amp; syncing with Parent Hub...
              </p>
            </div>
          )}

          {phase === 'sync_error' && (
            <div className="py-8 text-center space-y-4">
              <AlertTriangle className="w-12 h-12 text-[#D97706] dark:text-[#F59E0B] mx-auto" />
              <h3 className="text-xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Score Ready ({finalScore}%) — Sync Interrupted
              </h3>
              <p className="text-sm text-slate-600 dark:text-emerald-100/85 max-w-md mx-auto">
                {errorMsg}
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void retrySyncAttempt()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] dark:text-slate-950 text-white text-sm font-semibold hover:bg-emerald-900 min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retry Syncing Score
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-3 rounded-xl bg-stone-100 dark:bg-[#064E3B] text-slate-700 dark:text-emerald-100 text-sm font-semibold hover:bg-stone-200 min-h-[44px]"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          {phase === 'passed' && (
            <div className="space-y-6">
              <div className="text-center py-4 space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] mx-auto flex items-center justify-center">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <p className="text-sm font-semibold text-[#D97706] dark:text-[#F59E0B]">
                  Score: {finalScore}% ({correctCount} / {questions.length} Correct)
                </p>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#065F46] dark:text-[#F8FAFC] [text-wrap:balance]">
                  MashaAllah! Homework Verified — Entertainment Unlocked
                </h3>
                <p className="text-sm text-slate-600 dark:text-emerald-100/85 max-w-md mx-auto">
                  Play Store, games, and entertainment apps are now unlocked. A
                  regional voice notification has been sent to {family.parentName}’s
                  Parent Hub!
                </p>
              </div>

              {/* Post-Quiz Review */}
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1 border-t border-stone-100 dark:border-emerald-800 pt-4">
                {questions.map((q, idx) => {
                  const ok = answers[idx] === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className={`p-3.5 rounded-2xl border text-xs ${
                        ok
                          ? 'bg-emerald-50/50 dark:bg-[#064E3B] border-emerald-200 dark:border-emerald-500/40 text-slate-800 dark:text-[#F8FAFC]'
                          : 'bg-amber-50/60 dark:bg-amber-950/40 border-amber-200 dark:border-[#F59E0B]/40 text-slate-800 dark:text-[#F8FAFC]'
                      }`}
                    >
                      <p className="font-semibold">
                        Q{idx + 1}: {q.question}
                      </p>
                      <p className="text-slate-600 dark:text-emerald-100/85 mt-1">
                        {ok ? 'Correct' : `Correct answer: ${q.options[q.correctIndex]}`} ·{' '}
                        {q.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* 30-Second Teach-Me-Back Voice Summary Prompt */}
              <TeachBackRecorder
                family={family}
                actorUid={actorUid}
                defaultSubject={family.homeworkSubject || 'Homework'}
                defaultTopic={family.homeworkTopic || 'Completed Unlock Quiz'}
                compact
              />

              <button
                type="button"
                onClick={onClose}
                className="w-full py-3.5 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white font-semibold text-sm min-h-[50px]"
              >
                Return to Student Dashboard
              </button>
            </div>
          )}

          {phase === 'failed' && (
            <div className="space-y-6">
              <div className="text-center py-3 space-y-2.5">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-[#064E3B] text-[#D97706] dark:text-[#F59E0B] mx-auto flex items-center justify-center">
                  <Lock className="w-8 h-8" />
                </div>
                <p className="text-sm font-semibold text-red-700 dark:text-red-300 tabular-nums">
                  Score: {finalScore}% ({correctCount} / {questions.length} Correct · 50% Required)
                </p>
                <h3 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                  Almost there — Let’s Review First
                </h3>
                <p className="text-sm text-slate-600 dark:text-emerald-100/85 max-w-md mx-auto">
                  Entertainment apps and Play Store remain paused. Review the
                  concepts you missed with the AI Tutor during your 5-minute
                  study cooldown, then retake a brand-new quiz.
                </p>
              </div>

              {/* Missed Concepts */}
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-[#064E3B] border border-amber-200 dark:border-[#F59E0B]/35 space-y-2">
                <p className="text-xs font-semibold text-amber-950 dark:text-[#F59E0B]">
                  Concepts to Review Before Retake:
                </p>
                <ul className="space-y-1.5 text-sm text-slate-800 dark:text-emerald-100 list-disc pl-5">
                  {missedConcepts.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => onReviewWeakTopics(missedConcepts)}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white font-semibold text-sm min-h-[50px]"
                >
                  <BookOpen className="w-4 h-4" />
                  Review Weak Topics with AI Tutor
                </button>
                <button
                  type="button"
                  onClick={onRequestManualUnlock}
                  className="inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-stone-100 dark:bg-[#064E3B] hover:bg-stone-200 dark:hover:bg-emerald-900 text-slate-700 dark:text-emerald-100 font-semibold text-xs min-h-[50px]"
                >
                  <KeyRound className="w-4 h-4" />
                  Parent PIN Override
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
