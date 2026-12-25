import React, { useState } from 'react';
import { Check, Flame, MoonStar, Pencil, Sparkles, X } from 'lucide-react';
import { CompanionAvatar } from './CompanionAvatar';
import { useCompanion } from '../lib/companionContext';
import { COMPANION_UI, formatTemplate, getLevelInfo } from '../lib/companionI18n';
import { readDailyProgress } from '../lib/dailyStreak';

interface CompanionProfileCardProps {
  compact?: boolean;
  className?: string;
}

export const CompanionProfileCard: React.FC<CompanionProfileCardProps> = ({
  compact = false,
  className = '',
}) => {
  const {
    name,
    renameCompanion,
    barakahPoints,
    dhikrToday,
    prayersToday,
    studyMinutesToday,
    mood,
    moodMessage,
    language,
    incrementDhikr,
    openPrayerPause,
  } = useCompanion();

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const ui = COMPANION_UI[language];
  const isRtl = language === 'ur';
  const levelInfo = getLevelInfo(barakahPoints, language);
  const streakDays = readDailyProgress().streakDays;
  const ptsToNext = Math.max(0, 100 - levelInfo.pointsInLevel);
  const streakLabel =
    language === 'te'
      ? `${streakDays} రోజుల స్ట్రీక్`
      : language === 'ur'
        ? `${streakDays} دن کا تسلسل`
        : language === 'hi'
          ? `${streakDays} दिन की स्ट्रीक`
          : `${streakDays}-day streak`;
  const nextLevelHint =
    language === 'te'
      ? `స్థాయి ${levelInfo.level + 1} కు ${ptsToNext} బరకత్ పాయింట్లు`
      : language === 'ur'
        ? `درجہ ${levelInfo.level + 1} تک ${ptsToNext} برکت پوائنٹس`
        : language === 'hi'
          ? `स्तर ${levelInfo.level + 1} तक ${ptsToNext} बरकत अंक`
          : `${ptsToNext} pts to Level ${levelInfo.level + 1}`;

  const moodLabel =
    mood === 'thriving'
      ? ui.moodThriving
      : mood === 'resting'
        ? ui.moodResting
        : ui.moodSleepy;

  const moodDotColor =
    mood === 'thriving'
      ? 'bg-emerald-600 dark:bg-emerald-400'
      : mood === 'resting'
        ? 'bg-amber-600 dark:bg-amber-400'
        : 'bg-sky-700 dark:bg-sky-300';

  const startEdit = () => {
    setDraftName(name);
    setEditing(true);
  };

  const commitEdit = () => {
    const cleaned = draftName.trim().slice(0, 28);
    if (cleaned) {
      renameCompanion(cleaned);
    }
    setEditing(false);
  };

  const cancelEdit = () => {
    setDraftName(name);
    setEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitEdit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  if (compact) {
    return (
      <section
        dir={isRtl ? 'rtl' : 'ltr'}
        className={`qalbi-sand-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 ${className}`}
      >
        <CompanionAvatar
          mood={mood}
          name={name}
          animate={mood === 'thriving'}
          className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shrink-0 border border-amber-700/20 shadow-sm"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {editing ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <input
                  type="text"
                  value={draftName}
                  maxLength={28}
                  autoFocus
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={ui.renamePlaceholder}
                  aria-label={ui.renamePlaceholder}
                  className="px-2.5 py-1 rounded-xl text-sm font-semibold bg-white dark:bg-emerald-950/90 border border-emerald-700/30 text-stone-900 dark:text-amber-50 focus:outline-none focus:ring-2 focus:ring-emerald-700/40 w-40"
                />
                <button
                  type="button"
                  onClick={commitEdit}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold bg-[#065F46] text-white hover:bg-[#054e3a] transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  {ui.save}
                </button>
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-stone-600 dark:text-emerald-100/80 hover:bg-stone-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  {ui.cancel}
                </button>
              </div>
            ) : (
              <div className="flex items-baseline gap-2.5 min-w-0">
                <h3 className="font-display text-xl font-bold text-stone-900 dark:text-amber-50 truncate">
                  {name}
                </h3>
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800 dark:text-amber-300 hover:underline underline-offset-2 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3 h-3" />
                  {ui.rename}
                </button>
              </div>
            )}
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-emerald-100/85">
              <span className={`w-2 h-2 rounded-full ${moodDotColor}`} aria-hidden="true" />
              {moodLabel}
            </span>
          </div>

          <p className="text-sm text-stone-700 dark:text-emerald-50/90 leading-snug">
            {moodMessage}
          </p>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-stone-600 dark:text-emerald-100/75 tabular-nums">
              <span>
                {formatTemplate(ui.levelLine, {
                  level: levelInfo.level,
                  title: levelInfo.title,
                  pts: levelInfo.pointsInLevel,
                })}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-stone-900/10 dark:bg-emerald-950/70 overflow-hidden">
              <div
                className="h-full rounded-full barakah-progress-fill transition-all duration-500"
                style={{ width: `${Math.max(4, levelInfo.pointsInLevel)}%` }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-4 text-xs text-stone-700 dark:text-emerald-100/85 tabular-nums">
              <span>
                <strong className="font-semibold text-stone-900 dark:text-amber-50">{prayersToday}/5</strong>{' '}
                {ui.prayersLabel}
              </span>
              <span>
                <strong className="font-semibold text-stone-900 dark:text-amber-50">{dhikrToday}</strong>{' '}
                {ui.dhikrLabel}
              </span>
              <span>
                <strong className="font-semibold text-stone-900 dark:text-amber-50">{studyMinutesToday}</strong>{' '}
                {ui.minUnit}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openPrayerPause('manual')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#065F46] text-white hover:bg-[#054e3a] transition-colors cursor-pointer"
            >
              <MoonStar className="w-3.5 h-3.5 text-amber-300" />
              {ui.prayerPauseBtn}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`qalbi-sand-card rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-emerald-800/80 dark:text-amber-300/90">
            {ui.companionLabel}
          </p>
          {editing ? (
            <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
              <input
                type="text"
                value={draftName}
                maxLength={28}
                autoFocus
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={ui.renamePlaceholder}
                aria-label={ui.renamePlaceholder}
                className="px-3 py-1.5 rounded-xl text-base font-semibold bg-white dark:bg-emerald-950/90 border border-emerald-700/35 text-stone-900 dark:text-amber-50 focus:outline-none focus:ring-2 focus:ring-emerald-700/40 w-44"
              />
              <button
                type="button"
                onClick={commitEdit}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#065F46] text-white hover:bg-[#054e3a] transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {ui.save}
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-stone-600 dark:text-emerald-100/80 hover:bg-stone-900/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                {ui.cancel}
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 dark:text-amber-50 tracking-tight">
                  {name}
                </h2>
                <button
                  type="button"
                  onClick={startEdit}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 dark:text-amber-300 hover:underline underline-offset-4 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {ui.rename}
                </button>
              </div>
              <p className="text-xs text-stone-600 dark:text-emerald-100/80">
                {formatTemplate(ui.companionTagline, { name })}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0 pt-1 text-xs font-semibold tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-stone-700 dark:text-emerald-100/90">
            <span className={`w-2 h-2 rounded-full ${moodDotColor}`} aria-hidden="true" />
            {moodLabel}
          </span>
          <span className="inline-flex items-center gap-1 text-[#B45309] dark:text-amber-300">
            <Flame className="w-3.5 h-3.5" />
            {streakLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5">
        <div className="relative shrink-0">
          <CompanionAvatar
            mood={mood}
            name={name}
            animate={mood === 'thriving'}
            className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl border border-amber-700/20 shadow-md"
          />
        </div>
        <div className="flex-1 min-w-0 text-center sm:text-start space-y-3">
          <p className="text-sm sm:text-base text-stone-800 dark:text-emerald-50/95 leading-relaxed">
            “{moodMessage}”
          </p>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-stone-600 dark:text-emerald-100/80 tabular-nums">
              {formatTemplate(ui.levelLine, {
                level: levelInfo.level,
                title: levelInfo.title,
                pts: levelInfo.pointsInLevel,
              })}
            </p>
            <div className="h-2.5 w-full rounded-full bg-stone-900/10 dark:bg-emerald-950/75 overflow-hidden">
              <div
                className="h-full rounded-full barakah-progress-fill transition-all duration-500"
                style={{ width: `${Math.max(5, levelInfo.pointsInLevel)}%` }}
              />
            </div>
            <p className="text-[11px] font-medium text-stone-500 dark:text-emerald-200/75 tabular-nums">
              {nextLevelHint}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 divide-x divide-stone-900/10 dark:divide-amber-300/15 border-y border-stone-900/10 dark:border-amber-300/15 py-3 text-center tabular-nums">
        <div className="px-2">
          <p className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-amber-50">
            {prayersToday}/5
          </p>
          <p className="text-[11px] font-medium text-stone-600 dark:text-emerald-100/75 mt-0.5">
            {ui.prayersLabel}
          </p>
        </div>
        <div className="px-2">
          <p className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-amber-50">
            {dhikrToday}
          </p>
          <p className="text-[11px] font-medium text-stone-600 dark:text-emerald-100/75 mt-0.5">
            {ui.dhikrLabel}
          </p>
        </div>
        <div className="px-2">
          <p className="text-lg sm:text-xl font-display font-bold text-stone-900 dark:text-amber-50">
            {studyMinutesToday}
            <span className="text-xs font-sans font-medium text-stone-500 dark:text-emerald-100/65 ms-0.5">
              {ui.minUnit}
            </span>
          </p>
          <p className="text-[11px] font-medium text-stone-600 dark:text-emerald-100/75 mt-0.5">
            {ui.studyLabel}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => incrementDhikr(1)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold qalbi-sand-subtle text-emerald-900 dark:text-amber-100 hover:bg-[#e7dcc9] dark:hover:bg-emerald-950/95 active:scale-[0.98] transition-all cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          {ui.quickDhikrBtn}
        </button>
        <button
          type="button"
          onClick={() => openPrayerPause('manual')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-semibold bg-[#065F46] text-white hover:bg-[#054e3a] active:scale-[0.98] transition-all shadow-sm cursor-pointer"
        >
          <MoonStar className="w-4 h-4 text-amber-300" />
          {ui.prayerPauseBtn}
        </button>
      </div>
    </section>
  );
};
