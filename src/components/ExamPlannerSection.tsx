import React, { useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Camera,
  CheckCircle2,
  Coins,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { deleteExamPlan, saveExamPlan } from '../lib/familyService';
import {
  formatReadableError,
  parseApiJson,
  prepareHomeworkImage,
} from '../lib/imageUtils';
import type { ExamPlan, FamilyDoc, QuizQuestion } from '../lib/types';
import { PracticeQuizModal } from './PracticeQuizModal';

interface ExamPlannerSectionProps {
  family: FamilyDoc;
  actorUid: string;
  examPlans: ExamPlan[];
}

function defaultFutureDateKey(daysAhead = 7): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function computeDaysRemaining(dateKey: string): number {
  const target = new Date(`${dateKey}T23:59:59`).getTime();
  if (Number.isNaN(target)) return 0;
  return Math.max(0, Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24)));
}

export const ExamPlannerSection: React.FC<ExamPlannerSectionProps> = ({
  family,
  actorUid,
  examPlans,
}) => {
  const [subject, setSubject] = useState('Math');
  const [examTitle, setExamTitle] = useState('');
  const [examDateKey, setExamDateKey] = useState(() => defaultFutureDateKey(7));
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Active 10-Question Practice Quiz state
  const [quizTargetPlan, setQuizTargetPlan] = useState<ExamPlan | null>(null);
  const [cachedPlanQuestions, setCachedPlanQuestions] = useState<
    Record<string, QuizQuestion[]>
  >({});

  const fileRef = useRef<HTMLInputElement | null>(null);

  const nextExamCountdown = useMemo(() => {
    if (examPlans.length === 0) return null;
    const sorted = [...examPlans].sort((a, b) =>
      a.examDateKey.localeCompare(b.examDateKey)
    );
    const soonest = sorted[0];
    return {
      plan: soonest,
      days: computeDaysRemaining(soonest.examDateKey),
    };
  }, [examPlans]);

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const prepared = await prepareHomeworkImage(file);
      setImagePreview(prepared.dataUrl);
      setImageBase64(prepared.base64);
      setImageMime(prepared.mimeType);
    } catch (err) {
      setErrorMsg(
        formatReadableError(err, 'Could not read syllabus/textbook photo.')
      );
    }
  };

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageBase64 && !examTitle.trim()) {
      setErrorMsg('Please snap/upload a syllabus page photo or enter an exam title.');
      return;
    }

    setGenerating(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/exam/plan-from-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imageBase64 || undefined,
          imageMimeType: imageMime || undefined,
          subject,
          examTitle: examTitle.trim(),
          studentClass: family.studentClass || 'Class 8',
          examDateKey,
        }),
      });
      const data = await parseApiJson<{
        subject: string;
        examTitle: string;
        topics: string[];
        revisionDays: string[];
        questions: QuizQuestion[];
      }>(res, 'Could not build revision plan from photo.');

      const planId = await saveExamPlan(family, actorUid, {
        subject: data.subject,
        examTitle: data.examTitle,
        examDateKey,
        topics: data.topics,
        revisionDays: data.revisionDays,
      });

      if (data.questions?.length) {
        setCachedPlanQuestions((prev) => ({
          ...prev,
          [planId]: data.questions,
        }));
      }

      setExamTitle('');
      setImagePreview(null);
      setImageBase64(null);
      setImageMime(null);
      setSuccessMsg(
        `Created 7-Day Revision Plan & 10-Question Quiz for "${data.examTitle}".`
      );
    } catch (err) {
      setErrorMsg(formatReadableError(err, 'Failed to generate exam plan.'));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
              Gemini Vision Syllabus Scanner · 7-Day Plan &amp; 10-Q Quiz
            </p>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
              Exam Countdown &amp; Photo Homework Checker
            </h2>
          </div>

          {nextExamCountdown && (
            <div className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-[#042F2E] border border-amber-200 dark:border-[#F59E0B]/35 text-right shrink-0">
              <p className="text-[11px] font-semibold text-[#D97706] dark:text-[#F59E0B]">
                Next: {nextExamCountdown.plan.subject}
              </p>
              <p className="font-mono text-2xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums leading-tight">
                {nextExamCountdown.days} day{nextExamCountdown.days === 1 ? '' : 's'} left
              </p>
            </div>
          )}
        </div>

        {/* Form to set Exam Date + Upload Syllabus Photo */}
        <form
          onSubmit={(e) => void handleCreatePlan(e)}
          className="p-4 sm:p-5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Subject
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]"
              >
                {[
                  'Math',
                  'Science',
                  'Physics',
                  'Chemistry',
                  'Biology',
                  'Coding',
                  'English',
                  'Social Studies',
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Exam Title (Optional if Photo Uploaded)
              </label>
              <input
                type="text"
                maxLength={120}
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="e.g. Midterm Algebra & Triangles"
                className="w-full px-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs text-slate-900 dark:text-[#F8FAFC]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Upcoming Exam Date
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  required
                  value={examDateKey}
                  onChange={(e) => setExamDateKey(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs font-mono text-slate-900 dark:text-[#F8FAFC]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhotoPick(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-[#064E3B] dark:border dark:border-[#F59E0B]/35 text-amber-950 dark:text-[#F59E0B] text-xs font-semibold min-h-[42px] cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                {imagePreview ? 'Change Syllabus / Page Photo' : 'Snap or Upload Textbook / Syllabus'}
              </button>

              {imagePreview && (
                <div className="flex items-center gap-2">
                  <img
                    src={imagePreview}
                    alt="Syllabus preview"
                    className="w-10 h-10 rounded-lg object-cover border border-stone-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImagePreview(null);
                      setImageBase64(null);
                      setImageMime(null);
                    }}
                    aria-label="Remove syllabus photo"
                    className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs sm:text-sm font-semibold min-h-[44px] disabled:opacity-50 cursor-pointer"
            >
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing with Gemini Vision...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  Generate 7-Day Plan &amp; 10-Q Quiz
                </>
              )}
            </button>
          </div>

          {errorMsg && (
            <p className="text-xs font-medium text-red-700 dark:text-red-300">
              {errorMsg}
            </p>
          )}
          {successMsg && (
            <p className="text-xs font-medium text-[#065F46] dark:text-[#F59E0B]">
              {successMsg}
            </p>
          )}
        </form>

        {/* Saved Exam Plans */}
        {examPlans.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-emerald-200/80">
            No exam plans yet. Upload a textbook table of contents or chapter photo above
            to build a 7-Day Revision Plan and 10-Question Practice Quiz.
          </p>
        ) : (
          <div className="space-y-4">
            {examPlans.map((plan) => {
              const daysLeft = computeDaysRemaining(plan.examDateKey);
              return (
                <article
                  key={plan.id}
                  className="p-5 rounded-2xl bg-[#FAF9F6] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B] tabular-nums">
                        {plan.subject} · {plan.examDateKey} · {daysLeft} day
                        {daysLeft === 1 ? '' : 's'} remaining
                      </p>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
                        {plan.examTitle}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-emerald-200/80 mt-1">
                        Topics: {plan.topics.join(' · ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {plan.quizScore >= 0 && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums ${
                            plan.quizPassed
                              ? 'text-[#065F46] dark:text-emerald-300'
                              : 'text-[#D97706] dark:text-[#F59E0B]'
                          }`}
                        >
                          {plan.quizPassed && <CheckCircle2 className="w-3.5 h-3.5" />}
                          Best: {plan.quizScore}%
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => setQuizTargetPlan(plan)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[38px] cursor-pointer"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        {plan.walletCredited
                          ? 'Retake 10-Q Quiz'
                          : 'Take 10-Q Quiz (+30m on 70%+)'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void deleteExamPlan(family.familyCode, plan.id)}
                        aria-label="Delete exam plan"
                        className="w-9 h-9 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-emerald-800 text-slate-400 hover:text-red-600 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* 7-Day Revision Plan List */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-stone-200/70 dark:border-emerald-800/70">
                    {plan.revisionDays.map((dayText, i) => (
                      <div
                        key={i}
                        className="px-3 py-2 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200/80 dark:border-[#F59E0B]/15 text-xs text-slate-700 dark:text-emerald-100 leading-relaxed"
                      >
                        {dayText}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {quizTargetPlan && (
        <PracticeQuizModal
          mode="exam_plan"
          family={family}
          actorUid={actorUid}
          examPlan={quizTargetPlan}
          initialQuestions={cachedPlanQuestions[quizTargetPlan.id]}
          onClose={() => setQuizTargetPlan(null)}
        />
      )}
    </div>
  );
};
