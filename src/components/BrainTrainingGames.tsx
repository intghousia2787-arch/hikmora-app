import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Coins,
  Gamepad2,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { spendWalletMinutes } from '../lib/familyService';
import type { FamilyDoc, ToolkitState } from '../lib/types';

interface BrainTrainingGamesProps {
  family: FamilyDoc;
  actorUid: string;
  toolkit: ToolkitState;
  pinOverrideActive: boolean;
  onRequestPinOverride: () => void;
  onGoToDailyQuiz: () => void;
  onGoToLibrary: () => void;
}

interface MathPrompt {
  question: string;
  answer: number;
  options: number[];
}

interface MemoryCard {
  id: string;
  pairId: string;
  label: string;
  flipped: boolean;
  matched: boolean;
}

const MEMORY_PAIRS: Array<{ pairId: string; a: string; b: string }> = [
  { pairId: 'alg', a: 'Al-Khwarizmi', b: 'Algebra & Algorithms' },
  { pairId: 'opt', a: 'Ibn al-Haytham', b: 'Optics & Camera' },
  { pairId: 'newt', a: 'F = m × a', b: 'Newton 2nd Law' },
  { pairId: 'cell', a: 'Mitochondria', b: 'Cellular Energy (ATP)' },
  { pairId: 'photo', a: 'Chlorophyll', b: 'Photosynthesis' },
  { pairId: 'geom', a: 'Pi (π ≈ 3.14)', b: 'Circle Ratio' },
];

function generateMathPrompt(): MathPrompt {
  const ops = ['+', '-', '×'] as const;
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = Math.floor(Math.random() * 24) + 6;
  let b = Math.floor(Math.random() * 14) + 3;
  if (op === '-' && b > a) [a, b] = [b, a];
  const answer = op === '+' ? a + b : op === '-' ? a - b : a * b;
  const optionSet = new Set<number>([answer]);
  while (optionSet.size < 4) {
    const offset = Math.floor(Math.random() * 11) - 5;
    const cand = Math.max(0, answer + (offset === 0 ? 3 : offset));
    optionSet.add(cand);
  }
  const options = Array.from(optionSet).sort(() => Math.random() - 0.5);
  return { question: `${a} ${op} ${b} = ?`, answer, options };
}

function buildShuffledMemoryDeck(): MemoryCard[] {
  const cards: MemoryCard[] = [];
  for (const pair of MEMORY_PAIRS) {
    cards.push({
      id: `${pair.pairId}-a`,
      pairId: pair.pairId,
      label: pair.a,
      flipped: false,
      matched: false,
    });
    cards.push({
      id: `${pair.pairId}-b`,
      pairId: pair.pairId,
      label: pair.b,
      flipped: false,
      matched: false,
    });
  }
  return cards.sort(() => Math.random() - 0.5);
}

export const BrainTrainingGames: React.FC<BrainTrainingGamesProps> = ({
  family,
  actorUid,
  toolkit,
  pinOverrideActive,
  onRequestPinOverride,
  onGoToDailyQuiz,
  onGoToLibrary,
}) => {
  const [activeGame, setActiveGame] = useState<'none' | 'math' | 'memory'>('none');
  const [secondsTick, setSecondsTick] = useState(60);
  const [walletNotice, setWalletNotice] = useState('');

  // Mental Math Sprint state
  const [mathPrompt, setMathPrompt] = useState<MathPrompt>(() =>
    generateMathPrompt()
  );
  const [mathScore, setMathScore] = useState(0);
  const [mathStreak, setMathStreak] = useState(0);
  const [mathFeedback, setMathFeedback] = useState<'none' | 'good' | 'try'>('none');

  // Memory Match state
  const [deck, setDeck] = useState<MemoryCard[]>(() => buildShuffledMemoryDeck());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [movesCount, setMovesCount] = useState(0);

  const targetCompleted =
    toolkit.dailyQuizCompleted || toolkit.dailyAdhkarCompleted;
  const isModuleLocked =
    toolkit.lockRewardGames && !targetCompleted && !pinOverrideActive;
  const canPlay = toolkit.walletBalanceMinutes > 0 || pinOverrideActive;

  const familyRef = useRef(family);
  familyRef.current = family;
  const actorUidRef = useRef(actorUid);
  actorUidRef.current = actorUid;
  const walletBalanceRef = useRef(toolkit.walletBalanceMinutes);
  walletBalanceRef.current = toolkit.walletBalanceMinutes;
  const secondsRemainingRef = useRef(60);
  const inFlightSpendRef = useRef(false);
  const mathTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const memoryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (mathTimeoutRef.current) clearTimeout(mathTimeoutRef.current);
      if (memoryTimeoutRef.current) clearTimeout(memoryTimeoutRef.current);
    };
  }, []);

  // Deduct 1 minute every 60 seconds while actively playing a game
  useEffect(() => {
    if (activeGame === 'none' || pinOverrideActive) return;
    if (walletBalanceRef.current <= 0) {
      setActiveGame('none');
      setWalletNotice(
        'Screen-Time Wallet reached 0 min. Complete a quiz or Adhkar target for +30m.'
      );
      return;
    }

    secondsRemainingRef.current = 60;
    setSecondsTick(60);

    const t = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      if (walletBalanceRef.current <= 0) {
        setActiveGame('none');
        setWalletNotice(
          'Screen-Time Wallet reached 0 min. Complete a quiz or Adhkar target for +30m.'
        );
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
            'Brain-Training Games'
          )
            .then((remaining) => {
              if (remaining <= 0) {
                setActiveGame('none');
                setWalletNotice(
                  'Reward minutes finished! Complete another daily task to earn more time.'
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

  const exitActiveGame = () => {
    if (mathTimeoutRef.current) {
      clearTimeout(mathTimeoutRef.current);
      mathTimeoutRef.current = null;
    }
    if (memoryTimeoutRef.current) {
      clearTimeout(memoryTimeoutRef.current);
      memoryTimeoutRef.current = null;
    }
    setMathFeedback('none');
    setSelectedIds([]);
    setActiveGame('none');
  };

  const handleMathOption = (val: number) => {
    if (mathFeedback !== 'none') return;
    if (val === mathPrompt.answer) {
      const nextStreak = mathStreak + 1;
      setMathStreak(nextStreak);
      setMathScore((s) => s + 10 + nextStreak * 2);
      setMathFeedback('good');
    } else {
      setMathStreak(0);
      setMathFeedback('try');
    }
    if (mathTimeoutRef.current) clearTimeout(mathTimeoutRef.current);
    mathTimeoutRef.current = setTimeout(() => {
      mathTimeoutRef.current = null;
      setMathFeedback('none');
      setMathPrompt(generateMathPrompt());
    }, 350);
  };

  const handleFlipCard = (card: MemoryCard) => {
    if (card.flipped || card.matched || selectedIds.length >= 2) return;
    const nextDeck = deck.map((c) =>
      c.id === card.id ? { ...c, flipped: true } : c
    );
    const nextSel = [...selectedIds, card.id];
    setDeck(nextDeck);
    setSelectedIds(nextSel);

    if (nextSel.length === 2) {
      setMovesCount((m) => m + 1);
      const [firstId, secondId] = nextSel;
      const first = nextDeck.find((c) => c.id === firstId);
      const second = nextDeck.find((c) => c.id === secondId);
      if (memoryTimeoutRef.current) clearTimeout(memoryTimeoutRef.current);
      if (first && second && first.pairId === second.pairId) {
        memoryTimeoutRef.current = setTimeout(() => {
          memoryTimeoutRef.current = null;
          setDeck((curr) =>
            curr.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, matched: true } : c
            )
          );
          setSelectedIds([]);
        }, 300);
      } else {
        memoryTimeoutRef.current = setTimeout(() => {
          memoryTimeoutRef.current = null;
          setDeck((curr) =>
            curr.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c
            )
          );
          setSelectedIds([]);
        }, 700);
      }
    }
  };

  if (isModuleLocked) {
    return (
      <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/30 p-8 text-center shadow-sm space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-[#042F2E] text-[#D97706] dark:text-[#F59E0B] mx-auto flex items-center justify-center">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
          Brain-Training Games Locked Until Daily Target
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-emerald-100/85 max-w-md mx-auto">
          Earn +30 minutes by finishing a 10-minute Math/Science practice quiz or your
          daily Surah/Adhkar goal in Maktabat al-Hikmah.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onGoToDailyQuiz}
            className="px-4 py-2.5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-semibold min-h-[40px] cursor-pointer"
          >
            Take Practice Quiz (+30m)
          </button>
          <button
            type="button"
            onClick={onGoToLibrary}
            className="px-4 py-2.5 rounded-xl bg-amber-100 dark:bg-[#042F2E] text-amber-950 dark:text-[#F59E0B] text-xs font-semibold min-h-[40px] cursor-pointer"
          >
            Open Maktabat al-Hikmah
          </button>
          <button
            type="button"
            onClick={onRequestPinOverride}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-[#D97706] dark:text-[#F59E0B] hover:underline cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Parent PIN Override
          </button>
        </div>
      </section>
    );
  }

  const allMemoryMatched = deck.every((c) => c.matched);

  return (
    <section className="bg-white dark:bg-[#064E3B] rounded-3xl border border-[rgba(6,95,70,0.14)] dark:border-[#F59E0B]/25 p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#D97706] dark:text-[#F59E0B]">
            Reward Arcade · Spend Earned Wallet Minutes
          </p>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900 dark:text-[#F8FAFC]">
            Brain-Training Games
          </h2>
        </div>

        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-[#042F2E] border border-emerald-200 dark:border-[#F59E0B]/30 flex items-center gap-2 text-xs font-mono font-bold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
          <Coins className="w-4 h-4" />
          <span>
            {toolkit.walletBalanceMinutes} min
            {activeGame !== 'none' && !pinOverrideActive
              ? ` · -1m in ${secondsTick}s`
              : ''}
          </span>
        </div>
      </div>

      {walletNotice && (
        <p className="p-3 rounded-xl bg-amber-50 dark:bg-[#042F2E] border border-amber-200 dark:border-[#F59E0B]/30 text-xs font-medium text-amber-950 dark:text-[#F59E0B]">
          {walletNotice}
        </p>
      )}

      {activeGame === 'none' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-[#064E3B] text-[#065F46] dark:text-[#F59E0B] flex items-center justify-center">
                <Brain className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Mental Math Sprint
              </h3>
              <p className="text-xs text-slate-600 dark:text-emerald-200/80">
                Sharpen rapid mental arithmetic and build answer streaks.
              </p>
            </div>
            <button
              type="button"
              disabled={!canPlay}
              onClick={() => {
                setSecondsTick(60);
                setMathPrompt(generateMathPrompt());
                setActiveGame('math');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[42px] disabled:opacity-45 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {canPlay ? 'Play Math Sprint' : 'Earn Minutes First'}
            </button>
          </div>

          <div className="p-5 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/25 flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-[#064E3B] text-[#D97706] dark:text-[#F59E0B] flex items-center justify-center">
                <Gamepad2 className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#F8FAFC]">
                Scholars &amp; Science Match
              </h3>
              <p className="text-xs text-slate-600 dark:text-emerald-200/80">
                Match Muslim polymaths and STEM concepts in a 12-card memory board.
              </p>
            </div>
            <button
              type="button"
              disabled={!canPlay}
              onClick={() => {
                setSecondsTick(60);
                setDeck(buildShuffledMemoryDeck());
                setSelectedIds([]);
                setMovesCount(0);
                setActiveGame('memory');
              }}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#065F46] hover:bg-emerald-900 dark:bg-[#F59E0B] dark:text-slate-950 text-white text-xs font-semibold min-h-[42px] disabled:opacity-45 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              {canPlay ? 'Play Memory Match' : 'Earn Minutes First'}
            </button>
          </div>
        </div>
      ) : activeGame === 'math' ? (
        <div className="p-5 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/30 space-y-5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
              Score: {mathScore} · Streak: {mathStreak}
            </span>
            <button
              type="button"
              onClick={exitActiveGame}
              className="font-semibold text-slate-600 dark:text-emerald-200 hover:underline cursor-pointer"
            >
              Exit Game
            </button>
          </div>

          <div className="text-center py-4">
            <p className="font-mono text-3xl sm:text-4xl font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums">
              {mathPrompt.question}
            </p>
            {mathFeedback !== 'none' && (
              <p
                className={`text-xs font-semibold mt-2 ${
                  mathFeedback === 'good'
                    ? 'text-[#065F46] dark:text-emerald-300'
                    : 'text-[#D97706] dark:text-[#F59E0B]'
                }`}
              >
                {mathFeedback === 'good' ? 'MashaAllah! Correct!' : 'Keep thinking!'}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {mathPrompt.options.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => handleMathOption(opt)}
                className="py-3.5 rounded-xl bg-white dark:bg-[#064E3B] border border-stone-200 dark:border-[#F59E0B]/25 hover:border-[#065F46] font-mono text-lg font-bold text-slate-900 dark:text-[#F8FAFC] tabular-nums min-h-[48px] cursor-pointer"
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-5 rounded-2xl bg-[#FAF8F5] dark:bg-[#042F2E] border border-stone-200 dark:border-[#F59E0B]/30 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-semibold text-[#065F46] dark:text-[#F59E0B] tabular-nums">
              Moves: {movesCount}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (memoryTimeoutRef.current) {
                    clearTimeout(memoryTimeoutRef.current);
                    memoryTimeoutRef.current = null;
                  }
                  setDeck(buildShuffledMemoryDeck());
                  setSelectedIds([]);
                  setMovesCount(0);
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#065F46] dark:text-[#F59E0B] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Shuffle
              </button>
              <button
                type="button"
                onClick={exitActiveGame}
                className="font-semibold text-slate-600 dark:text-emerald-200 hover:underline cursor-pointer"
              >
                Exit Game
              </button>
            </div>
          </div>

          {allMemoryMatched && (
            <div className="p-3 rounded-xl bg-emerald-100/80 dark:bg-[#064E3B] border border-emerald-300 dark:border-[#F59E0B]/40 flex items-center gap-2 text-xs font-semibold text-[#065F46] dark:text-[#F59E0B]">
              <Sparkles className="w-4 h-4" />
              MashaAllah! All 6 STEM &amp; Scholar pairs matched in {movesCount} moves!
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {deck.map((card) => {
              const revealed = card.flipped || card.matched;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleFlipCard(card)}
                  className={`p-3 rounded-xl border text-center text-xs font-semibold min-h-[72px] flex items-center justify-center transition-colors cursor-pointer ${
                    card.matched
                      ? 'bg-emerald-100 dark:bg-emerald-900/70 border-[#065F46] dark:border-emerald-400 text-[#065F46] dark:text-emerald-100'
                      : revealed
                        ? 'bg-white dark:bg-[#064E3B] border-[#D97706] dark:border-[#F59E0B] text-slate-900 dark:text-[#F8FAFC]'
                        : 'bg-[#065F46] dark:bg-[#064E3B] border-[#065F46] dark:border-[#F59E0B]/30 text-amber-200'
                  }`}
                >
                  {revealed ? (
                    <span className="flex items-center gap-1">
                      {card.matched && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      {card.label}
                    </span>
                  ) : (
                    'Qalbi OS'
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
