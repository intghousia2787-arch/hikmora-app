import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Loader2,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { creditWalletMinutes, recordExamQuizResult } from '../lib/familyService';
import { formatReadableError, parseApiJson } from '../lib/imageUtils';
import type { ExamPlan, FamilyDoc, QuizQuestion } from '../lib/types';

interface PracticeQuizModalProps {
  mode: 'daily_practice' | 'exam_plan';
  family: FamilyDoc;
  actorUid: string;
  examPlan?: ExamPlan;
  initialQuestions?: QuizQuestion[];
  onClose: () => void;
  onPassed?: (scorePercent: number) => void;
}

export const PracticeQuizModal: React.FC<PracticeQuizModalProps> = ({
  mode,
  family,
  actorUid,
  examPlan,
  initialQuestions,
  onClose,
  onPassed,
}) => {
  const [questions, setQuestions] = useState<QuizQuestion[]>(initialQuestions || []);
  const [loading, setLoading] = useState(!initialQuestions?.length);
  const [error, setError] = useState('');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [scorePercent, setScorePercent] = useState(0);
  const [rewardCredited, setRewardCredited] = useState(false);

  const subject =
    mode === 'exam_plan' && examPlan ? examPlan.subject : 'Math & Science';
  const passThreshold = mode === 'exam_plan' ? 70 : 60;
  const hasLoadedRef = useRef(Boolean(initialQuestions && initialQuestions.length > 0));
  const examTopicsRef = useRef(examPlan?.topics || []);
  examTopicsRef.current = examPlan?.topics || [];
  const studentClassRef = useRef(family.studentClass || 'Class 8');
  studentClassRef.current = family.studentClass || 'Class 8';

  useEffect(() => {
    if (hasLoadedRef.current) return;
    hasLoadedRef.current = true;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/exam/quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subject,
            studentClass: studentClassRef.current,
            topics: examTopicsRef.current,
            mode: mode === 'exam_plan' ? 'exam' : 'daily_practice',
          }),
        });
        const data = await parseApiJson<{ questions?: QuizQuestion[] }>(
          res,
          'Could not generate practice quiz.'
        );
        if (!data.questions?.length) {
          throw new Error('Could not generate practice quiz questions.');
        }
        if (!cancelled) setQuestions(data.questions);
      } catch (err) {
        if (!cancelled) {
          setError(formatReadableError(err, 'Unable to load quiz questions.'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [mode, subject]);

  const handleSubmitQuiz = async () => {
    if (questions.length === 0 || submitting || submitted) return;
    let correct = 0;
    for (const q of questions) {
      if (answers[q.id] === q.correctIndex) correct += 1;
    }
    const pct = Math.round((correct / questions.length) * 100);
    setScorePercent(pct);
    setSubmitted(true);
    setSubmitting(true);

    try {
      if (mode === 'exam_plan' && examPlan) {
        const credited = await recordExamQuizResult(
          family,
          actorUid,
          examPlan,
          pct,
          30
        );
        setRewardCredited(credited);
        if (pct >= passThreshold) onPassed?.(pct);
      } else if (pct >= passThreshold) {
        await creditWalletMinutes(
          family,
          actorUid,
          'quiz',
          30,
          `Passed 10-Min ${subject} Practice Quiz (${pct}%)`
        );
        setRewardCredited(true);
        onPassed?.(pct);
      }
    } catch (err) {
      setError(formatReadableError(err, 'Could not save quiz reward.'));
    } finally {
      setSubmitting(false);
    }
  };

  const allAnswered =
    questions.length > 0 &&
    questions.every((q) => typeof answers[q.id] === 'number');
  const passed = scorePercent >= passThreshold;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-[#042F2E] rounded-3xl border border-[rgba(6,95,70,0.2)] dark:border-[#F59E0B]/35 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 bg-[#065F46] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-xs font-semibold text-amber-300">
              {mode === 'exam_plan'
                ? `${examPlan?.examTitle || 'Exam'} Practice`
                : '10-Minute Daily Practice Quiz'}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-semibold">
              {subject} · {questions.length || 10} Questions (Earn +30m)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quiz"
            className="w-10 h-10 rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loading ? (
            <div className="py-12 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-[#065F46] dark:text-[#F59E0B] animate-spin mx-auto" />
              <p className="text-sm font-medium text-slate-700 dark:text-emerald-100">
                Preparing your {questions.length || 10}-question {subject} practice quiz...
              </p>
            </div>
          ) : error && questions.length === 0 ? (
            <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-800 dark:text-red-200">
              {error}
            </div>
          ) : (
            <>
              {submitted && (
                <div
                  className={`p-5 rounded-2xl border space-y-2 ${
                    passed
                      ? 'bg-emerald-50 dark:bg-[#064E3B] border-emerald-200 dark:border-[#F59E0B]/40'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      {passed ? (
                        <Sparkles className="w-5 h-5 text-[#D97706] dark:text-[#F59E0B]" />
                      ) : (
                        <XCircle className="w-5 h-5 text-amber-700 dark:text-amber-300" />
                      )}
                      <span className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                        Score: {scorePercent}% ({passThreshold}% required)
                      </span>
                    </div>
                    {rewardCredited && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#065F46] dark:text-[#F59E0B]">
                        <Coins className="w-4 h-4" />
                        +30 min Added!
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-emerald-100/90">
                    {passed
                      ? rewardCredited
                        ? 'MashaAllah! +30 minutes have been credited to your Screen-Time Wallet.'
                        : 'MashaAllah! Great revision score — keep going!'
                      : 'Review the step-by-step explanations below and try again to unlock +30 reward minutes.'}
                  </p>
                </div>
              )}

              {questions.map((q, qIdx) => {
                const picked = answers[q.id];
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/20 space-y-3"
                  >
                    <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
                      Q{qIdx + 1} · {q.concept}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC] leading-snug">
                      {q.question}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const isPicked = picked === oIdx;
                        const isCorrect = q.correctIndex === oIdx;
                        let style =
                          'bg-white dark:bg-[#042F2E] border-stone-200 dark:border-[#F59E0B]/20 text-slate-800 dark:text-emerald-100';
                        if (submitted) {
                          if (isCorrect) {
                            style =
                              'bg-emerald-100 dark:bg-emerald-900/70 border-[#065F46] dark:border-emerald-400 text-[#065F46] dark:text-emerald-100 font-semibold';
                          } else if (isPicked) {
                            style =
                              'bg-red-100 dark:bg-red-950/70 border-red-400 text-red-800 dark:text-red-200';
                          }
                        } else if (isPicked) {
                          style =
                            'bg-[#065F46] dark:bg-[#F59E0B] border-[#065F46] dark:border-[#F59E0B] text-white dark:text-slate-950 font-semibold';
                        }

                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={submitted}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                            }
                            className={`px-3.5 py-2.5 rounded-xl border text-left text-xs transition-colors min-h-[42px] cursor-pointer ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {submitted && (
                      <p className="text-xs text-slate-600 dark:text-emerald-100/85 pt-1 border-t border-stone-200/70 dark:border-emerald-800/70">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-stone-200 dark:border-[#F59E0B]/20 bg-white dark:bg-[#042F2E] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-500 dark:text-emerald-200/80 tabular-nums">
            Answered: {Object.keys(answers).length} / {questions.length}
          </span>
          {submitted ? (
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-sm font-semibold min-h-[44px] cursor-pointer"
            >
              Done
            </button>
          ) : (
            <button
              type="button"
              disabled={!allAnswered || submitting || loading}
              onClick={() => void handleSubmitQuiz()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-sm font-semibold min-h-[44px] disabled:opacity-45 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              {submitting ? 'Checking...' : 'Submit Practice Quiz'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
