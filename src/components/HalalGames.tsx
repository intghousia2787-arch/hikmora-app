import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Coins,
  KeyRound,
  Lock,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { spendWalletMinutes } from '../lib/familyService';
import { useCompanion } from '../lib/companionContext';
import type { FamilyDoc, ToolkitState } from '../lib/types';
import { readBestScore } from './games/arcadeAudio';
import { DesertRunnerGame } from './games/DesertRunnerGame';
import { SkylineDashGame } from './games/SkylineDashGame';
import { StormArenaGame } from './games/StormArenaGame';
import { TurboRacerGame } from './games/TurboRacerGame';

interface HalalGamesProps {
  family: FamilyDoc;
  actorUid: string;
  toolkit: ToolkitState;
  studyMinutesToday?: number;
  sessionUnlocked?: boolean;
  pinOverrideActive: boolean;
  onRequestPinOverride: () => void;
  onGoToDailyQuiz: () => void;
  onGoToLibrary: () => void;
}

type ActiveGame = 'none' | 'desert' | 'skyline' | 'racer' | 'storm';

interface GameCardMeta {
  id: Exclude<ActiveGame, 'none'>;
  title: string;
  genre: string;
  description: string;
  cta: string;
  bestKey: string;
  bestUnit: string;
  gradientClass: string;
  posterSvg: React.ReactNode;
}

const GAME_CATALOG: GameCardMeta[] = [
  {
    id: 'desert',
    title: 'Desert Runner',
    genre: '3-Lane Endless Runner · Jump & Slide',
    description:
      'Dash along sandstone temple ruins, leap wooden hurdles, slide under emerald arches, and grab shields.',
    cta: 'Play Runner',
    bestKey: 'qalbi_best_desert_runner_v1',
    bestUnit: 'pts',
    gradientClass: 'from-[#0B3B36] via-[#B45309] to-[#F59E0B]',
    posterSvg: (
      <svg viewBox="0 0 320 140" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="drSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0B3B36" />
            <stop offset="55%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#FDE68A" />
          </linearGradient>
        </defs>
        <rect width="320" height="72" fill="url(#drSky)" />
        <circle cx="160" cy="48" r="22" fill="#FFFBEB" opacity="0.9" />
        <path d="M0 64 Q80 42 160 66 Q240 38 320 66 L320 140 L0 140 Z" fill="#B45309" />
        <rect y="66" width="320" height="74" fill="#D6B07A" />
        <polygon points="138,66 182,66 286,140 34,140" fill="#78522E" />
        <polygon points="144,66 176,66 266,140 54,140" fill="#A77C50" />
        <line x1="154" y1="66" x2="112" y2="140" stroke="#FEF3C7" strokeOpacity="0.4" strokeWidth="2" />
        <line x1="166" y1="66" x2="208" y2="140" stroke="#FEF3C7" strokeOpacity="0.4" strokeWidth="2" />
        <circle cx="160" cy="94" r="7" fill="#F59E0B" />
        <circle cx="160" cy="112" r="9" fill="#FBBF24" />
        <rect x="148" y="106" width="24" height="22" rx="6" fill="#065F46" />
        <circle cx="160" cy="99" r="7" fill="#E6B98A" />
        <path d="M153 98 A7 7 0 0 1 167 98" fill="#F8FAFC" />
      </svg>
    ),
  },
  {
    id: 'skyline',
    title: 'Skyline Rail Dash',
    genre: 'Track Runner · Trains & Magnet',
    description:
      'Switch between three metro rails, dodge oncoming trains, leap barriers, and collect golden coins with magnets.',
    cta: 'Play Dash',
    bestKey: 'qalbi_best_skyline_dash_v1',
    bestUnit: 'pts',
    gradientClass: 'from-[#0C4A6E] via-[#0284C7] to-[#38BDF8]',
    posterSvg: (
      <svg viewBox="0 0 320 140" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="skSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0C4A6E" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>
        </defs>
        <rect width="320" height="68" fill="url(#skSky)" />
        <rect x="26" y="24" width="26" height="44" fill="#1E3A8A" />
        <rect x="60" y="34" width="24" height="34" fill="#0F172A" />
        <rect x="236" y="20" width="28" height="48" fill="#1E3A8A" />
        <rect x="272" y="32" width="26" height="36" fill="#0F172A" />
        <rect y="64" width="320" height="76" fill="#334155" />
        <polygon points="134,64 186,64 298,140 22,140" fill="#475569" />
        <line x1="145" y1="64" x2="86" y2="140" stroke="#E2E8F0" strokeWidth="2" />
        <line x1="175" y1="64" x2="234" y2="140" stroke="#E2E8F0" strokeWidth="2" />
        <rect x="108" y="70" width="44" height="48" rx="6" fill="#0284C7" />
        <rect x="115" y="78" width="30" height="14" rx="2" fill="#0F172A" />
        <circle cx="119" cy="108" r="4" fill="#FEF08A" />
        <circle cx="141" cy="108" r="4" fill="#FEF08A" />
        <circle cx="204" cy="96" r="6" fill="#F59E0B" />
        <circle cx="218" cy="112" r="8" fill="#FBBF24" />
      </svg>
    ),
  },
  {
    id: 'racer',
    title: 'Oasis Turbo Racer',
    genre: 'Car Racing · Nitro Boost & Traffic',
    description:
      'Race a curved highway at top speed, weave past traffic for +50 Near-Miss bonuses, and hit Turbo Nitro.',
    cta: 'Play Racer',
    bestKey: 'qalbi_best_turbo_racer_v1',
    bestUnit: 'pts',
    gradientClass: 'from-[#0F172A] via-[#065F46] to-[#F59E0B]',
    posterSvg: (
      <svg viewBox="0 0 320 140" className="w-full h-full" aria-hidden="true">
        <defs>
          <linearGradient id="trSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="60%" stopColor="#065F46" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
        </defs>
        <rect width="320" height="62" fill="url(#trSky)" />
        <circle cx="160" cy="52" r="20" fill="#FEF3C7" />
        <rect y="60" width="320" height="80" fill="#15803D" />
        <polygon points="140,60 180,60 304,140 16,140" fill="#DC2626" />
        <polygon points="144,60 176,60 286,140 34,140" fill="#1E293B" />
        <line x1="160" y1="68" x2="160" y2="136" stroke="#F8FAFC" strokeWidth="3" strokeDasharray="10 8" />
        <rect x="192" y="76" width="28" height="18" rx="4" fill="#2563EB" />
        <rect x="128" y="102" width="64" height="24" rx="7" fill="#F59E0B" />
        <rect x="153" y="102" width="14" height="24" fill="#065F46" />
        <rect x="137" y="92" width="46" height="14" rx="5" fill="#0F172A" />
        <rect x="132" y="110" width="12" height="5" fill="#EF4444" />
        <rect x="176" y="110" width="12" height="5" fill="#EF4444" />
      </svg>
    ),
  },
  {
    id: 'storm',
    title: 'Storm Island Arena',
    genre: 'Battle Survival · Build Cover & Light-Tag',
    description:
      'Outlast 11 bots inside a shrinking Storm circle, build instant wooden cover walls, and win Victory Royale with zero violence.',
    cta: 'Drop In',
    bestKey: 'qalbi_best_storm_arena_v1',
    bestUnit: 'tags',
    gradientClass: 'from-[#0369A1] via-[#15803D] to-[#9333EA]',
    posterSvg: (
      <svg viewBox="0 0 320 140" className="w-full h-full" aria-hidden="true">
        <rect width="320" height="140" fill="#0369A1" />
        <rect x="44" y="16" width="232" height="108" rx="28" fill="#15803D" />
        <circle cx="160" cy="70" r="46" fill="none" stroke="#E879F9" strokeWidth="4" />
        <circle cx="160" cy="70" r="64" fill="rgba(126,34,206,0.28)" />
        <rect x="108" y="42" width="42" height="10" fill="#B45309" stroke="#FCD34D" strokeWidth="1.5" />
        <rect x="190" y="88" width="10" height="30" fill="#B45309" stroke="#FCD34D" strokeWidth="1.5" />
        <circle cx="152" cy="74" r="11" fill="#10B981" stroke="#FEF3C7" strokeWidth="2.5" />
        <line x1="152" y1="74" x2="174" y2="66" stroke="#FEF08A" strokeWidth="3" />
        <circle cx="206" cy="54" r="9" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="122" cy="88" r="9" fill="#8B5CF6" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="184" cy="60" r="4" fill="#FEF08A" />
      </svg>
    ),
  },
];

export const HalalGames: React.FC<HalalGamesProps> = ({
  family,
  actorUid,
  toolkit,
  studyMinutesToday = 0,
  sessionUnlocked = false,
  pinOverrideActive,
  onRequestPinOverride,
  onGoToDailyQuiz,
  onGoToLibrary,
}) => {
  const { name: companionName, awardBarakah } = useCompanion();
  const safeCompanionName = companionName?.trim() || 'Habibi';

  const [activeGame, setActiveGame] = useState<ActiveGame>('none');
  const [muted, setMuted] = useState(false);
  const [secondsTick, setSecondsTick] = useState(60);
  const [walletNotice, setWalletNotice] = useState('');
  const [bestVersion, setBestVersion] = useState(0);

  // Unlocked after studying (focus timer logged / studyMinutesToday > 0), daily quiz/adhkar, or Parent PIN override
  const studiedAfterSession = sessionUnlocked || studyMinutesToday > 0;
  const targetCompleted =
    studiedAfterSession ||
    toolkit.dailyQuizCompleted ||
    toolkit.dailyAdhkarCompleted;
  const isModuleLocked =
    toolkit.lockRewardGames && !targetCompleted && !pinOverrideActive;
  const usingWalletCountdown =
    !pinOverrideActive && toolkit.walletBalanceMinutes > 0;
  const canPlay =
    toolkit.walletBalanceMinutes > 0 || studiedAfterSession || pinOverrideActive;

  const familyRef = useRef(family);
  familyRef.current = family;
  const actorUidRef = useRef(actorUid);
  actorUidRef.current = actorUid;
  const walletBalanceRef = useRef(toolkit.walletBalanceMinutes);
  walletBalanceRef.current = toolkit.walletBalanceMinutes;
  const studiedRef = useRef(studiedAfterSession);
  studiedRef.current = studiedAfterSession;
  const secondsRemainingRef = useRef(60);
  const inFlightSpendRef = useRef(false);

  // Deduct 1 wallet minute per minute of active play when using wallet minutes
  useEffect(() => {
    if (activeGame === 'none' || pinOverrideActive || walletBalanceRef.current <= 0) {
      return;
    }

    secondsRemainingRef.current = 60;
    setSecondsTick(60);

    const t = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (walletBalanceRef.current <= 0) {
        if (!studiedRef.current) {
          setActiveGame('none');
          setWalletNotice(
            'Screen-Time Wallet reached 0 min. Finish a study session or daily goal to keep playing.'
          );
        }
        return;
      }

      if (secondsRemainingRef.current <= 1) {
        secondsRemainingRef.current = 60;
        setSecondsTick(60);
        if (!inFlightSpendRef.current) {
          inFlightSpendRef.current = true;
          void spendWalletMinutes(
            familyRef.current,
            actorUidRef.current,
            1,
            'Halal Games Arcade'
          )
            .then((remaining) => {
              if (remaining <= 0 && !studiedRef.current) {
                setActiveGame('none');
                setWalletNotice(
                  'Reward minutes finished! Complete another study session or daily task for more.'
                );
              }
            })
            .catch(() => {})
            .finally(() => {
              inFlightSpendRef.current = false;
            });
        }
      } else {
        secondsRemainingRef.current -= 1;
        setSecondsTick(secondsRemainingRef.current);
      }
    }, 1000);

    return () => clearInterval(t);
  }, [activeGame, pinOverrideActive]);

  const handleRoundFinish = useCallback(
    (label: string, score: number, bonus = 5) => {
      setBestVersion((v) => v + 1);
      if (score > 0) {
        awardBarakah(
          bonus,
          `${safeCompanionName}: Great ${label} run! · +${bonus} Barakah`
        );
      }
    },
    [awardBarakah, safeCompanionName]
  );

  if (isModuleLocked) {
    return (
      <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/30 p-8 text-center shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-[#042F2E] text-[#D97706] dark:text-[#F59E0B] mx-auto flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#D97706] dark:text-[#F59E0B]">
            Study First · Halal Arcade
          </p>
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Halal Games Unlock After Studying
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-emerald-100/85 max-w-md mx-auto leading-relaxed">
            Complete a Guided Focus session above, take a quick practice quiz, or finish your daily target in Maktabat al-Hikmah to unlock Desert Runner, Skyline Rail Dash, Oasis Turbo Racer, and Storm Island Arena.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onGoToDailyQuiz}
            className="px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[44px] cursor-pointer whitespace-nowrap"
          >
            Take Practice Quiz (+30m)
          </button>
          <button
            type="button"
            onClick={onGoToLibrary}
            className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 dark:bg-[#042F2E] text-amber-950 dark:text-[#F59E0B] text-xs font-semibold min-h-[44px] cursor-pointer whitespace-nowrap"
          >
            Open Maktabat al-Hikmah
          </button>
          <button
            type="button"
            onClick={onRequestPinOverride}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#D97706] dark:text-[#F59E0B] hover:underline min-h-[44px] cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Parent PIN Override
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#D97706] dark:text-[#F59E0B]">
            Unlocked After Studying · Zero Ads · Wholesome Arcade
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC] mt-0.5">
            Halal Games Arcade
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute game sound effects' : 'Mute game sound effects'}
            className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-[#042F2E] text-slate-700 dark:text-amber-300 hover:bg-stone-200 dark:hover:bg-emerald-900 flex items-center justify-center cursor-pointer transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 flex items-center gap-2 text-xs font-mono font-bold text-[#065F46] dark:text-[#F59E0B] tabular-nums whitespace-nowrap">
            <Coins className="w-4 h-4 shrink-0" />
            <span>
              {usingWalletCountdown
                ? `${toolkit.walletBalanceMinutes} min${activeGame !== 'none' ? ` · -1m in ${secondsTick}s` : ''}`
                : studiedAfterSession
                  ? 'Study reward active'
                  : 'PIN unlocked'}
            </span>
          </div>
        </div>
      </div>

      {walletNotice && (
        <p className="p-3 rounded-xl bg-amber-50 dark:bg-[#042F2E] border border-amber-200 dark:border-[#F59E0B]/30 text-xs font-medium text-amber-950 dark:text-[#F59E0B]">
          {walletNotice}
        </p>
      )}

      {activeGame === 'none' ? (
        <div
          key={bestVersion}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          {GAME_CATALOG.map((game) => {
            const best = readBestScore(game.bestKey);
            return (
              <div
                key={game.id}
                className="rounded-2xl overflow-hidden bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className={`relative h-36 w-full bg-gradient-to-br ${game.gradientClass} overflow-hidden`}>
                  {game.posterSvg}
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <p className="text-xs text-stone-500 dark:text-emerald-200/75 tabular-nums">
                      {game.genre}
                      {best > 0 ? ` · Best: ${best} ${game.bestUnit}` : ''}
                    </p>
                    <h3 className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
                      {game.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-emerald-200/80 leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!canPlay}
                    onClick={() => {
                      setSecondsTick(60);
                      setActiveGame(game.id);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:hover:bg-amber-400 dark:text-slate-950 text-white text-xs font-semibold min-h-[44px] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {game.cta}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : activeGame === 'desert' ? (
        <DesertRunnerGame
          muted={muted}
          onExit={() => setActiveGame('none')}
          onRoundFinish={(s) => handleRoundFinish('Desert Runner', s, 5)}
        />
      ) : activeGame === 'skyline' ? (
        <SkylineDashGame
          muted={muted}
          onExit={() => setActiveGame('none')}
          onRoundFinish={(s) => handleRoundFinish('Skyline Rail Dash', s, 5)}
        />
      ) : activeGame === 'racer' ? (
        <TurboRacerGame
          muted={muted}
          onExit={() => setActiveGame('none')}
          onRoundFinish={(s) => handleRoundFinish('Oasis Turbo Racer', s, 5)}
        />
      ) : (
        <StormArenaGame
          muted={muted}
          onExit={() => setActiveGame('none')}
          onRoundFinish={(s, victory) =>
            handleRoundFinish('Storm Island Arena', s, victory ? 15 : 5)
          }
        />
      )}
    </section>
  );
};
