import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BrickWall,
  Crosshair,
  Heart,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import { playArcadeSfx, readBestScore, saveBestScore } from './arcadeAudio';

interface StormArenaGameProps {
  muted: boolean;
  onExit: () => void;
  onRoundFinish?: (score: number, victory: boolean) => void;
}

type Phase = 'ready' | 'playing' | 'victory' | 'gameover';

interface Bot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  color: string;
  fireCd: number;
  alive: boolean;
}

interface Bolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  life: number;
}

interface Wall {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
}

interface Orb {
  x: number;
  y: number;
  kind: 'shield' | 'wood';
  collected?: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const WORLD_SIZE = 960;
const BEST_KEY = 'qalbi_best_storm_arena_v1';
const BOT_COLORS = ['#F43F5E', '#8B5CF6', '#EC4899', '#F97316', '#3B82F6'];

export const StormArenaGame: React.FC<StormArenaGameProps> = ({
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
  const [hp, setHp] = useState(100);
  const [shield, setShield] = useState(50);
  const [aliveCount, setAliveCount] = useState(12);
  const [tags, setTags] = useState(0);
  const [wood, setWood] = useState(5);
  const [bestTags, setBestTags] = useState(() => readBestScore(BEST_KEY));

  const keysRef = useRef({ w: false, a: false, s: false, d: false });
  const aimRef = useRef({ x: 0, y: 0, active: false });

  const stateRef = useRef({
    phase: 'ready' as Phase,
    px: WORLD_SIZE / 2,
    py: WORLD_SIZE / 2,
    hp: 100,
    shield: 50,
    wood: 5,
    tags: 0,
    fireCd: 0,
    aimAngle: 0,
    stormRadius: 560,
    stormTimer: 0,
    bots: [] as Bot[],
    bolts: [] as Bolt[],
    walls: [] as Wall[],
    orbs: [] as Orb[],
    sparks: [] as Spark[],
    shake: 0,
    reported: false,
  });

  const buildCover = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.wood <= 0) return;
    s.wood -= 1;
    const dist = 44;
    const wx = s.px + Math.cos(s.aimAngle) * dist;
    const wy = s.py + Math.sin(s.aimAngle) * dist;
    const horizontal = Math.abs(Math.cos(s.aimAngle)) < Math.abs(Math.sin(s.aimAngle));
    s.walls.push({
      x: wx - (horizontal ? 32 : 8),
      y: wy - (horizontal ? 8 : 32),
      w: horizontal ? 64 : 16,
      h: horizontal ? 16 : 64,
      hp: 3,
    });
    setWood(s.wood);
    playArcadeSfx('build', mutedRef.current);
  }, []);

  const fireTagShot = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.fireCd > 0) return;
    // Auto-aim nearest alive bot if pointer not actively moved
    let angle = s.aimAngle;
    let nearestDist = 9999;
    let nearestBot: Bot | null = null;
    for (const b of s.bots) {
      if (!b.alive) continue;
      const d = Math.hypot(b.x - s.px, b.y - s.py);
      if (d < nearestDist) {
        nearestDist = d;
        nearestBot = b;
      }
    }
    if (!aimRef.current.active && nearestBot) {
      angle = Math.atan2(nearestBot.y - s.py, nearestBot.x - s.px);
      s.aimAngle = angle;
    }

    s.fireCd = 0.24;
    s.bolts.push({
      x: s.px + Math.cos(angle) * 20,
      y: s.py + Math.sin(angle) * 20,
      vx: Math.cos(angle) * 520,
      vy: Math.sin(angle) * 520,
      fromPlayer: true,
      life: 1.0,
    });
    playArcadeSfx('tag', mutedRef.current);
  }, []);

  const startGame = useCallback(() => {
    const s = stateRef.current;
    s.phase = 'playing';
    s.px = WORLD_SIZE / 2;
    s.py = WORLD_SIZE / 2;
    s.hp = 100;
    s.shield = 50;
    s.wood = 6;
    s.tags = 0;
    s.fireCd = 0;
    s.stormRadius = 560;
    s.stormTimer = 0;
    s.bolts = [];
    s.sparks = [];
    s.shake = 0;
    s.reported = false;

    // Static island cover blocks
    s.walls = [
      { x: 300, y: 260, w: 80, h: 18, hp: 99 },
      { x: 580, y: 260, w: 80, h: 18, hp: 99 },
      { x: 300, y: 660, w: 80, h: 18, hp: 99 },
      { x: 580, y: 660, w: 80, h: 18, hp: 99 },
      { x: 240, y: 440, w: 18, h: 80, hp: 99 },
      { x: 700, y: 440, w: 18, h: 80, hp: 99 },
    ];

    // 11 friendly tag-scout bots around the island
    s.bots = [];
    for (let i = 0; i < 11; i += 1) {
      const ang = (i / 11) * Math.PI * 2;
      const rad = 220 + (i % 3) * 75;
      s.bots.push({
        id: i + 1,
        x: WORLD_SIZE / 2 + Math.cos(ang) * rad,
        y: WORLD_SIZE / 2 + Math.sin(ang) * rad,
        vx: 0,
        vy: 0,
        hp: 2,
        color: BOT_COLORS[i % BOT_COLORS.length],
        fireCd: 1.4 + Math.random() * 1.4,
        alive: true,
      });
    }

    s.orbs = [
      { x: 360, y: 360, kind: 'shield' },
      { x: 600, y: 360, kind: 'wood' },
      { x: 360, y: 600, kind: 'wood' },
      { x: 600, y: 600, kind: 'shield' },
    ];

    setHp(100);
    setShield(50);
    setWood(6);
    setTags(0);
    setAliveCount(12);
    setPhase('playing');
    playArcadeSfx('build', mutedRef.current);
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
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        keysRef.current.w = true;
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        keysRef.current.s = true;
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        e.preventDefault();
        keysRef.current.a = true;
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        e.preventDefault();
        keysRef.current.d = true;
      } else if (e.key === 'b' || e.key === 'B' || e.key === 'Shift') {
        e.preventDefault();
        buildCover();
      } else if (e.key === ' ') {
        e.preventDefault();
        fireTagShot();
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') keysRef.current.w = false;
      else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') keysRef.current.s = false;
      else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') keysRef.current.a = false;
      else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') keysRef.current.d = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [buildCover, fireTagShot, startGame]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    const popConfetti = (x: number, y: number, color: string, count: number) => {
      const s = stateRef.current;
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 140;
        s.sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.5, color });
      }
    };

    const hitsWall = (x: number, y: number, wall: Wall, pad = 0) =>
      x > wall.x - pad && x < wall.x + wall.w + pad && y > wall.y - pad && y < wall.y + wall.h + pad;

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
        if (s.fireCd > 0) s.fireCd = Math.max(0, s.fireCd - dt);
        if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 3);

        // Shrink the Storm circle smoothly
        s.stormRadius = Math.max(110, s.stormRadius - dt * 9);

        // Player movement
        const mx = (keysRef.current.d ? 1 : 0) - (keysRef.current.a ? 1 : 0);
        const my = (keysRef.current.s ? 1 : 0) - (keysRef.current.w ? 1 : 0);
        const len = Math.hypot(mx, my) || 1;
        const speed = 215;
        let nx = Math.max(40, Math.min(WORLD_SIZE - 40, s.px + (mx / len) * speed * dt));
        let ny = Math.max(40, Math.min(WORLD_SIZE - 40, s.py + (my / len) * speed * dt));
        if (mx !== 0 || my !== 0) {
          if (!s.walls.some((wl) => hitsWall(nx, s.py, wl, 14))) s.px = nx;
          if (!s.walls.some((wl) => hitsWall(s.px, ny, wl, 14))) s.py = ny;
        }

        // Storm damage if player steps outside circle
        const distCenter = Math.hypot(s.px - WORLD_SIZE / 2, s.py - WORLD_SIZE / 2);
        if (distCenter > s.stormRadius) {
          s.stormTimer += dt;
          if (s.stormTimer >= 0.45) {
            s.stormTimer = 0;
            s.hp = Math.max(0, s.hp - 5);
            setHp(s.hp);
          }
        }

        // Collect orbs
        for (const orb of s.orbs) {
          if (!orb.collected && Math.hypot(orb.x - s.px, orb.y - s.py) < 28) {
            orb.collected = true;
            if (orb.kind === 'shield') {
              s.shield = Math.min(100, s.shield + 40);
              setShield(s.shield);
              popConfetti(orb.x, orb.y, '#38BDF8', 10);
            } else {
              s.wood += 4;
              setWood(s.wood);
              popConfetti(orb.x, orb.y, '#FBBF24', 10);
            }
            playArcadeSfx('coin', mutedRef.current);
          }
        }

        // Update Bots
        let living = 0;
        for (const b of s.bots) {
          if (!b.alive) continue;
          living += 1;
          const dx = s.px - b.x;
          const dy = s.py - b.y;
          const dToPlayer = Math.hypot(dx, dy) || 1;
          const dToMid = Math.hypot(b.x - WORLD_SIZE / 2, b.y - WORLD_SIZE / 2);

          if (dToMid > s.stormRadius - 35) {
            // Pull back toward safe circle
            const ang = Math.atan2(WORLD_SIZE / 2 - b.y, WORLD_SIZE / 2 - b.x);
            b.x += Math.cos(ang) * 95 * dt;
            b.y += Math.sin(ang) * 95 * dt;
          } else if (dToPlayer > 170) {
            b.x += (dx / dToPlayer) * 68 * dt;
            b.y += (dy / dToPlayer) * 68 * dt;
          } else {
            // Strafe gently
            b.x += (-dy / dToPlayer) * 45 * dt;
            b.y += (dx / dToPlayer) * 45 * dt;
          }

          b.fireCd -= dt;
          if (b.fireCd <= 0 && dToPlayer < 360) {
            b.fireCd = 1.9 + Math.random() * 1.4;
            const ang = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.28;
            s.bolts.push({
              x: b.x + Math.cos(ang) * 16,
              y: b.y + Math.sin(ang) * 16,
              vx: Math.cos(ang) * 280,
              vy: Math.sin(ang) * 280,
              fromPlayer: false,
              life: 1.4,
            });
          }
        }

        // Update Energy Tag Bolts
        for (const bt of s.bolts) {
          bt.x += bt.vx * dt;
          bt.y += bt.vy * dt;
          bt.life -= dt;

          // Wall hit
          for (const wl of s.walls) {
            if (hitsWall(bt.x, bt.y, wl)) {
              bt.life = 0;
              if (wl.hp < 50) {
                wl.hp -= 1;
                popConfetti(bt.x, bt.y, '#D97706', 6);
              } else {
                popConfetti(bt.x, bt.y, '#E2E8F0', 4);
              }
              break;
            }
          }
          if (bt.life <= 0) continue;

          if (bt.fromPlayer) {
            for (const b of s.bots) {
              if (!b.alive) continue;
              if (Math.hypot(bt.x - b.x, bt.y - b.y) < 20) {
                bt.life = 0;
                b.hp -= 1;
                if (b.hp <= 0) {
                  b.alive = false;
                  s.tags += 1;
                  setTags(s.tags);
                  popConfetti(b.x, b.y, b.color, 16);
                  playArcadeSfx('coin', mutedRef.current);
                  // Drop shield/wood orb
                  s.orbs.push({
                    x: b.x,
                    y: b.y,
                    kind: Math.random() < 0.5 ? 'shield' : 'wood',
                  });
                } else {
                  popConfetti(b.x, b.y, '#FEF08A', 8);
                }
                break;
              }
            }
          } else if (Math.hypot(bt.x - s.px, bt.y - s.py) < 18) {
            bt.life = 0;
            s.shake = 0.5;
            if (s.shield > 0) {
              s.shield = Math.max(0, s.shield - 14);
              setShield(s.shield);
            } else {
              s.hp = Math.max(0, s.hp - 14);
              setHp(s.hp);
            }
            playArcadeSfx('hit', mutedRef.current);
          }
        }
        s.bolts = s.bolts.filter((bt) => bt.life > 0);
        s.walls = s.walls.filter((wl) => wl.hp > 0);

        const remainingAlive = s.bots.filter((b) => b.alive).length + 1;
        if (living === 0) {
          s.phase = 'victory';
          playArcadeSfx('win', mutedRef.current);
          const best = saveBestScore(BEST_KEY, s.tags);
          setBestTags(best);
          setAliveCount(1);
          setPhase('victory');
          if (!s.reported) {
            s.reported = true;
            finishCbRef.current?.(s.tags * 100 + 250, true);
          }
        } else if (s.hp <= 0) {
          s.phase = 'gameover';
          playArcadeSfx('over', mutedRef.current);
          const best = saveBestScore(BEST_KEY, s.tags);
          setBestTags(best);
          setPhase('gameover');
          if (!s.reported) {
            s.reported = true;
            finishCbRef.current?.(s.tags * 100, false);
          }
        }

        hudTimer += dt;
        if (hudTimer >= 0.12 && s.phase === 'playing') {
          hudTimer = 0;
          setAliveCount(remainingAlive);
          setHp(s.hp);
          setShield(s.shield);
        }
      }

      for (const sp of s.sparks) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt;
      }
      s.sparks = s.sparks.filter((sp) => sp.life > 0);

      // Camera centers on player
      const camX = s.px - w / 2;
      const camY = s.py - h / 2;

      ctx.save();
      if (s.shake > 0) {
        ctx.translate((Math.random() - 0.5) * s.shake * 6, (Math.random() - 0.5) * s.shake * 6);
      }

      // Ocean background
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(0, 0, w, h);

      ctx.translate(-camX, -camY);

      // Stylized bright island grass
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.roundRect(0, 0, WORLD_SIZE, WORLD_SIZE, 64);
      ctx.fill();

      // Subtle grass grid lines
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      for (let g = 80; g < WORLD_SIZE; g += 80) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, WORLD_SIZE);
        ctx.moveTo(0, g);
        ctx.lineTo(WORLD_SIZE, g);
        ctx.stroke();
      }

      // Safe Storm circle border + outside purple veil
      ctx.save();
      ctx.beginPath();
      ctx.rect(-800, -800, WORLD_SIZE + 1600, WORLD_SIZE + 1600);
      ctx.arc(WORLD_SIZE / 2, WORLD_SIZE / 2, s.stormRadius, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(126, 34, 206, 0.36)';
      ctx.fill();
      ctx.restore();

      ctx.strokeStyle = '#E879F9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(WORLD_SIZE / 2, WORLD_SIZE / 2, s.stormRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Orbs
      for (const orb of s.orbs) {
        if (orb.collected) continue;
        ctx.fillStyle = orb.kind === 'shield' ? '#38BDF8' : '#F59E0B';
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Wooden walls & island cover
      for (const wl of s.walls) {
        ctx.fillStyle = wl.hp > 50 ? '#475569' : '#B45309';
        ctx.fillRect(wl.x, wl.y, wl.w, wl.h);
        ctx.strokeStyle = wl.hp > 50 ? '#94A3B8' : '#FCD34D';
        ctx.lineWidth = 2;
        ctx.strokeRect(wl.x, wl.y, wl.w, wl.h);
      }

      // Bots
      for (const b of s.bots) {
        if (!b.alive) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(b.x, b.y + 4, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Player
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.arc(s.px, s.py + 4, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10B981';
      ctx.beginPath();
      ctx.arc(s.px, s.py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Aim pointer
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(s.px, s.py);
      ctx.lineTo(s.px + Math.cos(s.aimAngle) * 26, s.py + Math.sin(s.aimAngle) * 26);
      ctx.stroke();

      // Bolts
      for (const bt of s.bolts) {
        ctx.fillStyle = bt.fromPlayer ? '#FEF08A' : '#F472B6';
        ctx.beginPath();
        ctx.arc(bt.x, bt.y, bt.fromPlayer ? 5.5 : 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Confetti Sparks
      for (const sp of s.sparks) {
        ctx.globalAlpha = Math.max(0, sp.life * 2);
        ctx.fillStyle = sp.color;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // Mini-map top-right
      const mmSize = 74;
      const mmX = w - mmSize - 10;
      const mmY = 10;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(mmX, mmY, mmSize, mmSize);
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mmX, mmY, mmSize, mmSize);
      const scale = mmSize / WORLD_SIZE;
      ctx.strokeStyle = '#E879F9';
      ctx.beginPath();
      ctx.arc(mmX + (WORLD_SIZE / 2) * scale, mmY + (WORLD_SIZE / 2) * scale, s.stormRadius * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#34D399';
      ctx.beginPath();
      ctx.arc(mmX + s.px * scale, mmY + s.py * scale, 2.8, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    stateRef.current.aimAngle = Math.atan2(dy, dx);
    aimRef.current.active = true;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
        <div className="flex flex-wrap items-center gap-3 text-[#065F46] dark:text-[#F59E0B] font-mono tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Users className="w-3.5 h-3.5" /> Alive: {aliveCount}
          </span>
          <span>Tags: {tags}</span>
          <span>Best: {bestTags}</span>
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
            <Heart className="w-3.5 h-3.5 fill-current" /> {hp}
          </span>
          <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300">
            <Shield className="w-3.5 h-3.5" /> {shield}
          </span>
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
            <BrickWall className="w-3.5 h-3.5" /> {wood}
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

      <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[420px] rounded-2xl overflow-hidden border border-stone-300 dark:border-[#F59E0B]/35 bg-[#0369A1] select-none touch-none">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={(e) => {
            handlePointerMove(e);
            fireTagShot();
          }}
          className="w-full h-full block cursor-crosshair"
        />
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-[2px] flex flex-col items-center justify-center p-5 text-center text-white gap-3">
            {phase === 'victory' ? (
              <>
                <Trophy className="w-10 h-10 text-amber-300" />
                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-amber-300">
                  Victory Royale!
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100/90 tabular-nums">
                  You tagged {tags} bots and outlasted the storm · Best: {bestTags}
                </p>
              </>
            ) : phase === 'gameover' ? (
              <>
                <Trophy className="w-9 h-9 text-sky-300" />
                <h3 className="font-display text-2xl font-semibold">
                  Storm Match Ended · #{aliveCount}
                </h3>
                <p className="text-xs text-sky-100/90 tabular-nums">
                  Tags: {tags} · Best: {bestTags}
                </p>
              </>
            ) : (
              <>
                <h3 className="font-display text-2xl sm:text-3xl font-semibold">
                  Storm Island Arena
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100/90 max-w-sm">
                  Move with WASD/Arrows, stay inside the shrinking Storm circle, press Space/Tap to Light-Tag bots (no violence!), and press B/Build to place instant cover walls!
                </p>
              </>
            )}
            <button
              type="button"
              onClick={startGame}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F59E0B] hover:bg-amber-400 text-slate-950 text-sm font-bold min-h-[46px] cursor-pointer shadow-md"
            >
              {phase === 'ready' ? <Play className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
              {phase === 'ready' ? 'Drop In' : 'Play Again'}
            </button>
          </div>
        )}
      </div>

      {/* Mobile Touch Pad + Tag + Build Controls */}
      <div className="flex items-center justify-between gap-3 max-w-md mx-auto">
        <div className="grid grid-cols-3 gap-1.5">
          <div />
          <button
            type="button"
            onPointerDown={() => (keysRef.current.w = true)}
            onPointerUp={() => (keysRef.current.w = false)}
            onPointerLeave={() => (keysRef.current.w = false)}
            aria-label="Move up"
            className="w-11 h-11 rounded-lg bg-stone-200 dark:bg-[#042F2E] font-bold text-slate-800 dark:text-amber-200 active:scale-95 cursor-pointer touch-none"
          >
            ↑
          </button>
          <div />
          <button
            type="button"
            onPointerDown={() => (keysRef.current.a = true)}
            onPointerUp={() => (keysRef.current.a = false)}
            onPointerLeave={() => (keysRef.current.a = false)}
            aria-label="Move left"
            className="w-11 h-11 rounded-lg bg-stone-200 dark:bg-[#042F2E] font-bold text-slate-800 dark:text-amber-200 active:scale-95 cursor-pointer touch-none"
          >
            ←
          </button>
          <button
            type="button"
            onPointerDown={() => (keysRef.current.s = true)}
            onPointerUp={() => (keysRef.current.s = false)}
            onPointerLeave={() => (keysRef.current.s = false)}
            aria-label="Move down"
            className="w-11 h-11 rounded-lg bg-stone-200 dark:bg-[#042F2E] font-bold text-slate-800 dark:text-amber-200 active:scale-95 cursor-pointer touch-none"
          >
            ↓
          </button>
          <button
            type="button"
            onPointerDown={() => (keysRef.current.d = true)}
            onPointerUp={() => (keysRef.current.d = false)}
            onPointerLeave={() => (keysRef.current.d = false)}
            aria-label="Move right"
            className="w-11 h-11 rounded-lg bg-stone-200 dark:bg-[#042F2E] font-bold text-slate-800 dark:text-amber-200 active:scale-95 cursor-pointer touch-none"
          >
            →
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={buildCover}
            className="h-14 px-4 rounded-xl bg-amber-100 dark:bg-[#042F2E] border border-amber-300 dark:border-[#F59E0B]/40 text-amber-950 dark:text-amber-300 text-xs font-bold flex flex-col items-center justify-center gap-0.5 active:scale-95 cursor-pointer touch-none"
          >
            <BrickWall className="w-4 h-4" />
            Build ({wood})
          </button>
          <button
            type="button"
            onClick={fireTagShot}
            className="h-14 px-5 rounded-xl bg-[#065F46] dark:bg-[#F59E0B] text-white dark:text-slate-950 text-xs font-bold flex flex-col items-center justify-center gap-0.5 active:scale-95 cursor-pointer touch-none"
          >
            <Crosshair className="w-5 h-5" />
            Tag!
          </button>
        </div>
      </div>
    </div>
  );
};
