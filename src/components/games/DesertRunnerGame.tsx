import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Play,
  RotateCcw,
  Shield,
  Trophy,
} from 'lucide-react';
import { playArcadeSfx, readBestScore, saveBestScore } from './arcadeAudio';

interface DesertRunnerGameProps {
  muted: boolean;
  onExit: () => void;
  onRoundFinish?: (score: number) => void;
}

type Phase = 'ready' | 'playing' | 'gameover';
type ObstacleKind = 'hurdle' | 'arch' | 'pillar' | 'coin' | 'shield';

interface TrackObject {
  id: number;
  lane: number; // -1, 0, 1
  z: number; // 0 (player) to 1 (horizon)
  kind: ObstacleKind;
  collected?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

const BEST_KEY = 'qalbi_best_desert_runner_v1';

export const DesertRunnerGame: React.FC<DesertRunnerGameProps> = ({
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
  const [hasShield, setHasShield] = useState(false);
  const [bestScore, setBestScore] = useState(() => readBestScore(BEST_KEY));

  const stateRef = useRef({
    phase: 'ready' as Phase,
    lane: 0,
    laneX: 0,
    jumpY: 0,
    jumpVy: 0,
    slideTimer: 0,
    speed: 0.42,
    distance: 0,
    coins: 0,
    shield: false,
    shake: 0,
    spawnTimer: 0,
    nextId: 1,
    objects: [] as TrackObject[],
    particles: [] as Particle[],
    runBob: 0,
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
      s.jumpVy = 540;
      s.slideTimer = 0;
      playArcadeSfx('jump', mutedRef.current);
    }
  }, []);

  const doSlide = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    s.slideTimer = 0.65;
    if (s.jumpY > 4) {
      s.jumpVy = Math.min(s.jumpVy, -420);
    }
    playArcadeSfx('slide', mutedRef.current);
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.lane = 0;
    s.laneX = 0;
    s.jumpY = 0;
    s.jumpVy = 0;
    s.slideTimer = 0;
    s.speed = 0.44;
    s.distance = 0;
    s.coins = 0;
    s.shield = false;
    s.shake = 0;
    s.spawnTimer = 0.5;
    s.objects = [];
    s.particles = [];
    s.reportedOver = false;
    setScore(0);
    setCoins(0);
    setHasShield(false);
    setPhase('playing');
    playArcadeSfx('jump', mutedRef.current);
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
        doSlide();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doJump, doSlide, shiftLane, startGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const spawnParticles = (x: number, y: number, color: string, count: number) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 160;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 40,
          life: 0.45 + Math.random() * 0.2,
          color,
          size: 3 + Math.random() * 4,
        });
      }
    };

    const spawnRow = () => {
      const s = stateRef.current;
      const lanes = [-1, 0, 1];
      const pattern = Math.random();
      if (pattern < 0.35) {
        // Single hazard + coin trail
        const hazLane = lanes[Math.floor(Math.random() * 3)];
        const kind: ObstacleKind = Math.random() < 0.5 ? 'hurdle' : 'arch';
        s.objects.push({ id: s.nextId++, lane: hazLane, z: 1, kind });
        const coinLane = lanes.find((l) => l !== hazLane) ?? 0;
        s.objects.push({ id: s.nextId++, lane: coinLane, z: 0.96, kind: 'coin' });
        s.objects.push({ id: s.nextId++, lane: coinLane, z: 1.03, kind: 'coin' });
      } else if (pattern < 0.7) {
        // Double pillars with safe gap
        const safeLane = lanes[Math.floor(Math.random() * 3)];
        for (const l of lanes) {
          if (l !== safeLane) {
            s.objects.push({ id: s.nextId++, lane: l, z: 1, kind: 'pillar' });
          } else if (Math.random() < 0.8) {
            s.objects.push({
              id: s.nextId++,
              lane: l,
              z: 1,
              kind: !s.shield && Math.random() < 0.14 ? 'shield' : 'coin',
            });
          }
        }
      } else {
        // Full jump hurdle or arch beam row
        const kind: ObstacleKind = Math.random() < 0.55 ? 'hurdle' : 'arch';
        for (const l of lanes) {
          s.objects.push({ id: s.nextId++, lane: l, z: 1, kind });
        }
        const bonusLane = lanes[Math.floor(Math.random() * 3)];
        s.objects.push({ id: s.nextId++, lane: bonusLane, z: 0.92, kind: 'coin' });
      }
    };

    const project = (lanePos: number, z: number, w: number, h: number) => {
      const horizonY = h * 0.34;
      const groundY = h * 0.92;
      const depth = Math.max(0.02, 1 - z); // 0 at horizon, 1 at player
      const persp = depth * depth * 0.72 + depth * 0.28;
      const y = horizonY + (groundY - horizonY) * persp;
      const roadHalf = w * 0.065 + w * 0.37 * persp;
      const x = w * 0.5 + lanePos * (roadHalf * 0.66);
      const scale = 0.22 + persp * 0.95;
      return { x, y, roadHalf, scale, persp };
    };

    const frame = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(320, Math.round(rect.width * dpr));
      const targetH = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width;
      const h = rect.height;

      const s = stateRef.current;

      // Update simulation
      if (s.phase === 'playing') {
        s.speed = Math.min(1.02, s.speed + dt * 0.012);
        s.distance += s.speed * dt * 52;
        s.runBob += dt * (11 + s.speed * 10);
        s.laneX += (s.lane - s.laneX) * Math.min(1, dt * 15);

        if (s.jumpY > 0 || s.jumpVy > 0) {
          s.jumpY += s.jumpVy * dt;
          s.jumpVy -= 1550 * dt;
          if (s.jumpY < 0) {
            s.jumpY = 0;
            s.jumpVy = 0;
          }
        }
        if (s.slideTimer > 0) {
          s.slideTimer = Math.max(0, s.slideTimer - dt);
        }
        if (s.shake > 0) {
          s.shake = Math.max(0, s.shake - dt * 2.5);
        }

        s.spawnTimer -= dt * (0.85 + s.speed * 0.9);
        if (s.spawnTimer <= 0) {
          spawnRow();
          s.spawnTimer = 0.85 + Math.random() * 0.35;
        }

        const pPos = project(s.laneX, 0.06, w, h);

        for (const obj of s.objects) {
          obj.z -= s.speed * dt;
          if (obj.collected) continue;

          // Collision band around player
          if (obj.z < 0.13 && obj.z > 0.015) {
            const laneDist = Math.abs(obj.lane - s.laneX);
            if (laneDist < 0.48) {
              if (obj.kind === 'coin') {
                obj.collected = true;
                s.coins += 1;
                playArcadeSfx('coin', mutedRef.current);
                spawnParticles(pPos.x, pPos.y - 36, '#FBBF24', 8);
              } else if (obj.kind === 'shield') {
                obj.collected = true;
                s.shield = true;
                setHasShield(true);
                playArcadeSfx('win', mutedRef.current);
                spawnParticles(pPos.x, pPos.y - 36, '#38BDF8', 12);
              } else {
                const cleared =
                  (obj.kind === 'hurdle' && s.jumpY > 28) ||
                  (obj.kind === 'arch' && s.slideTimer > 0);
                if (!cleared) {
                  obj.collected = true;
                  if (s.shield) {
                    s.shield = false;
                    s.shake = 0.6;
                    setHasShield(false);
                    playArcadeSfx('build', mutedRef.current);
                    spawnParticles(pPos.x, pPos.y - 30, '#38BDF8', 14);
                  } else {
                    s.phase = 'gameover';
                    s.shake = 1;
                    playArcadeSfx('over', mutedRef.current);
                    spawnParticles(pPos.x, pPos.y - 32, '#F59E0B', 20);
                    const total = Math.floor(s.distance) + s.coins * 15;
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
          }
        }

        s.objects = s.objects.filter((o) => o.z > -0.05 && !o.collected);

        hudTimer += dt;
        if (hudTimer >= 0.08 && s.phase === 'playing') {
          hudTimer = 0;
          setScore(Math.floor(s.distance) + s.coins * 15);
          setCoins(s.coins);
        }
      } else {
        s.runBob += dt * 4;
      }

      // Particles
      for (const p of s.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
      }
      s.particles = s.particles.filter((p) => p.life > 0);

      // Draw
      ctx.save();
      if (s.shake > 0) {
        const mag = s.shake * 7;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Sunset sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.4);
      sky.addColorStop(0, '#0B3B36');
      sky.addColorStop(0.55, '#D97706');
      sky.addColorStop(1, '#FDE68A');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h * 0.42);

      // Sun disc
      ctx.fillStyle = 'rgba(255, 251, 235, 0.9)';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.3, Math.min(w, h) * 0.09, 0, Math.PI * 2);
      ctx.fill();

      // Distant dunes
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.36);
      ctx.quadraticCurveTo(w * 0.22, h * 0.26, w * 0.46, h * 0.36);
      ctx.quadraticCurveTo(w * 0.72, h * 0.24, w, h * 0.36);
      ctx.lineTo(w, h * 0.45);
      ctx.lineTo(0, h * 0.45);
      ctx.closePath();
      ctx.fill();

      // Warm desert ground
      const ground = ctx.createLinearGradient(0, h * 0.34, 0, h);
      ground.addColorStop(0, '#D6B07A');
      ground.addColorStop(1, '#9A6B37');
      ctx.fillStyle = ground;
      ctx.fillRect(0, h * 0.34, w, h * 0.66);

      // Sandstone temple runway trapezoid
      const topL = project(-1.55, 1, w, h);
      const topR = project(1.55, 1, w, h);
      const botL = project(-1.55, 0, w, h);
      const botR = project(1.55, 0, w, h);

      ctx.fillStyle = '#78522E';
      ctx.beginPath();
      ctx.moveTo(topL.x, topL.y);
      ctx.lineTo(topR.x, topR.y);
      ctx.lineTo(botR.x, botR.y);
      ctx.lineTo(botL.x, botL.y);
      ctx.closePath();
      ctx.fill();

      // Track inner floor
      const tiL = project(-1.42, 1, w, h);
      const tiR = project(1.42, 1, w, h);
      const biL = project(-1.42, 0, w, h);
      const biR = project(1.42, 0, w, h);
      ctx.fillStyle = '#A77C50';
      ctx.beginPath();
      ctx.moveTo(tiL.x, tiL.y);
      ctx.lineTo(tiR.x, tiR.y);
      ctx.lineTo(biR.x, biR.y);
      ctx.lineTo(biL.x, biL.y);
      ctx.closePath();
      ctx.fill();

      // Animated stone slab lines + lane dividers
      const scrollOffset = (s.distance * 0.08) % 1;
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.35)';
      ctx.lineWidth = 2;
      for (const div of [-0.5, 0.5]) {
        const a = project(div, 1, w, h);
        const b = project(div, 0, w, h);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(69, 42, 18, 0.25)';
      for (let i = 0; i < 8; i += 1) {
        const z = ((i / 8) + (1 - scrollOffset)) % 1;
        const l = project(-1.42, z, w, h);
        const r = project(1.42, z, w, h);
        ctx.beginPath();
        ctx.moveTo(l.x, l.y);
        ctx.lineTo(r.x, r.y);
        ctx.stroke();
      }

      // Roadside palm trees
      for (let i = 0; i < 5; i += 1) {
        const z = ((i / 5) + (1 - scrollOffset * 0.7)) % 1;
        for (const side of [-2.15, 2.15]) {
          const p = project(side, z, w, h);
          const th = 72 * p.scale;
          ctx.fillStyle = '#5C3A21';
          ctx.fillRect(p.x - 4 * p.scale, p.y - th, 8 * p.scale, th);
          ctx.fillStyle = '#065F46';
          for (let f = -2; f <= 2; f += 1) {
            ctx.beginPath();
            ctx.ellipse(
              p.x + f * 12 * p.scale,
              p.y - th + Math.abs(f) * 3 * p.scale,
              18 * p.scale,
              6 * p.scale,
              f * 0.35,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
      }

      // Draw objects sorted back-to-front
      const sorted = [...s.objects].sort((a, b) => b.z - a.z);
      for (const obj of sorted) {
        const p = project(obj.lane, obj.z, w, h);
        const sc = p.scale;
        if (obj.kind === 'coin') {
          const bob = Math.sin(ts / 160 + obj.id) * 5 * sc;
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, 12 * sc, 4 * sc, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 22 * sc + bob, 13 * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FEF3C7';
          ctx.beginPath();
          ctx.arc(p.x - 3 * sc, p.y - 25 * sc + bob, 5 * sc, 0, Math.PI * 2);
          ctx.fill();
        } else if (obj.kind === 'shield') {
          const bob = Math.sin(ts / 180 + obj.id) * 6 * sc;
          ctx.fillStyle = '#0EA5E9';
          ctx.beginPath();
          ctx.arc(p.x, p.y - 26 * sc + bob, 16 * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 3 * sc;
          ctx.stroke();
        } else if (obj.kind === 'hurdle') {
          const bw = 54 * sc;
          const bh = 26 * sc;
          ctx.fillStyle = '#92400E';
          ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(p.x - bw / 2, p.y - bh, bw, 7 * sc);
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 2 * sc;
          ctx.strokeRect(p.x - bw / 2, p.y - bh, bw, bh);
        } else if (obj.kind === 'pillar') {
          const pw = 48 * sc;
          const ph = 78 * sc;
          ctx.fillStyle = '#57361C';
          ctx.fillRect(p.x - pw / 2, p.y - ph, pw, ph);
          ctx.fillStyle = '#7C5332';
          ctx.fillRect(p.x - pw / 2 + 4 * sc, p.y - ph + 4 * sc, pw - 8 * sc, ph - 8 * sc);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(p.x - pw / 2 - 4 * sc, p.y - ph, pw + 8 * sc, 10 * sc);
        } else if (obj.kind === 'arch') {
          // Elevated beam you must slide underneath
          const aw = 68 * sc;
          ctx.fillStyle = '#451A03';
          ctx.fillRect(p.x - aw / 2, p.y - 82 * sc, 8 * sc, 82 * sc);
          ctx.fillRect(p.x + aw / 2 - 8 * sc, p.y - 82 * sc, 8 * sc, 82 * sc);
          ctx.fillStyle = '#065F46';
          ctx.fillRect(p.x - aw / 2 - 4 * sc, p.y - 82 * sc, aw + 8 * sc, 36 * sc);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(p.x - aw / 2 - 4 * sc, p.y - 48 * sc, aw + 8 * sc, 6 * sc);
        }
      }

      // Draw Player Runner
      const pl = project(s.laneX, 0.06, w, h);
      const isSliding = s.slideTimer > 0;
      const bodyH = isSliding ? 26 : 54;
      const shadowScale = Math.max(0.45, 1 - s.jumpY / 160);

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(pl.x, pl.y, 22 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      const py = pl.y - s.jumpY;
      const bob = s.jumpY > 4 ? 0 : Math.abs(Math.sin(s.runBob)) * 5;

      // Shield bubble
      if (s.shield) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pl.x, py - bodyH * 0.55 - bob, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Feet / stride
      if (!isSliding) {
        const legSwing = Math.sin(s.runBob) * 9;
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(pl.x - 10, py - 14 + legSwing * 0.4, 7, 14);
        ctx.fillRect(pl.x + 3, py - 14 - legSwing * 0.4, 7, 14);
      }

      // Emerald tunic body
      ctx.fillStyle = '#065F46';
      ctx.beginPath();
      ctx.roundRect(pl.x - 14, py - bodyH - bob, 28, bodyH - (isSliding ? 2 : 12), 8);
      ctx.fill();

      // Gold sash
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(pl.x - 14, py - (isSliding ? 14 : 28) - bob, 28, 6);

      // Head + white ghutra/cap
      ctx.fillStyle = '#E6B98A';
      ctx.beginPath();
      ctx.arc(pl.x, py - bodyH - 8 - bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(pl.x, py - bodyH - 11 - bob, 11, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#1C1917';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pl.x - 9, py - bodyH - 13 - bob);
      ctx.lineTo(pl.x + 9, py - bodyH - 13 - bob);
      ctx.stroke();

      // Particles
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life * 2);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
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
    if (Math.abs(dx) > Math.abs(dy)) {
      shiftLane(dx > 0 ? 1 : -1);
    } else if (dy < 0) {
      doJump();
    } else {
      doSlide();
    }
  };

  return (
    <div className="space-y-3">
      {/* Top HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
        <div className="flex items-center gap-3 text-[#065F46] dark:text-[#F59E0B] font-mono tabular-nums">
          <span>Score: {score}</span>
          <span>Coins: {coins}</span>
          <span>Best: {bestScore}</span>
          {hasShield && (
            <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300">
              <Shield className="w-3.5 h-3.5" /> Shield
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

      {/* Canvas Arena */}
      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[420px] rounded-2xl overflow-hidden border border-stone-300 dark:border-[#F59E0B]/35 bg-[#0B3B36] select-none touch-none">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className="w-full h-full block"
        />

        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-[#042F2E]/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center text-white gap-3">
            {phase === 'gameover' ? (
              <>
                <Trophy className="w-9 h-9 text-amber-300" />
                <h3 className="font-display text-2xl font-semibold">
                  Run Complete · {score} pts
                </h3>
                <p className="text-xs text-emerald-100/90 tabular-nums">
                  Coins: {coins} · Best Score: {bestScore}
                </p>
              </>
            ) : (
              <>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold">
                  Desert Runner
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100/90 max-w-sm">
                  Swipe or use Arrow/WASD keys to dodge sandstone pillars, jump hurdles, slide under emerald arches, and grab shields!
                </p>
              </>
            )}
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-950 text-sm font-bold min-h-[46px] cursor-pointer shadow-md"
            >
              {phase === 'gameover' ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {phase === 'gameover' ? 'Play Again' : 'Start Run'}
            </button>
          </div>
        )}
      </div>

      {/* Tactile Mobile Controls */}
      <div className="grid grid-cols-4 gap-2 max-w-md mx-auto">
        <button
          type="button"
          onClick={() => shiftLane(-1)}
          aria-label="Move left"
          className="h-12 rounded-xl bg-stone-200/90 dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 flex items-center justify-center text-slate-800 dark:text-amber-300 active:scale-95 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={doJump}
          aria-label="Jump"
          className="h-12 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] flex items-center justify-center text-white dark:text-slate-950 active:scale-95 cursor-pointer"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={doSlide}
          aria-label="Slide"
          className="h-12 rounded-xl bg-amber-100 dark:bg-[#042F2E] border border-amber-300 dark:border-[#F59E0B]/40 flex items-center justify-center text-amber-950 dark:text-amber-300 active:scale-95 cursor-pointer"
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => shiftLane(1)}
          aria-label="Move right"
          className="h-12 rounded-xl bg-stone-200/90 dark:bg-[#042F2E] border border-stone-300 dark:border-emerald-700 flex items-center justify-center text-slate-800 dark:text-amber-300 active:scale-95 cursor-pointer"
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
