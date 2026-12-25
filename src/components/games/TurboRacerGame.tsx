import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Flame,
  Heart,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { playArcadeSfx, readBestScore, saveBestScore } from './arcadeAudio';

interface TurboRacerGameProps {
  muted: boolean;
  onExit: () => void;
  onRoundFinish?: (score: number) => void;
}

type Phase = 'ready' | 'playing' | 'gameover';

interface TrafficCar {
  id: number;
  lane: number; // -1.1, -0.37, 0.37, 1.1
  z: number;
  speed: number;
  color: string;
  nearMissed?: boolean;
  hit?: boolean;
}

interface Pickup {
  id: number;
  lane: number;
  z: number;
  kind: 'coin' | 'nitro';
  collected?: boolean;
}

interface FloatingTag {
  text: string;
  x: number;
  y: number;
  life: number;
  color: string;
}

const BEST_KEY = 'qalbi_best_turbo_racer_v1';
const CAR_COLORS = ['#DC2626', '#2563EB', '#0D9488', '#9333EA', '#EA580C'];
const LANES = [-1.05, -0.35, 0.35, 1.05];

export const TurboRacerGame: React.FC<TurboRacerGameProps> = ({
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
  const [speedKmh, setSpeedKmh] = useState(0);
  const [lives, setLives] = useState(3);
  const [nitroPct, setNitroPct] = useState(100);
  const [bestScore, setBestScore] = useState(() => readBestScore(BEST_KEY));

  const keysRef = useRef({ left: false, right: false, boost: false });
  const stateRef = useRef({
    phase: 'ready' as Phase,
    playerX: 0,
    steerVel: 0,
    speed: 0.42,
    nitro: 100,
    boosting: false,
    lives: 3,
    invuln: 0,
    distance: 0,
    bonus: 0,
    curve: 0,
    curveTarget: 0,
    curveTimer: 3,
    spawnTimer: 0.6,
    nextId: 1,
    cars: [] as TrafficCar[],
    pickups: [] as Pickup[],
    tags: [] as FloatingTag[],
    shake: 0,
    reportedOver: false,
  });

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.playerX = 0;
    s.steerVel = 0;
    s.speed = 0.46;
    s.nitro = 100;
    s.boosting = false;
    s.lives = 3;
    s.invuln = 0;
    s.distance = 0;
    s.bonus = 0;
    s.curve = 0;
    s.curveTarget = 0;
    s.curveTimer = 2.5;
    s.spawnTimer = 0.5;
    s.cars = [];
    s.pickups = [];
    s.tags = [];
    s.shake = 0;
    s.reportedOver = false;
    setScore(0);
    setSpeedKmh(120);
    setLives(3);
    setNitroPct(100);
    setPhase('playing');
    playArcadeSfx('boost', mutedRef.current);
  }, []);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (stateRef.current.phase !== 'playing') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startGame();
        }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        keysRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        keysRef.current.right = true;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'Shift') {
        e.preventDefault();
        if (!keysRef.current.boost && stateRef.current.nitro > 15) {
          playArcadeSfx('boost', mutedRef.current);
        }
        keysRef.current.boost = true;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysRef.current.right = false;
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === 'Shift') {
        keysRef.current.boost = false;
      }
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [startGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const project = (lanePos: number, z: number, curve: number, w: number, h: number) => {
      const horizonY = h * 0.32;
      const groundY = h * 0.94;
      const depth = Math.max(0.02, 1 - z);
      const persp = depth * depth * 0.72 + depth * 0.28;
      const y = horizonY + (groundY - horizonY) * persp;
      const roadHalf = w * 0.055 + w * 0.42 * persp;
      const curveOffset = curve * z * z * w * 0.22;
      const x = w * 0.5 + curveOffset + lanePos * (roadHalf * 0.62);
      const scale = 0.2 + persp * 0.95;
      return { x, y, roadHalf, scale };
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
        const steerInput = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        const wantBoost = keysRef.current.boost && s.nitro > 4;
        s.boosting = wantBoost;
        if (wantBoost) {
          s.nitro = Math.max(0, s.nitro - dt * 38);
        } else {
          s.nitro = Math.min(100, s.nitro + dt * 9);
        }

        const baseSpeed = Math.min(0.95, 0.46 + s.distance * 0.00018);
        const targetSpeed = wantBoost ? baseSpeed * 1.48 : baseSpeed;
        s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 4);
        s.distance += s.speed * dt * 110;

        // Curve shifts smoothly
        s.curveTimer -= dt;
        if (s.curveTimer <= 0) {
          s.curveTarget = (Math.random() - 0.5) * 1.25;
          s.curveTimer = 3.2 + Math.random() * 2.5;
        }
        s.curve += (s.curveTarget - s.curve) * Math.min(1, dt * 0.7);

        // Steering + gentle road drift
        s.steerVel = steerInput * (wantBoost ? 2.5 : 2.1);
        s.playerX = Math.max(-1.26, Math.min(1.26, s.playerX + s.steerVel * dt));

        if (s.invuln > 0) s.invuln = Math.max(0, s.invuln - dt);
        if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 2.8);

        // Spawn traffic cars & pickups
        s.spawnTimer -= dt * (0.75 + s.speed * 0.85);
        if (s.spawnTimer <= 0) {
          const lane = LANES[Math.floor(Math.random() * LANES.length)];
          s.cars.push({
            id: s.nextId++,
            lane,
            z: 1.02,
            speed: 0.24 + Math.random() * 0.22,
            color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
          });
          if (Math.random() < 0.65) {
            const openLanes = LANES.filter((l) => l !== lane);
            const pLane = openLanes[Math.floor(Math.random() * openLanes.length)];
            s.pickups.push({
              id: s.nextId++,
              lane: pLane,
              z: 1.04,
              kind: Math.random() < 0.28 ? 'nitro' : 'coin',
            });
          }
          s.spawnTimer = 0.55 + Math.random() * 0.4;
        }

        const pPos = project(s.playerX, 0.08, s.curve, w, h);

        // Move & check pickups
        for (const pk of s.pickups) {
          pk.z -= s.speed * dt;
          if (!pk.collected && pk.z < 0.14 && pk.z > 0.02 && Math.abs(pk.lane - s.playerX) < 0.36) {
            pk.collected = true;
            if (pk.kind === 'coin') {
              s.bonus += 40;
              playArcadeSfx('coin', mutedRef.current);
              s.tags.push({ text: '+40', x: pPos.x, y: pPos.y - 42, life: 0.7, color: '#FDE047' });
            } else {
              s.nitro = Math.min(100, s.nitro + 38);
              playArcadeSfx('boost', mutedRef.current);
              s.tags.push({ text: 'NITRO!', x: pPos.x, y: pPos.y - 42, life: 0.8, color: '#38BDF8' });
            }
          }
        }
        s.pickups = s.pickups.filter((pk) => pk.z > -0.05 && !pk.collected);

        // Move & check traffic cars
        for (const car of s.cars) {
          car.z -= (s.speed - car.speed * 0.38) * dt;
          if (car.hit) continue;
          const dx = Math.abs(car.lane - s.playerX);
          if (car.z < 0.15 && car.z > 0.02) {
            if (dx < 0.36 && s.invuln <= 0) {
              car.hit = true;
              s.lives -= 1;
              s.invuln = 1.6;
              s.shake = 1;
              s.speed = Math.max(0.32, s.speed * 0.55);
              setLives(s.lives);
              if (s.lives <= 0) {
                s.phase = 'gameover';
                playArcadeSfx('over', mutedRef.current);
                const total = Math.floor(s.distance) + s.bonus;
                const best = saveBestScore(BEST_KEY, total);
                setScore(total);
                setBestScore(best);
                setSpeedKmh(0);
                setPhase('gameover');
                if (!s.reportedOver) {
                  s.reportedOver = true;
                  finishCbRef.current?.(total);
                }
                break;
              } else {
                playArcadeSfx('hit', mutedRef.current);
                s.tags.push({ text: 'CRASH!', x: pPos.x, y: pPos.y - 50, life: 0.9, color: '#FCA5A5' });
              }
            } else if (!car.nearMissed && dx >= 0.36 && dx < 0.72) {
              car.nearMissed = true;
              s.bonus += 50;
              s.nitro = Math.min(100, s.nitro + 12);
              playArcadeSfx('coin', mutedRef.current);
              s.tags.push({ text: 'NEAR MISS +50', x: pPos.x, y: pPos.y - 56, life: 0.85, color: '#34D399' });
            }
          }
        }
        s.cars = s.cars.filter((c) => c.z > -0.08 && !c.hit);

        hudTimer += dt;
        if (hudTimer >= 0.08 && s.phase === 'playing') {
          hudTimer = 0;
          setScore(Math.floor(s.distance) + s.bonus);
          setSpeedKmh(Math.round(s.speed * 260));
          setNitroPct(Math.round(s.nitro));
        }
      }

      for (const tg of s.tags) {
        tg.y -= 48 * dt;
        tg.life -= dt;
      }
      s.tags = s.tags.filter((t) => t.life > 0);

      // Draw
      ctx.save();
      if (s.shake > 0) {
        ctx.translate((Math.random() - 0.5) * s.shake * 8, (Math.random() - 0.5) * s.shake * 8);
      }

      // Dramatic twilight racing sky
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      sky.addColorStop(0, '#0F172A');
      sky.addColorStop(0.55, '#065F46');
      sky.addColorStop(1, '#F59E0B');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.36);

      // Setting sun
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(w * 0.5 + s.curve * 40, h * 0.28, Math.min(w, h) * 0.085, 0, Math.PI * 2);
      ctx.fill();

      // Ground
      ctx.fillStyle = '#14532D';
      ctx.fillRect(0, h * 0.32, w, h * 0.68);

      // Segmented curved highway with rumble curbs
      const segments = 24;
      const stripeOffset = (s.distance * 0.07) % 2;
      for (let i = segments - 1; i >= 0; i -= 1) {
        const z1 = i / segments;
        const z2 = (i + 1) / segments;
        const p1 = project(0, z1, s.curve, w, h);
        const p2 = project(0, z2, s.curve, w, h);
        const alt = Math.floor(i + stripeOffset) % 2 === 0;

        // Grass band
        ctx.fillStyle = alt ? '#15803D' : '#166534';
        ctx.fillRect(0, p2.y, w, Math.max(2, p1.y - p2.y + 1));

        // Rumble curbs
        ctx.fillStyle = alt ? '#DC2626' : '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(p2.x - p2.roadHalf * 1.12, p2.y);
        ctx.lineTo(p2.x + p2.roadHalf * 1.12, p2.y);
        ctx.lineTo(p1.x + p1.roadHalf * 1.12, p1.y + 1);
        ctx.lineTo(p1.x - p1.roadHalf * 1.12, p1.y + 1);
        ctx.closePath();
        ctx.fill();

        // Asphalt
        ctx.fillStyle = alt ? '#334155' : '#1E293B';
        ctx.beginPath();
        ctx.moveTo(p2.x - p2.roadHalf, p2.y);
        ctx.lineTo(p2.x + p2.roadHalf, p2.y);
        ctx.lineTo(p1.x + p1.roadHalf, p1.y + 1);
        ctx.lineTo(p1.x - p1.roadHalf, p1.y + 1);
        ctx.closePath();
        ctx.fill();

        // Lane dashes
        if (alt) {
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.7)';
          ctx.lineWidth = Math.max(1.5, 3 * p1.scale);
          for (const d of [-0.7, 0, 0.7]) {
            const l1 = project(d, z1, s.curve, w, h);
            const l2 = project(d, z2, s.curve, w, h);
            ctx.beginPath();
            ctx.moveTo(l2.x, l2.y);
            ctx.lineTo(l1.x, l1.y);
            ctx.stroke();
          }
        }
      }

      // Draw pickups & traffic cars sorted back-to-front
      const drawables = [
        ...s.pickups.map((pk) => ({ z: pk.z, type: 'pickup' as const, pk })),
        ...s.cars.map((car) => ({ z: car.z, type: 'car' as const, car })),
      ].sort((a, b) => b.z - a.z);

      for (const item of drawables) {
        if (item.type === 'pickup') {
          const pk = item.pk;
          const p = project(pk.lane, pk.z, s.curve, w, h);
          const sc = p.scale;
          ctx.fillStyle = pk.kind === 'coin' ? '#FBBF24' : '#38BDF8';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 16 * sc, 11 * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2 * sc;
          ctx.stroke();
        } else {
          const car = item.car;
          const p = project(car.lane, car.z, s.curve, w, h);
          const sc = p.scale;
          const cw = 52 * sc;
          const ch = 34 * sc;
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.fillRect(p.x - cw * 0.52, p.y - 4 * sc, cw * 1.04, 7 * sc);
          ctx.fillStyle = car.color;
          ctx.beginPath();
          ctx.roundRect(p.x - cw / 2, p.y - ch, cw, ch, 6 * sc);
          ctx.fill();
          // Cabin
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.roundRect(p.x - cw * 0.36, p.y - ch * 1.4, cw * 0.72, ch * 0.62, 5 * sc);
          ctx.fill();
          // Tail lights
          ctx.fillStyle = '#FCA5A5';
          ctx.fillRect(p.x - cw * 0.42, p.y - ch * 0.42, cw * 0.22, ch * 0.2);
          ctx.fillRect(p.x + cw * 0.2, p.y - ch * 0.42, cw * 0.22, ch * 0.2);
        }
      }

      // Draw Player Sports Car
      const pl = project(s.playerX, 0.08, s.curve, w, h);
      const blink = s.invuln > 0 && Math.floor(ts / 90) % 2 === 0;
      if (!blink) {
        const tilt = s.steerVel * 0.04;
        ctx.save();
        ctx.translate(pl.x, pl.y);
        ctx.rotate(tilt);

        // Nitro exhaust glow
        if (s.boosting) {
          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(-18, -2);
          ctx.lineTo(-12, 22 + Math.random() * 14);
          ctx.lineTo(-6, -2);
          ctx.moveTo(6, -2);
          ctx.lineTo(12, 22 + Math.random() * 14);
          ctx.lineTo(18, -2);
          ctx.fill();
        }

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(-34, -4, 68, 10);

        // Tires
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-34, -22, 9, 20);
        ctx.fillRect(25, -22, 9, 20);

        // Gold & Emerald supercar body
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.roundRect(-30, -34, 60, 28, 9);
        ctx.fill();
        ctx.fillStyle = '#065F46';
        ctx.fillRect(-7, -34, 14, 28);

        // Rear windshield
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(-22, -48, 44, 18, 6);
        ctx.fill();

        // Spoiler
        ctx.fillStyle = '#B45309';
        ctx.fillRect(-32, -40, 64, 5);

        // Glowing tail lights
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-26, -24, 12, 6);
        ctx.fillRect(14, -24, 12, 6);
        ctx.restore();
      }

      // Speed lines during Nitro boost
      if (s.boosting) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i += 1) {
          const lx = (i % 2 === 0 ? 0.08 + Math.random() * 0.14 : 0.78 + Math.random() * 0.14) * w;
          const ly = Math.random() * h;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + (lx < w / 2 ? -25 : 25), ly + 36);
          ctx.stroke();
        }
      }

      // Floating tags
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      for (const tg of s.tags) {
        ctx.globalAlpha = Math.max(0, tg.life * 1.3);
        ctx.fillStyle = tg.color;
        ctx.fillText(tg.text, tg.x, tg.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
        <div className="flex flex-wrap items-center gap-3 text-[#065F46] dark:text-[#F59E0B] font-mono tabular-nums">
          <span>{speedKmh} km/h</span>
          <span>Score: {score}</span>
          <span>Best: {bestScore}</span>
          <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
            <Heart className="w-3.5 h-3.5 fill-current" /> {lives}
          </span>
          <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300">
            <Flame className="w-3.5 h-3.5" /> {nitroPct}%
          </span>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="text-slate-600 dark:text-emerald-200 hover:underline cursor-pointer min-h-[36px]"
        >
          Exit Game
        </button>
      </div>

      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[420px] rounded-2xl overflow-hidden border border-stone-300 dark:border-[#F59E0B]/35 bg-[#0F172A] select-none touch-none">
        <canvas ref={canvasRef} className="w-full h-full block" />
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center text-white gap-3">
            {phase === 'gameover' ? (
              <>
                <Trophy className="w-9 h-9 text-amber-300" />
                <h3 className="font-display text-2xl font-semibold">
                  Race Over · {score} pts
                </h3>
                <p className="text-xs text-emerald-100/90 tabular-nums">
                  Best Score: {bestScore}
                </p>
              </>
            ) : (
              <>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold">
                  Oasis Turbo Racer
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100/90 max-w-sm">
                  Steer around highway traffic, earn +50 Near-Miss bonuses, and hold Nitro Boost to fly down the desert highway!
                </p>
              </>
            )}
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-950 text-sm font-bold min-h-[46px] cursor-pointer shadow-md"
            >
              {phase === 'gameover' ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {phase === 'gameover' ? 'Race Again' : 'Start Race'}
            </button>
          </div>
        )}
      </div>

      {/* Holdable Touch Controls */}
      <div className="grid grid-cols-3 gap-2.5 max-w-sm mx-auto">
        <button
          type="button"
          onPointerDown={() => (keysRef.current.left = true)}
          onPointerUp={() => (keysRef.current.left = false)}
          onPointerLeave={() => (keysRef.current.left = false)}
          onPointerCancel={() => (keysRef.current.left = false)}
          aria-label="Steer left"
          className="h-12 rounded-xl bg-stone-200/90 dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 flex items-center justify-center text-slate-800 dark:text-amber-300 active:scale-95 cursor-pointer select-none touch-none"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onPointerDown={() => {
            if (stateRef.current.nitro > 10) playArcadeSfx('boost', mutedRef.current);
            keysRef.current.boost = true;
          }}
          onPointerUp={() => (keysRef.current.boost = false)}
          onPointerLeave={() => (keysRef.current.boost = false)}
          onPointerCancel={() => (keysRef.current.boost = false)}
          aria-label="Nitro boost"
          className="h-12 rounded-xl bg-sky-600 dark:bg-[#F59E0B] text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer select-none touch-none"
        >
          <Flame className="w-4 h-4" />
          Nitro
        </button>
        <button
          type="button"
          onPointerDown={() => (keysRef.current.right = true)}
          onPointerUp={() => (keysRef.current.right = false)}
          onPointerLeave={() => (keysRef.current.right = false)}
          onPointerCancel={() => (keysRef.current.right = false)}
          aria-label="Steer right"
          className="h-12 rounded-xl bg-stone-200/90 dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 flex items-center justify-center text-slate-800 dark:text-amber-300 active:scale-95 cursor-pointer select-none touch-none"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
