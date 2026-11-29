import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Coins,
  Gamepad2,
  KeyRound,
  Lock,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Unlock,
  Youtube,
} from 'lucide-react';
import {
  creditWalletMinutes,
  resetWalletByParent,
  updateLockSettings,
} from '../lib/familyService';
import { formatReadableError } from '../lib/imageUtils';
import type { FamilyDoc, ToolkitState } from '../lib/types';

interface ScreenTimeWalletCardProps {
  mode: 'student' | 'parent';
  family: FamilyDoc;
  actorUid: string;
  toolkit: ToolkitState;
  pinOverrideActive: boolean;
  onOpenDailyQuiz?: () => void;
  onOpenLibrary?: () => void;
  onOpenVideoVault?: () => void;
  onOpenGames?: () => void;
  onRequestPinOverride?: () => void;
  onRequestParentSettingsPin?: (onVerified: () => void) => void;
}

export const ScreenTimeWalletCard: React.FC<ScreenTimeWalletCardProps> = ({
  mode,
  family,
  actorUid,
  toolkit,
  pinOverrideActive,
  onOpenDailyQuiz,
  onOpenLibrary,
  onOpenVideoVault,
  onOpenGames,
  onRequestPinOverride,
  onRequestParentSettingsPin,
}) => {
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [settingsPinUnlocked, setSettingsPinUnlocked] = useState(false);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setSettingsPinUnlocked(false);
  }, [family.familyCode, toolkit.lockParentSettings]);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
        statusTimerRef.current = null;
      }
    };
  }, []);

  const worshipOrStudyTargetDone =
    toolkit.dailyQuizCompleted || toolkit.dailyAdhkarCompleted;
  const isVaultAccessible =
    !toolkit.lockVideoVault || worshipOrStudyTargetDone || pinOverrideActive;
  const isGamesAccessible =
    !toolkit.lockRewardGames || worshipOrStudyTargetDone || pinOverrideActive;

  const parentSettingsGateActive =
    mode === 'parent' && toolkit.lockParentSettings && !settingsPinUnlocked;

  const handleParentAction = async (fn: () => Promise<void>, msg: string) => {
    setBusy(true);
    setStatusMsg('');
    try {
      await fn();
      setStatusMsg(msg);
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
      statusTimerRef.current = setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setStatusMsg(formatReadableError(err, 'Could not update Reward Bank.'));
    } finally {
      setBusy(false);
    }
  };

  const handleToggleLock = (
    key: 'lockVideoVault' | 'lockRewardGames' | 'lockParentSettings' | 'manualUnlockOverride',
    nextVal: boolean
  ) => {
    const run = () => {
      void handleParentAction(
        () => updateLockSettings(family, { [key]: nextVal }),
        'Study Lock setting updated.'
      );
    };

    if (parentSettingsGateActive && onRequestParentSettingsPin) {
      onRequestParentSettingsPin(() => {
        setSettingsPinUnlocked(true);
        run();
      });
      return;
    }
    run();
  };

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            Worship &amp; Study First · Screen-Time Reward Bank
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Screen-Time Wallet
          </h2>
          <p className="text-xs text-slate-500 dark:text-emerald-200/80 tabular-nums">
            Earned today: {toolkit.walletEarnedToday} min · Spent today:{' '}
            {toolkit.walletSpentToday} min
          </p>
        </div>

        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-emerald-50/80 dark:bg-[#042F2E] border border-emerald-200/70 dark:border-[#F59E0B]/30">
          <Coins className="w-6 h-6 text-[#D97706] dark:text-[#F59E0B] shrink-0" />
          <div>
            <p className="text-[11px] font-medium text-slate-600 dark:text-emerald-200/80">
              Available Balance
            </p>
            <p className="font-mono text-2xl sm:text-3xl font-bold text-[#065F46] dark:text-[#F59E0B] tabular-nums leading-none mt-0.5">
              {toolkit.walletBalanceMinutes}
              <span className="text-xs font-sans font-semibold text-slate-500 dark:text-emerald-200/75 ml-1">
                min
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Daily Unlock Targets Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div
          className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
            toolkit.dailyQuizCompleted
              ? 'bg-emerald-50/60 dark:bg-[#042F2E] border-emerald-200 dark:border-[#F59E0B]/40'
              : 'bg-[#FAF9F6] dark:bg-[#042F2E]/70 border-stone-200 dark:border-[#F59E0B]/20'
          }`}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  toolkit.dailyQuizCompleted
                    ? 'text-[#065F46] dark:text-[#F59E0B]'
                    : 'text-slate-300 dark:text-emerald-700'
                }`}
              />
              <span>10-Min Math/Science Quiz</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-emerald-200/80">
              {toolkit.dailyQuizCompleted
                ? 'Completed today · +30m credited'
                : 'Score 60%+ to earn +30m & unlock rewards'}
            </p>
          </div>
          {mode === 'student' && onOpenDailyQuiz && (
            <button
              type="button"
              onClick={onOpenDailyQuiz}
              className="shrink-0 px-3 py-2 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[38px] cursor-pointer"
            >
              {toolkit.dailyQuizCompleted ? 'Retake' : 'Start +30m'}
            </button>
          )}
        </div>

        <div
          className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
            toolkit.dailyAdhkarCompleted
              ? 'bg-emerald-50/60 dark:bg-[#042F2E] border-emerald-200 dark:border-[#F59E0B]/40'
              : 'bg-[#FAF9F6] dark:bg-[#042F2E]/70 border-stone-200 dark:border-[#F59E0B]/20'
          }`}
        >
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
              <BookOpen
                className={`w-4 h-4 shrink-0 ${
                  toolkit.dailyAdhkarCompleted
                    ? 'text-[#D97706] dark:text-[#F59E0B]'
                    : 'text-slate-300 dark:text-emerald-700'
                }`}
              />
              <span>Daily Surah / Adhkar Target</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-emerald-200/80">
              {toolkit.dailyAdhkarCompleted
                ? 'Completed in Maktabat al-Hikmah · +30m credited'
                : 'Finish daily reading in Maktabat al-Hikmah (+30m)'}
            </p>
          </div>
          {mode === 'student' && onOpenLibrary && (
            <button
              type="button"
              onClick={onOpenLibrary}
              className="shrink-0 px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-[#064E3B] dark:border dark:border-[#F59E0B]/30 text-amber-950 dark:text-[#F59E0B] text-xs font-semibold min-h-[38px] cursor-pointer"
            >
              {toolkit.dailyAdhkarCompleted ? 'Open' : 'Read +30m'}
            </button>
          )}
        </div>
      </div>

      {/* Student Action Footer */}
      {mode === 'student' && (
        <div className="pt-2 border-t border-stone-100 dark:border-emerald-800/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            {onOpenVideoVault && (
              <button
                type="button"
                onClick={onOpenVideoVault}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-[#042F2E] hover:bg-stone-200 dark:hover:bg-[#042F2E]/80 border border-stone-200 dark:border-[#F59E0B]/25 text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] min-h-[40px] cursor-pointer"
              >
                {isVaultAccessible ? (
                  <Youtube className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B]" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                )}
                Safe Video Vault
              </button>
            )}
            {onOpenGames && (
              <button
                type="button"
                onClick={onOpenGames}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-[#042F2E] hover:bg-stone-200 dark:hover:bg-[#042F2E]/80 border border-stone-200 dark:border-[#F59E0B]/25 text-xs font-semibold text-slate-800 dark:text-[#F8FAFC] min-h-[40px] cursor-pointer"
              >
                {isGamesAccessible ? (
                  <Gamepad2 className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B]" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                )}
                Brain Games
              </button>
            )}
          </div>

          {!worshipOrStudyTargetDone && !pinOverrideActive && onRequestPinOverride && (
            <button
              type="button"
              onClick={onRequestPinOverride}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D97706] dark:text-[#F59E0B] hover:underline min-h-[38px] cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Parent PIN Override
            </button>
          )}
          {pinOverrideActive && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#065F46] dark:text-emerald-300">
              <Unlock className="w-3.5 h-3.5" />
              Parent PIN Override Active Today
            </span>
          )}
        </div>
      )}

      {/* Parent Controls: Reward Adjustment + In-App Study Lock Module Toggles */}
      {mode === 'parent' && (
        <div className="pt-4 border-t border-stone-100 dark:border-emerald-800/80 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-emerald-100 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#065F46] dark:text-[#F59E0B]" />
              Parent Reward &amp; In-App Study Lock Controls
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void handleParentAction(
                    () =>
                      creditWalletMinutes(
                        family,
                        actorUid,
                        'parent',
                        15,
                        'Parent gifted +15 reward minutes'
                      ),
                    'Added +15m to Reward Bank.'
                  )
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 text-[#065F46] dark:text-[#F59E0B] text-xs font-semibold min-h-[36px] cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                15m
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void handleParentAction(
                    () =>
                      creditWalletMinutes(
                        family,
                        actorUid,
                        'parent',
                        30,
                        'Parent gifted +30 reward minutes'
                      ),
                    'Added +30m to Reward Bank.'
                  )
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold min-h-[36px] cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                +30m
              </button>
              <button
                type="button"
                disabled={busy || toolkit.walletBalanceMinutes === 0}
                onClick={() =>
                  void handleParentAction(
                    () => resetWalletByParent(family, actorUid),
                    'Reset wallet balance to 0 min.'
                  )
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-[#042F2E] border border-stone-200 dark:border-emerald-800 text-slate-700 dark:text-emerald-100 text-xs font-semibold min-h-[36px] cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {(
              [
                {
                  key: 'lockVideoVault' as const,
                  label: 'Lock Safe Video Vault',
                  sub: 'Require daily target or PIN',
                  checked: toolkit.lockVideoVault,
                },
                {
                  key: 'lockRewardGames' as const,
                  label: 'Lock Reward Games',
                  sub: 'Require daily target or PIN',
                  checked: toolkit.lockRewardGames,
                },
                {
                  key: 'lockParentSettings' as const,
                  label: 'PIN-Lock Settings',
                  sub: 'Re-verify PIN before changes',
                  checked: toolkit.lockParentSettings,
                },
                {
                  key: 'manualUnlockOverride' as const,
                  label: 'Today PIN Override',
                  sub: 'Unlock reward tabs today',
                  checked: toolkit.manualUnlockOverride,
                },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                disabled={busy}
                onClick={() => handleToggleLock(item.key, !item.checked)}
                className={`p-3 rounded-2xl border text-left transition-colors min-h-[56px] cursor-pointer ${
                  item.checked
                    ? 'bg-emerald-50/70 dark:bg-[#042F2E] border-emerald-200 dark:border-[#F59E0B]/35'
                    : 'bg-stone-50 dark:bg-[#042F2E]/50 border-stone-200 dark:border-emerald-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-[#F8FAFC]">
                    {item.label}
                  </span>
                  <span
                    className={`w-8 h-4.5 rounded-full relative transition-colors shrink-0 ${
                      item.checked
                        ? 'bg-[#065F46] dark:bg-[#F59E0B]'
                        : 'bg-stone-300 dark:bg-emerald-900'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white transition-transform ${
                        item.checked ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-emerald-200/75 mt-1">
                  {item.sub}
                </p>
              </button>
            ))}
          </div>

          {statusMsg && (
            <p className="text-xs font-medium text-[#065F46] dark:text-[#F59E0B]">
              {statusMsg}
            </p>
          )}
        </div>
      )}
    </section>
  );
};
