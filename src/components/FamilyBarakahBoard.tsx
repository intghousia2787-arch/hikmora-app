import React, { useState } from 'react';
import {
  Award,
  Check,
  Edit3,
  HeartHandshake,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  incrementBarakahSadaqah,
  toggleBarakahToday,
  updateBarakahConfig,
} from '../lib/familyService';
import { formatReadableError } from '../lib/imageUtils';
import { getTodayDateKey } from '../lib/prayerUtils';
import type {
  BarakahChallengeType,
  FamilyDoc,
  ToolkitState,
} from '../lib/types';

interface FamilyBarakahBoardProps {
  mode: 'student' | 'parent';
  family: FamilyDoc;
  actorUid: string;
  toolkit: ToolkitState;
}

const PRESET_CHALLENGES: Array<{
  type: BarakahChallengeType;
  label: string;
  goal: string;
  reward: string;
}> = [
  {
    type: 'fajr_math',
    label: 'Fajr + Math Streak',
    goal: '7 Days of Fajr + 30 Mins Math Revision Together',
    reward: 'Friday ice cream outing',
  },
  {
    type: 'sadaqah_jar',
    label: 'Kindness & Sadaqah Jar',
    goal: 'Weekly Charity / Kindness Jar — 5 Good Deeds Together',
    reward: 'Pick family weekend picnic spot',
  },
  {
    type: 'quran_family',
    label: 'Family Surah Reflection',
    goal: 'Read 10 Ayat Together Daily in Maktabat al-Hikmah',
    reward: 'Special Saturday family dinner',
  },
];

/** Collectible custom Islamic Geometric Badge SVG */
const IslamicGeometricBadgeSvg: React.FC<{ variant: number }> = ({ variant }) => {
  const colors = ['#065F46', '#D97706', '#047857', '#B45309', '#0F766E'];
  const fill = colors[variant % colors.length];
  return (
    <svg
      viewBox="0 0 48 48"
      className="w-9 h-9 shrink-0"
      aria-hidden="true"
    >
      <polygon
        points="24,3 30,18 45,24 30,30 24,45 18,30 3,24 18,18"
        fill={fill}
        fillOpacity="0.16"
        stroke={fill}
        strokeWidth="2"
      />
      <rect
        x="14"
        y="14"
        width="20"
        height="20"
        transform="rotate(45 24 24)"
        fill="none"
        stroke="#D97706"
        strokeWidth="1.6"
      />
      <circle cx="24" cy="24" r="5" fill={fill} />
    </svg>
  );
};

export const FamilyBarakahBoard: React.FC<FamilyBarakahBoardProps> = ({
  mode,
  family,
  actorUid,
  toolkit,
}) => {
  const [editing, setEditing] = useState(false);
  const [goalInput, setGoalInput] = useState(toolkit.barakahGoalTitle);
  const [rewardInput, setRewardInput] = useState(toolkit.barakahCustomReward);
  const [typeInput, setTypeInput] = useState<BarakahChallengeType>(
    toolkit.barakahChallengeType
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const todayKey = getTodayDateKey();
  const checkedToday = toolkit.barakahDaysCompleted.includes(todayKey);
  const streakDays = toolkit.barakahDaysCompleted.length;

  const handleToggleToday = async () => {
    setBusy(true);
    setMsg('');
    try {
      await toggleBarakahToday(family, actorUid);
    } catch (err) {
      setMsg(formatReadableError(err, 'Could not update Barakah streak.'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddSadaqah = async () => {
    setBusy(true);
    setMsg('');
    try {
      await incrementBarakahSadaqah(family, actorUid);
      setMsg('Added a kindness / Sadaqah token to the family jar!');
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      setMsg(formatReadableError(err, 'Could not add kindness token.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await updateBarakahConfig(family, {
        barakahGoalTitle: goalInput,
        barakahChallengeType: typeInput,
        barakahCustomReward: rewardInput,
      });
      setEditing(false);
      setMsg('Updated shared Family Barakah challenge!');
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      setMsg(formatReadableError(err, 'Could not save challenge settings.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            Shared Household Goal · Team Motivation
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Family Barakah Streaks &amp; Sadaqah Challenge
          </h2>
        </div>

        {mode === 'parent' && (
          <button
            type="button"
            onClick={() => {
              setGoalInput(toolkit.barakahGoalTitle);
              setRewardInput(toolkit.barakahCustomReward);
              setTypeInput(toolkit.barakahChallengeType);
              setEditing((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] min-h-[38px] cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#065F46] dark:text-[#F59E0B]" />
            {editing ? 'Cancel' : 'Edit Goal & Reward'}
          </button>
        )}
      </div>

      {editing && mode === 'parent' && (
        <form
          onSubmit={(e) => void handleSaveConfig(e)}
          className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/30 space-y-3"
        >
          <div className="flex flex-wrap gap-1.5">
            {PRESET_CHALLENGES.map((preset) => (
              <button
                key={preset.type}
                type="button"
                onClick={() => {
                  setTypeInput(preset.type);
                  setGoalInput(preset.goal);
                  setRewardInput(preset.reward);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  typeInput === preset.type
                    ? 'bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950'
                    : 'bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/20 text-slate-700 dark:text-emerald-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Household Challenge Goal
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs text-slate-900 dark:text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-emerald-100 mb-1">
                Real-World Family Reward
              </label>
              <input
                type="text"
                maxLength={120}
                value={rewardInput}
                onChange={(e) => setRewardInput(e.target.value)}
                placeholder="e.g. Friday ice cream outing"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 dark:border-[#F59E0B]/25 bg-white dark:bg-[#064E3B] text-xs text-slate-900 dark:text-[#F8FAFC]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold min-h-[38px] cursor-pointer"
          >
            Save Shared Family Goal
          </button>
        </form>
      )}

      {/* Active Goal + 7-Day Visual Streak */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-[#F8FAFC]">
              {toolkit.barakahGoalTitle}
            </p>
            {toolkit.barakahCustomReward && (
              <p className="text-xs text-[#D97706] dark:text-[#F59E0B] font-medium mt-0.5 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                7-Day Family Reward: {toolkit.barakahCustomReward}
              </p>
            )}
          </div>
          <span className="font-mono text-sm font-bold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
            {streakDays} / 7 days
          </span>
        </div>

        {/* 7-Day Visual Streak Tracker */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
            const done = dayNum <= streakDays;
            return (
              <div
                key={dayNum}
                className={`py-2 sm:py-2.5 px-0.5 rounded-xl border text-center transition-colors min-w-0 ${
                  done
                    ? 'bg-[#065F46] dark:bg-[#F59E0B] border-[#065F46] dark:border-[#F59E0B] text-white dark:text-slate-950'
                    : 'bg-white dark:bg-[#064E3B] border-stone-200 dark:border-[#F59E0B]/20 text-slate-500 dark:text-emerald-200/70'
                }`}
              >
                <p className="text-[9px] sm:text-[10px] font-semibold truncate">D{dayNum}</p>
                <div className="mt-1 flex justify-center">
                  {done ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-current opacity-40" />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Actions: Check-in Today & Kindness / Sadaqah Jar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleToggleToday()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px] cursor-pointer ${
              checkedToday
                ? 'bg-emerald-100 dark:bg-[#064E3B] border border-[#065F46] dark:border-[#F59E0B] text-[#065F46] dark:text-[#F59E0B]'
                : 'bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white'
            }`}
          >
            <Check className="w-4 h-4" />
            {checkedToday ? 'Today Checked Together' : 'Check Off Today Together'}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAddSadaqah()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-[#064E3B] hover:bg-amber-100 border border-amber-200 dark:border-[#F59E0B]/30 text-amber-950 dark:text-[#F59E0B] text-xs font-semibold min-h-[42px] cursor-pointer"
          >
            <HeartHandshake className="w-4 h-4" />
            <span>Kindness / Sadaqah Jar ({toolkit.barakahSadaqahCount})</span>
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Collectible Islamic Geometric Badges */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-slate-700 dark:text-emerald-100 flex items-center gap-1.5">
          <Award className="w-4 h-4 text-[#D97706] dark:text-[#F59E0B]" />
          Collectible Barakah Geometric Badges
        </p>

        {toolkit.barakahBadges.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-emerald-200/75">
            Complete Day 1 together or add 3 acts to the Kindness Jar to unlock your first
            Islamic geometric badge.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {toolkit.barakahBadges.map((badge, idx) => (
              <div
                key={badge}
                className="p-3 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-amber-200/80 dark:border-[#F59E0B]/30 flex items-center gap-3"
              >
                <IslamicGeometricBadgeSvg variant={idx} />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC] truncate">
                    {badge}
                  </p>
                  <p className="text-[10px] text-[#D97706] dark:text-[#F59E0B]">
                    Unlocked Together
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {msg && (
        <p className="text-xs font-medium text-[#065F46] dark:text-[#F59E0B]">
          {msg}
        </p>
      )}
    </section>
  );
};
