import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Magnet,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { playArcadeSfx, readBestScore, saveBestScore } from './arcadeAudio';

interface SkylineDashGameProps {
  muted: boolean;
  onExit: () => void;
  onRoundFinish?: (score: number) => void;
}

type Phase = 'ready' | 'playing' | 'gameover';
type ItemKind = 'train' | 'barrier' | 'coin' | 'magnet' | 'boost';

interface RailEntity {
  id: number;
  lane: number;
  z: number;
  kind: ItemKind;
  collected?: boolean;
  color: string;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const BEST_KEY = 'qalbi_best_skyline_dash_v1';
const TRAIN_COLORS = ['#0284C7', '#0D9488', '#D97706'];

export const SkylineDashGame: React.FC<SkylineDashGameProps> = ({
  muted,
  onExit,
  onRoundFinish,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const finishCbRef = useRef(onRoundFinish);
  finishCbRef.current = onRoundFinish;

  const [phase, setPhase] = useState<Phase>('ready');
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [magnetActive, setMagnetActive] = useState(false);
  const [bestScore, setBestScore] = useState(() => readBestScore(BEST_KEY));

  const stateRef = useRef({
    phase: 'ready' as Phase,
    lane: 0,
    laneX: 0,
    jumpY: 0,
    jumpVy: 0,
    duckTimer: 0,
    speed: 0.48,
    distance: 0,
    coins: 0,
    magnetTimer: 0,
    boostTimer: 0,
    spawnTimer: 0.45,
    nextId: 1,
    entities: [] as RailEntity[],
    sparks: [] as Spark[],
    shake: 0,
    stride: 0,
    touchX: 0,
    touchY: 0,
    reportedOver: false,
  });

  const shiftLane = useCallback((dir: -1 | 1) => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    const next = Math.max(-1, Math.min(1, s.lane + dir));
    if (next !== s.lane) {
      s.lane = next;
      playArcadeSfx('lane', mutedRef.current);
    }
  }, []);

  const doJump = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    if (s.jumpY <= 2) {
      s.jumpVy = 590;
      s.duckTimer = 0;
      playArcadeSfx('jump', mutedRef.current);
    }
  }, []);

  const doDuck = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    s.duckTimer = 0.6;
    if (s.jumpY > 4) s.jumpVy = Math.min(s.jumpVy, -480);
    playArcadeSfx('slide', mutedRef.current);
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.lane = 0;
    s.laneX = 0;
    s.jumpY = 0;
    s.jumpVy = 0;
    s.duckTimer = 0;
    s.speed = 0.48;
    s.distance = 0;
    s.coins = 0;
    s.magnetTimer = 0;
    s.boostTimer = 0;
    s.spawnTimer = 0.4;
    s.entities = [];
    s.sparks = [];
    s.shake = 0;
    s.reportedOver = false;
    setScore(0);
    setCoins(0);
    setMagnetActive(false);
    setPhase('playing');
    playArcadeSfx('boost', mutedRef.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        shiftLane(-1);
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        shiftLane(1);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') {
        e.preventDefault();
        doJump();
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        doDuck();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doDuck, doJump, shiftLane, startGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const project = (lanePos: number, z: number, w: number, h: number) => {
      const horizonY = h * 0.3;
      const groundY = h * 0.93;
      const depth = Math.max(0.02, 1 - z);
      const persp = depth * depth * 0.72 + depth * 0.28;
      const y = horizonY + (groundY - horizonY) * persp;
      const roadHalf = w * 0.068 + w * 0.38 * persp;
      const x = w * 0.5 + lanePos * (roadHalf * 0.65);
      const scale = 0.22 + persp * 0.95;
      return { x, y, scale, persp };
    };

    const burst = (x: number, y: number, color: string, count: number) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const v = 60 + Math.random() * 140;
        s.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.4, color });
      }
    };

    const spawnWave = () => {
      const s = stateRef.current;
      const lanes = [-1, 0, 1];
      const safe = lanes[Math.floor(Math.random() * 3)];
      const mode = Math.random();

      if (mode < 0.45) {
        // Trains blocking 1 or 2 tracks
        const count = Math.random() < 0.55 ? 2 : 1;
        const shuffled = [...lanes].filter((l) => l !== safe).sort(() => Math.random() - 0.5);
        for (let i = 0; i < Math.min(count, shuffled.length); i += 1) {
          s.entities.push({
            id: s.nextId++,
            lane: shuffled[i],
            z: 1.02,
            kind: 'train',
            color: TRAIN_COLORS[Math.floor(Math.random() * TRAIN_COLORS.length)],
          });
        }
        // Coin arc on safe track
        for (let i = 0; i < 3; i += 1) {
          s.entities.push({
            id: s.nextId++,
            lane: safe,
            z: 0.92 + i * 0.08,
            kind: 'coin',
            color: '#FBBF24',
          });
        }
      } else if (mode < 0.8) {
        // Jumpable rail barriers + occasional magnet/2x
        for (const l of lanes) {
          if (l !== safe) {
            s.entities.push({
              id: s.nextId++,
              lane: l,
              z: 1,
              kind: 'barrier',
              color: '#EF4444',
            });
          } else {
            const dropPower = s.magnetTimer <= 0 && Math.random() < 0.22;
            s.entities.push({
              id: s.nextId++,
              lane: l,
              z: 1,
              kind: dropPower ? 'magnet' : 'coin',
              color: dropPower ? '#38BDF8' : '#FBBF24',
            });
          }
        }
      } else {
        // Full track coins + 1 fast train
        const trainLane = lanes[Math.floor(Math.random() * 3)];
        s.entities.push({
          id: s.nextId++,
          lane: trainLane,
          z: 1,
          kind: 'train',
          color: TRAIN_COLORS[Math.floor(Math.random() * TRAIN_COLORS.length)],
        });
        for (const l of lanes) {
          if (l !== trainLane) {
            s.entities.push({ id: s.nextId++, lane: l, z: 0.96, kind: 'coin', color: '#FBBF24' });
            s.entities.push({ id: s.nextId++, lane: l, z: 1.04, kind: 'coin', color: '#FBBF24' });
          }
        }
      }
    };

    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const tw = Math.max(320, Math.round(rect.width * dpr));
      const th = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width;
      const h = rect.height;

      const s = stateRef.current;

      if (s.phase === 'playing') {
        s.speed = Math.min(1.08, s.speed + dt * 0.015);
        s.distance += s.speed * dt * 60;
        s.stride += dt * (12 + s.speed * 10);
        s.laneX += (s.lane - s.laneX) * Math.min(1, dt * 16);

        if (s.jumpY > 0 || s.jumpVy > 0) {
          s.jumpY += s.jumpVy * dt;
          s.jumpVy -= 1650 * dt;
          if (s.jumpY < 0) {
            s.jumpY = 0;
            s.jumpVy = 0;
          }
        }
        if (s.duckTimer > 0) s.duckTimer = Math.max(0, s.duckTimer - dt);
        if (s.magnetTimer > 0) {
          s.magnetTimer = Math.max(0, s.magnetTimer - dt);
          if (s.magnetTimer === 0) setMagnetActive(false);
        }
        if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 3);

        s.spawnTimer -= dt * (0.9 + s.speed * 0.85);
        if (s.spawnTimer <= 0) {
          spawnWave();
          s.spawnTimer = 0.78 + Math.random() * 0.35;
        }

        const pPos = project(s.laneX, 0.06, w, h);

        for (const ent of s.entities) {
          const moveSpeed = ent.kind === 'train' ? s.speed * 1.28 : s.speed;
          ent.z -= moveSpeed * dt;
          if (ent.collected) continue;

          // Coin magnet pulls nearby coins across lanes
          if (ent.kind === 'coin' && s.magnetTimer > 0 && ent.z < 0.36 && ent.z > 0.01) {
            ent.collected = true;
            s.coins += 1;
            playArcadeSfx('coin', mutedRef.current);
            burst(pPos.x, pPos.y - 34, '#FBBF24', 5);
            continue;
          }

          if (ent.z < 0.13 && ent.z > 0.015 && Math.abs(ent.lane - s.laneX) < 0.46) {
            if (ent.kind === 'coin') {
              ent.collected = true;
              s.coins += 1;
              playArcadeSfx('coin', mutedRef.current);
              burst(pPos.x, pPos.y - 34, '#FBBF24', 7);
            } else if (ent.kind === 'magnet') {
              ent.collected = true;
              s.magnetTimer = 7;
              setMagnetActive(true);
              playArcadeSfx('win', mutedRef.current);
              burst(pPos.x, pPos.y - 34, '#38BDF8', 12);
            } else {
              const jumpedOver = ent.kind === 'barrier' && s.jumpY > 28;
              if (!jumpedOver) {
                ent.collected = true;
                s.phase = 'gameover';
                s.shake = 1;
                playArcadeSfx('over', mutedRef.current);
                burst(pPos.x, pPos.y - 30, '#EF4444', 18);
                const total = Math.floor(s.distance) + s.coins * 20;
                const best = saveBestScore(BEST_KEY, total);
                setScore(total);
                setCoins(s.coins);
                setBestScore(best);
                setPhase('gameover');
                if (!s.reportedOver) {
                  s.reportedOver = true;
                  finishCbRef.current?.(total);
                }
                break;
              }
            }
          }
        }

        s.entities = s.entities.filter((e) => e.z > -0.06 && !e.collected);

        hudTimer += dt;
        if (hudTimer >= 0.08 && s.phase === 'playing') {
          hudTimer = 0;
          setScore(Math.floor(s.distance) + s.coins * 20);
          setCoins(s.coins);
        }
      } else {
        s.stride += dt * 4;
      }

      for (const sp of s.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }
      s.sparks = s.sparks.filter((sp) => sp.life > 0);

      // Draw sunlit city skyline
      ctx.save();
      if (s.shake > 0) {
        ctx.translate((Math.random() - 0.5) * s.shake * 7, (Math.random() - 0.5) * s.shake * 7);
      }

      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      sky.addColorStop(0, '#0C4A6E');
      sky.addColorStop(0.6, '#0284C7');
      sky.addColorStop(1, '#BAE6FD');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.38);

      // City silhouettes
      ctx.fillStyle = '#0F172A';
      const towers = [0.06, 0.14, 0.22, 0.33, 0.66, 0.74, 0.84, 0.92];
      towers.forEach((tx, idx) => {
        const bw = w * 0.065;
        const bh = h * (0.14 + (idx % 3) * 0.055);
        ctx.fillStyle = idx % 2 === 0 ? '#1E3A8A' : '#0F172A';
        ctx.fillRect(tx * w - bw / 2, h * 0.31 - bh, bw, bh);
      });

      // Railbed sides
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, h * 0.3, w, h * 0.7);

      // Track corridor
      const tl = project(-1.55, 1, w, h);
      const tr = project(1.55, 1, w, h);
      const bl = project(-1.55, 0, w, h);
      const br = project(1.55, 0, w, h);
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(bl.x, bl.y);
      ctx.closePath();
      ctx.fill();

      // Railway sleepers scrolling
      const scroll = (s.distance * 0.09) % 1;
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 3;
      for (let i = 0; i < 10; i += 1) {
        const z = ((i / 10) + (1 - scroll)) % 1;
        const a = project(-1.45, z, w, h);
        const b = project(1.45, z, w, h);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      // Steel rails for 3 tracks
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      for (const lane of [-1, 0, 1]) {
        for (const railOff of [-0.28, 0.28]) {
          const a = project(lane + railOff, 1, w, h);
          const b = project(lane + railOff, 0, w, h);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Draw entities back-to-front
      const ordered = [...s.entities].sort((a, b) => b.z - a.z);
      for (const ent of ordered) {
        const p = project(ent.lane, ent.z, w, h);
        const sc = p.scale;
        if (ent.kind === 'coin') {
          const bob = Math.sin(ts / 150 + ent.id) * 4 * sc;
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 22 * sc + bob, 12 * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(p.x - 3 * sc, p.y - 25 * sc + bob, 4.5 * sc, 0, Math.PI * 2);
          ctx.fill();
        } else if (ent.kind === 'magnet') {
          const bob = Math.sin(ts / 170 + ent.id) * 5 * sc;
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 28 * sc + bob, 16 * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `bold ${Math.max(10, Math.round(14 * sc))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('M', p.x, p.y - 28 * sc + bob);
        } else if (ent.kind === 'barrier') {
          const bw = 60 * sc;
          const bh = 28 * sc;
          ctx.fillStyle = '#DC2626';
          ctx.fillRect(p.x - bw / 2, p.y - bh, bw, 11 * sc);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(p.x - bw / 2 + 8 * sc, p.y - bh + 2 * sc, 12 * sc, 7 * sc);
          ctx.fillRect(p.x + bw / 2 - 20 * sc, p.y - bh + 2 * sc, 12 * sc, 7 * sc);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(p.x - bw / 2 + 4 * sc, p.y - bh + 11 * sc, 6 * sc, bh - 11 * sc);
          ctx.fillRect(p.x + bw / 2 - 10 * sc, p.y - bh + 11 * sc, 6 * sc, bh - 11 * sc);
        } else if (ent.kind === 'train') {
          const tw2 = 72 * sc;
          const th2 = 82 * sc;
          ctx.fillStyle = ent.color;
          ctx.beginPath();
          ctx.roundRect(p.x - tw2 / 2, p.y - th2, tw2, th2, 8 * sc);
          ctx.fill();
          // Windshield
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(p.x - tw2 * 0.36, p.y - th2 + 12 * sc, tw2 * 0.72, 24 * sc);
          // Headlights
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(p.x - tw2 * 0.25, p.y - 16 * sc, 6 * sc, 0, Math.PI * 2);
          ctx.arc(p.x + tw2 * 0.25, p.y - 16 * sc, 6 * sc, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw Player Dasher
      const pl = project(s.laneX, 0.06, w, h);
      const ducking = s.duckTimer > 0;
      const bodyH = ducking ? 26 : 52;
      const py = pl.y - s.jumpY;
      const bob = s.jumpY > 4 ? 0 : Math.abs(Math.sin(s.stride)) * 5;

      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(pl.x, pl.y, 20, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      if (s.magnetTimer > 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pl.x, py - bodyH * 0.55, 36, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (!ducking) {
        const leg = Math.sin(s.stride) * 8;
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(pl.x - 10, py - 14 + leg * 0.35, 7, 14);
        ctx.fillRect(pl.x + 3, py - 14 - leg * 0.35, 7, 14);
      }

      // Sporty cyan jacket + gold stripe
      ctx.fillStyle = '#0EA5E9';
      ctx.beginPath();
      ctx.roundRect(pl.x - 14, py - bodyH - bob, 28, bodyH - (ducking ? 2 : 12), 8);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(pl.x - 14, py - (ducking ? 14 : 30) - bob, 28, 5);

      ctx.fillStyle = '#E6B98A';
      ctx.beginPath();
      ctx.arc(pl.x, py - bodyH - 8 - bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#065F46';
      ctx.beginPath();
      ctx.arc(pl.x, py - bodyH - 11 - bob, 11, Math.PI, 0);
      ctx.fill();

      for (const sp of s.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life * 2.4);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stateRef.current.touchX = e.clientX;
    stateRef.current.touchY = e.clientY;
  };
  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (stateRef.current.phase !== 'playing') return;
    const dx = e.clientX - stateRef.current.touchX;
    const dy = e.clientY - stateRef.current.touchY;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) shiftLane(dx > 0 ? 1 : -1);
    else if (dy < 0) doJump();
    else doDuck();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
        <div className="flex items-center gap-3 text-[#065F46] dark:text-[#F59E0B] font-mono tabular-nums">
          <span>Score: {score}</span>
          <span>Coins: {coins}</span>
          <span>Best: {bestScore}</span>
          {magnetActive && (
            <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300">
              <Magnet className="w-3.5 h-3.5" /> Magnet
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={onExit}
          className="text-slate-600 dark:text-emerald-200 hover:underline cursor-pointer min-h-[36px]"
        >
          Exit Game
        </button>
      </div>

      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[420px] rounded-2xl overflow-hidden border border-stone-300 dark:border-[#F59E0B]/35 bg-[#0C4A6E] select-none touch-none">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className="w-full h-full block"
        />
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center text-white gap-3">
            {phase === 'gameover' ? (
              <>
                <Trophy className="w-9 h-9 text-amber-300" />
                <h3 className="font-display text-2xl font-semibold">
                  Dash Finished · {score} pts
                </h3>
                <p className="text-xs text-sky-100/90 tabular-nums">
                  Coins: {coins} · Best Score: {bestScore}
                </p>
              </>
            ) : (
              <>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold">
                  Skyline Rail Dash
                </h3>
                <p className="text-xs sm:text-sm text-sky-100/90 max-w-sm">
                  Switch tracks to dodge oncoming metro trains, leap barriers, grab coin magnets, and race down the skyline rails!
                </p>
              </>
            )}
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-950 text-sm font-bold min-h-[46px] cursor-pointer shadow-md"
            >
              {phase === 'gameover' ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {phase === 'gameover' ? 'Play Again' : 'Start Dash'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-4 gap-2 max-w-md mx-auto">
        <button
          type="button"
          onClick={() => shiftLane(-1)}
          aria-label="Track left"
          className="h-12 rounded-xl bg-stone-200/90 dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 flex items-center justify-center text-slate-800 dark:text-amber-300 active:scale-95 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={doJump}
          aria-label="Jump"
          className="h-12 rounded-xl bg-sky-600 dark:bg-[#F59E0B] flex items-center justify-center text-white dark:text-slate-950 active:scale-95 cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={doDuck}
          aria-label="Duck"
          className="h-12 rounded-xl bg-amber-100 dark:bg-[#042F2E] border border-amber-300 dark:border-[#F59E0B]/40 flex items-center justify-center text-amber-950 dark:text-amber-300 active:scale-95 cursor-pointer"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => shiftLane(1)}
          aria-label="Track right"
          className="h-12 rounded-xl bg-stone-200/90 dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 flex items-center justify-center text-slate-800 dark:text-amber-300 active:scale-95 cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
