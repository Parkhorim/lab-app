import type { ReactNode } from 'react';
import { useEffect, useRef } from 'react';
import { Flame, Snowflake, Eye, ArrowUpRight, Network } from 'lucide-react';
import {
  WaterStateSnapshot,
  TEMP_MAX,
  TEMP_MIN,
  formatTemperature,
} from '../model/waterPhysics';

interface ParticleVesselProps {
  water: WaterStateSnapshot;
  isPlaying: boolean;
  direction: 'heat' | 'cool';
  showBonds: boolean;
  showVectors: boolean;
  showMacroEffects: boolean;
  locked?: boolean;
  footerAction?: ReactNode;
  onToggleBonds: () => void;
  onToggleVectors: () => void;
  onToggleMacroEffects: () => void;
}

type MoleculeRole = 'solid' | 'liquid' | 'gas';

interface Particle {
  id: number;
  row: number;
  col: number;
  meltOrder: number;
  boilOrder: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  phaseOffset: number;
  /** Normalized lattice anchor [0..1] within the ice zone */
  latU: number;
  latV: number;
  role: MoleculeRole;
}

interface VaporBubble {
  x: number;
  y: number;
  r: number;
  speed: number;
  wobblePhase: number;
}

const COLS = 8;
const ROWS = 6;
const COUNT = COLS * ROWS;

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function initParticles(): Particle[] {
  const rand = createSeededRandom(20260314);
  const particles: Particle[] = [];

  // Build melt order: top & outer edges melt first, bottom center melts last
  const meltScores: { id: number; score: number }[] = [];
  const boilOrderPool = Array.from({ length: COUNT }, (_, i) => i);

  // Shuffle boil order deterministically so vapor escapes naturally across the pool
  for (let i = boilOrderPool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = boilOrderPool[i];
    boilOrderPool[i] = boilOrderPool[j];
    boilOrderPool[j] = tmp;
  }

  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const id = row * COLS + col;
      // row 0 is bottom, row ROWS-1 is top
      const edgeDist = Math.abs(col - (COLS - 1) / 2) / ((COLS - 1) / 2);
      const heightScore = row / (ROWS - 1);
      // Higher score melts earlier (top & edges first)
      const score = heightScore * 0.72 + edgeDist * 0.28 + (rand() - 0.5) * 0.14;
      meltScores.push({ id, score });

      const stagger = row % 2 === 1 ? 0.052 : -0.052;
      const latU = 0.14 + (col / (COLS - 1)) * 0.72 + stagger * 0.65;
      const latV = row / (ROWS - 1); // 0 bottom .. 1 top

      const angle = rand() * Math.PI * 2;
      particles.push({
        id,
        row,
        col,
        meltOrder: 0,
        boilOrder: boilOrderPool[id],
        x: latU,
        y: 0.85 - latV * 0.28,
        vx: Math.cos(angle) * 0.18,
        vy: Math.sin(angle) * 0.18,
        angle: rand() * Math.PI * 2,
        vAngle: (rand() - 0.5) * 2.2,
        phaseOffset: rand() * Math.PI * 2,
        latU,
        latV,
        role: 'solid',
      });
    }
  }

  meltScores.sort((a, b) => b.score - a.score);
  meltScores.forEach((entry, rank) => {
    particles[entry.id].meltOrder = rank;
  });

  return particles;
}

function initBubbles(): VaporBubble[] {
  const rand = createSeededRandom(987654);
  return Array.from({ length: 18 }, () => ({
    x: 0.08 + rand() * 0.84,
    y: 0.2 + rand() * 0.8,
    r: 3 + rand() * 6.5,
    speed: 0.28 + rand() * 0.42,
    wobblePhase: rand() * Math.PI * 2,
  }));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getMoleculePalette(role: MoleculeRole, temp: number): {
  oxygen: string;
  oxygenDark: string;
  hydrogen: string;
} {
  if (role === 'solid') {
    const t = Math.max(0, Math.min(1, (temp - TEMP_MIN) / 20));
    return {
      oxygen: t > 0.65 ? '#0EA5E9' : '#0284C7',
      oxygenDark: '#0369A1',
      hydrogen: '#BAE6FD',
    };
  }
  if (role === 'liquid') {
    const t = Math.max(0, Math.min(1, temp / 100));
    if (t < 0.45) {
      return { oxygen: '#0891B2', oxygenDark: '#0E7490', hydrogen: '#CFFAFE' };
    }
    if (t < 0.82) {
      return { oxygen: '#2563EB', oxygenDark: '#1D4ED8', hydrogen: '#BFDBFE' };
    }
    return { oxygen: '#EA580C', oxygenDark: '#C2410C', hydrogen: '#FED7AA' };
  }
  // Gas molecule
  const superheat = Math.max(0, Math.min(1, (temp - 100) / 20));
  return {
    oxygen: superheat > 0.35 ? '#DC2626' : '#D97706',
    oxygenDark: superheat > 0.35 ? '#991B1B' : '#B45309',
    hydrogen: superheat > 0.35 ? '#FECACA' : '#FDE68A',
  };
}

export function ParticleVessel({
  water,
  isPlaying,
  direction,
  showBonds,
  showVectors,
  showMacroEffects,
  locked = false,
  footerAction,
  onToggleBonds,
  onToggleVectors,
  onToggleMacroEffects,
}: ParticleVesselProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<Particle[]>(initParticles());
  const bubblesRef = useRef<VaporBubble[]>(initBubbles());
  const timeRef = useRef(0);

  // Store latest props in refs so rAF runs continuously without re-subscribing
  const stateRef = useRef({
    water,
    isPlaying,
    direction,
    showBonds,
    showVectors,
    showMacroEffects,
  });

  useEffect(() => {
    stateRef.current = {
      water,
      isPlaying,
      direction,
      showBonds,
      showVectors,
      showMacroEffects,
    };
  }, [water, isPlaying, direction, showBonds, showVectors, showMacroEffects]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = container.clientWidth || 560;
    let height = container.clientHeight || 420;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width < 20 || rect.height < 20) return;
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const rawDt = (ts - lastTs) / 1000;
      lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      timeRef.current += dt;
      const now = timeRef.current;

      const {
        water: w,
        isPlaying: playing,
        direction: dir,
        showBonds: bondsOn,
        showVectors: vectorsOn,
        showMacroEffects: macroOn,
      } = stateRef.current;

      const temp = w.temperature;
      const particles = particlesRef.current;
      const bubbles = bubblesRef.current;

      // Clear background
      ctx.clearRect(0, 0, width, height);

      // Compute clean borosilicate chamber coordinates inside canvas
      const padX = Math.max(24, width * 0.06);
      const topPad = 18;
      const heaterSpace = 58;
      const vesselX = padX;
      const vesselY = topPad;
      const vesselW = Math.max(180, width - padX * 2);
      const vesselH = Math.max(200, height - topPad - heaterSpace);
      const vesselR = 16;

      // Inner particle chamber bounds
      const innerPad = 10;
      const cLeft = vesselX + innerPad;
      const cRight = vesselX + vesselW - innerPad;
      const cTop = vesselY + innerPad + 6;
      const cBottom = vesselY + vesselH - innerPad;
      const cW = cRight - cLeft;
      const cH = cBottom - cTop;

      // Molecule radius scales smoothly with chamber size
      const molR = Math.max(6.2, Math.min(10.2, Math.min(cW / 44, cH / 34)));

      // Determine exact integer counts for each state role
      const solidCount = Math.round(w.solidRatio * COUNT);
      const gasCount = Math.round(w.gasRatio * COUNT);
      const liquidFractionTotal = Math.max(0, w.solidRatio * 0.9 + w.liquidRatio);
      // Liquid pool height from chamber bottom
      const basePoolH = cH * 0.44;
      const poolH =
        w.gasRatio >= 0.99
          ? 0
          : Math.max(w.liquidRatio > 0.02 || w.solidRatio > 0.02 ? cH * 0.06 : 0, basePoolH * liquidFractionTotal);
      const poolTopY = cBottom - poolH;

      // Assign particle roles deterministically
      for (const p of particles) {
        const prevRole = p.role;
        if (w.phase.id === 'solid') {
          p.role = 'solid';
        } else if (w.phase.id === 'melting') {
          const meltedCount = COUNT - solidCount;
          p.role = p.meltOrder < meltedCount ? 'liquid' : 'solid';
        } else if (w.phase.id === 'liquid') {
          p.role = 'liquid';
        } else if (w.phase.id === 'boiling') {
          p.role = p.boilOrder < gasCount ? 'gas' : 'liquid';
        } else {
          p.role = 'gas';
        }

        // Smooth kickoff velocity when transitioning roles
        if (prevRole !== p.role) {
          const ang = ((p.id * 137.5) % 360) * (Math.PI / 180);
          if (p.role === 'gas') {
            p.vx = Math.cos(ang) * 0.42;
            p.vy = -Math.abs(Math.sin(ang)) * 0.52 - 0.18;
            p.vAngle = (p.id % 2 === 0 ? 1 : -1) * 4.5;
          } else if (p.role === 'liquid') {
            p.vx = Math.cos(ang) * 0.16;
            p.vy = Math.sin(ang) * 0.14;
            p.vAngle = (p.id % 2 === 0 ? 1 : -1) * 1.4;
          }
        }
      }

      // Compute anchor pixel position for solid ice lattice
      const iceW = Math.min(cW * 0.68, cH * 0.96);
      const iceH = cH * 0.37;
      const iceOriginX = cLeft + (cW - iceW) / 2;
      const iceOriginY = cBottom - molR - 8;

      const getLatticeAnchor = (p: Particle) => {
        const staggerOffset = p.row % 2 === 1 ? iceW / (COLS * 2.1) : -iceW / (COLS * 2.1);
        const ax = iceOriginX + (p.col / (COLS - 1)) * iceW + staggerOffset * 0.45;
        const ay = iceOriginY - (p.row / (ROWS - 1)) * iceH;
        return { ax, ay };
      };

      // Update particle positions (using normalized container coordinates x,y or pixel)
      // Store positions in normalized [0..1] inside chamber for seamless resizing!
      const solidVibAmp = lerp(0.0032, 0.0115, Math.max(0, Math.min(1, (temp - TEMP_MIN) / 20)));
      const solidVibFreq = lerp(9.5, 19.5, Math.max(0, Math.min(1, (temp - TEMP_MIN) / 20)));

      const liquidSpeedTarget = lerp(0.075, 0.36, Math.max(0, Math.min(1, temp / 100)));
      const gasSpeedTarget = lerp(0.46, 0.78, Math.max(0, Math.min(1, (temp - 100) / 20)));

      const poolTopNorm = (poolTopY - cTop) / cH;
      const minXNorm = molR / cW;
      const maxXNorm = 1 - molR / cW;
      const minYNorm = molR / cH;
      const maxYNorm = 1 - molR / cH;

      for (const p of particles) {
        if (p.role === 'solid') {
          const { ax, ay } = getLatticeAnchor(p);
          const targetX = (ax - cLeft) / cW;
          const targetY = (ay - cTop) / cH;

          // Harmonic oscillation about crystal lattice point
          const jx =
            Math.sin(now * solidVibFreq + p.phaseOffset) * solidVibAmp +
            Math.cos(now * (solidVibFreq * 0.67) + p.id) * solidVibAmp * 0.45;
          const jy =
            Math.cos(now * (solidVibFreq * 1.13) + p.phaseOffset * 1.4) * solidVibAmp +
            Math.sin(now * (solidVibFreq * 0.73) + p.id * 2) * solidVibAmp * 0.45;

          const ease = Math.min(1, dt * 8.5);
          p.x = lerp(p.x, targetX + jx, ease);
          p.y = lerp(p.y, targetY + jy, ease);

          // Tiny rotational oscillation for vector display
          p.vx = Math.cos(now * solidVibFreq + p.phaseOffset) * solidVibAmp * solidVibFreq * 0.85;
          p.vy = -Math.sin(now * (solidVibFreq * 1.13) + p.phaseOffset * 1.4) * solidVibAmp * solidVibFreq * 0.85;

          // Consistent angled H2O lattice orientation with gentle rocking
          const baseAngle = p.row % 2 === 0 ? -0.35 : 0.35;
          p.angle = lerp(p.angle, baseAngle + Math.sin(now * solidVibFreq * 0.5 + p.phaseOffset) * 0.08, ease);
        } else if (p.role === 'liquid') {
          // Gentle convection / thermal stirring
          p.vx += Math.sin(now * 2.1 + p.phaseOffset) * 0.12 * dt;
          p.vy += Math.cos(now * 1.8 + p.id) * 0.11 * dt;

          // Softly steer speed toward temperature target
          const spd = Math.hypot(p.vx, p.vy) || 0.001;
          const newSpd = lerp(spd, liquidSpeedTarget, Math.min(1, dt * 3.5));
          p.vx = (p.vx / spd) * newSpd;
          p.vy = (p.vy / spd) * newSpd;

          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.angle += p.vAngle * dt;

          // Contain within liquid pool area (below dynamic poolTopNorm)
          const liqTopBound = Math.min(maxYNorm - 0.08, Math.max(poolTopNorm + minYNorm * 0.7, 0.45));

          if (p.x < minXNorm) {
            p.x = minXNorm;
            p.vx = Math.abs(p.vx);
          } else if (p.x > maxXNorm) {
            p.x = maxXNorm;
            p.vx = -Math.abs(p.vx);
          }

          if (p.y < liqTopBound) {
            // Pull gently downward into liquid pool
            p.vy += 2.6 * dt;
            if (p.y < liqTopBound - 0.04) {
              p.y = lerp(p.y, liqTopBound + 0.02, Math.min(1, dt * 5.2));
              p.vy = Math.abs(p.vy) * 0.65;
            }
          }
          if (p.y > maxYNorm) {
            p.y = maxYNorm;
            p.vy = -Math.abs(p.vy);
          }
        } else {
          // Gas: fast free ballistic motion across entire chamber
          const spd = Math.hypot(p.vx, p.vy) || 0.001;
          const newSpd = lerp(spd, gasSpeedTarget, Math.min(1, dt * 4.0));
          p.vx = (p.vx / spd) * newSpd;
          p.vy = (p.vy / spd) * newSpd;

          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.angle += p.vAngle * dt * 1.4;

          if (p.x < minXNorm) {
            p.x = minXNorm;
            p.vx = Math.abs(p.vx);
          } else if (p.x > maxXNorm) {
            p.x = maxXNorm;
            p.vx = -Math.abs(p.vx);
          }

          if (p.y < minYNorm) {
            p.y = minYNorm;
            p.vy = Math.abs(p.vy);
          } else if (p.y > maxYNorm) {
            p.y = maxYNorm;
            p.vy = -Math.abs(p.vy);
          }
        }
      }

      // Soft pairwise separation for liquid particles to avoid ugly clumping
      const minSepX = (molR * 2.1) / cW;
      const minSepY = (molR * 2.1) / cH;
      for (let i = 0; i < COUNT; i++) {
        const a = particles[i];
        if (a.role === 'solid') continue;
        for (let j = i + 1; j < COUNT; j++) {
          const b = particles[j];
          if (b.role === 'solid') continue;
          if (a.role !== b.role) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const nx = dx / minSepX;
          const ny = dy / minSepY;
          const distSq = nx * nx + ny * ny;
          if (distSq > 0.0001 && distSq < 1) {
            const dist = Math.sqrt(distSq);
            const push = (1 - dist) * (a.role === 'gas' ? 0.006 : 0.018);
            const px = (nx / dist) * push * minSepX;
            const py = (ny / dist) * push * minSepY;
            a.x -= px;
            a.y -= py;
            b.x += px;
            b.y += py;

            if (a.role === 'gas') {
              // Elastic impulse swap on gas collisions
              const dvx = b.vx - a.vx;
              const dvy = b.vy - a.vy;
              const dot = (dvx * nx + dvy * ny) / dist;
              if (dot < 0) {
                const jImp = -dot * 0.85;
                a.vx -= (nx / dist) * jImp;
                a.vy -= (ny / dist) * jImp;
                b.vx += (nx / dist) * jImp;
                b.vy += (ny / dist) * jImp;
              }
            }
          }
        }
      }

      // --- DRAW CHAMBER BACKGROUND ---
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(vesselX, vesselY, vesselW, vesselH, vesselR);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();

      // Subtle thermal tint inside chamber
      const chamberGrad = ctx.createLinearGradient(0, vesselY, 0, vesselY + vesselH);
      if (w.phase.id === 'solid' || w.phase.id === 'melting') {
        chamberGrad.addColorStop(0, 'rgba(224, 242, 254, 0.28)');
        chamberGrad.addColorStop(1, 'rgba(186, 230, 253, 0.35)');
      } else if (w.phase.id === 'liquid') {
        const hotness = temp / 100;
        chamberGrad.addColorStop(0, 'rgba(241, 245, 249, 0.25)');
        chamberGrad.addColorStop(
          1,
          hotness > 0.65 ? 'rgba(254, 215, 170, 0.24)' : 'rgba(219, 234, 254, 0.35)',
        );
      } else if (w.phase.id === 'boiling') {
        chamberGrad.addColorStop(0, 'rgba(254, 243, 199, 0.38)');
        chamberGrad.addColorStop(1, 'rgba(254, 215, 170, 0.42)');
      } else {
        chamberGrad.addColorStop(0, 'rgba(254, 226, 226, 0.35)');
        chamberGrad.addColorStop(1, 'rgba(254, 202, 202, 0.25)');
      }
      ctx.fillStyle = chamberGrad;
      ctx.fill();
      ctx.clip();

      // --- MACROSCOPIC EFFECTS (liquid pool, ice halo, steam haze, boiling bubbles) ---
      if (macroOn) {
        // Liquid water pool with gentle animated wave surface
        if (poolH > 2 && (w.liquidRatio > 0.01 || w.solidRatio > 0.01)) {
          const waveAmp = w.phase.id === 'boiling' ? 4.2 : w.phase.id === 'liquid' ? 2.0 : 1.0;
          const waveFreq = w.phase.id === 'boiling' ? 7.5 : 3.2;

          ctx.beginPath();
          ctx.moveTo(vesselX, vesselY + vesselH);
          ctx.lineTo(vesselX, poolTopY);
          const steps = 28;
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const wx = vesselX + u * vesselW;
            const wy =
              poolTopY +
              Math.sin(u * Math.PI * 3.2 + now * waveFreq) * waveAmp +
              Math.cos(u * Math.PI * 5.0 - now * (waveFreq * 0.7)) * (waveAmp * 0.45);
            ctx.lineTo(wx, wy);
          }
          ctx.lineTo(vesselX + vesselW, vesselY + vesselH);
          ctx.closePath();

          const poolGrad = ctx.createLinearGradient(0, poolTopY, 0, vesselY + vesselH);
          if (w.phase.id === 'boiling' || temp > 82) {
            poolGrad.addColorStop(0, 'rgba(56, 189, 248, 0.20)');
            poolGrad.addColorStop(1, 'rgba(251, 146, 60, 0.22)');
          } else {
            poolGrad.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
            poolGrad.addColorStop(1, 'rgba(37, 99, 235, 0.20)');
          }
          ctx.fillStyle = poolGrad;
          ctx.fill();

          // Meniscus highlight line
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const wx = vesselX + u * vesselW;
            const wy =
              poolTopY +
              Math.sin(u * Math.PI * 3.2 + now * waveFreq) * waveAmp +
              Math.cos(u * Math.PI * 5.0 - now * (waveFreq * 0.7)) * (waveAmp * 0.45);
            if (i === 0) ctx.moveTo(wx, wy);
            else ctx.lineTo(wx, wy);
          }
          ctx.strokeStyle =
            w.phase.id === 'boiling' ? 'rgba(217, 119, 6, 0.35)' : 'rgba(14, 165, 233, 0.38)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Translucent ice crystal block behind remaining solid molecules
        if (w.solidRatio > 0.04) {
          const solidRowsTop = iceOriginY - iceH * Math.max(0.28, w.solidRatio) - molR;
          const blockW = iceW * (0.45 + 0.55 * Math.sqrt(w.solidRatio)) + molR * 3.2;
          const blockX = cLeft + (cW - blockW) / 2;
          const blockH = cBottom - solidRowsTop;

          ctx.save();
          ctx.beginPath();
          ctx.roundRect(blockX, solidRowsTop, blockW, blockH, 10);
          ctx.fillStyle = `rgba(186, 230, 253, ${0.26 * w.solidRatio})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(2, 132, 199, ${0.24 * w.solidRatio})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
          ctx.restore();
        }

        // Rising vapor bubbles inside liquid during boiling (or near boiling > 88℃)
        if (w.phase.id === 'boiling' || (w.phase.id === 'liquid' && temp > 88)) {
          const intensity = w.phase.id === 'boiling' ? 1 : (temp - 88) / 12;
          const activeBubbles = Math.ceil(bubbles.length * Math.max(0.2, intensity));
          for (let i = 0; i < activeBubbles; i++) {
            const b = bubbles[i];
            b.y -= b.speed * dt * (0.65 + 0.7 * intensity);
            if (b.y < 0) {
              b.y = 0.96;
            }
            const bx = cLeft + b.x * cW + Math.sin(now * 6 + b.wobblePhase) * 4;
            const by = poolTopY + b.y * poolH;
            if (by > poolTopY + 2 && by < cBottom - 2) {
              ctx.beginPath();
              ctx.arc(bx, by, b.r * (0.7 + 0.35 * (1 - b.y)), 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255, 255, 255, ${0.55 * intensity})`;
              ctx.fill();
              ctx.strokeStyle = `rgba(217, 119, 6, ${0.42 * intensity})`;
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }
          }
        }
      }

      // --- HYDROGEN BOND / LATTICE LINES BETWEEN SOLID NEIGHBORS ---
      if (bondsOn && solidCount > 1) {
        ctx.save();
        ctx.setLineDash([3.5, 3.5]);
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = 'rgba(2, 132, 199, 0.36)';

        for (let i = 0; i < COUNT; i++) {
          const a = particles[i];
          if (a.role !== 'solid') continue;
          const ax = cLeft + a.x * cW;
          const ay = cTop + a.y * cH;

          for (let j = i + 1; j < COUNT; j++) {
            const b = particles[j];
            if (b.role !== 'solid') continue;
            // Connect horizontal and vertical/diagonal lattice neighbors
            const dr = Math.abs(a.row - b.row);
            const dc = Math.abs(a.col - b.col);
            if ((dr === 0 && dc === 1) || (dr === 1 && dc <= 1)) {
              const bx = cLeft + b.x * cW;
              const by = cTop + b.y * cH;
              if (Math.hypot(bx - ax, by - ay) < iceW / (COLS - 1) * 1.48) {
                ctx.beginPath();
                ctx.moveTo(ax, ay);
                ctx.lineTo(bx, by);
                ctx.stroke();
              }
            }
          }
        }
        ctx.restore();
      }

      // --- DRAW VELOCITY VECTORS (behind molecule cores for clarity) ---
      if (vectorsOn) {
        ctx.save();
        for (const p of particles) {
          const px = cLeft + p.x * cW;
          const py = cTop + p.y * cH;

          let vecScale = 0;
          let arrowColor = '#0284C7';
          if (p.role === 'solid') {
            vecScale = 120;
            arrowColor = 'rgba(2, 132, 199, 0.55)';
          } else if (p.role === 'liquid') {
            vecScale = 76;
            arrowColor = temp > 70 ? 'rgba(234, 88, 12, 0.65)' : 'rgba(37, 99, 235, 0.58)';
          } else {
            vecScale = 58;
            arrowColor = 'rgba(220, 38, 38, 0.68)';
          }

          const len = Math.hypot(p.vx, p.vy) * vecScale;
          if (len > 4) {
            const clampedLen = Math.min(34, len);
            const ux = p.vx / (Math.hypot(p.vx, p.vy) || 1);
            const uy = p.vy / (Math.hypot(p.vx, p.vy) || 1);
            const ex = px + ux * (molR + clampedLen);
            const ey = py + uy * (molR + clampedLen);

            ctx.beginPath();
            ctx.moveTo(px + ux * (molR * 0.9), py + uy * (molR * 0.9));
            ctx.lineTo(ex, ey);
            ctx.strokeStyle = arrowColor;
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // Arrowhead
            const headLen = 4.6;
            const ang = Math.atan2(uy, ux);
            ctx.beginPath();
            ctx.moveTo(ex, ey);
            ctx.lineTo(ex - headLen * Math.cos(ang - 0.55), ey - headLen * Math.sin(ang - 0.55));
            ctx.lineTo(ex - headLen * Math.cos(ang + 0.55), ey - headLen * Math.sin(ang + 0.55));
            ctx.closePath();
            ctx.fillStyle = arrowColor;
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // --- DRAW WATER MOLECULES (V-shaped H2O: 1 O + 2 H) ---
      for (const p of particles) {
        const px = cLeft + p.x * cW;
        const py = cTop + p.y * cH;
        const pal = getMoleculePalette(p.role, temp);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.angle);

        // Two angled hydrogen atoms (104.5 deg bond angle aesthetic)
        const hDist = molR * 0.86;
        const hR = molR * 0.44;
        const halfBond = 0.91; // ~52 deg each side => 104 deg

        for (const sign of [-1, 1]) {
          const hx = Math.cos(sign * halfBond) * hDist;
          const hy = Math.sin(sign * halfBond) * hDist;
          ctx.beginPath();
          ctx.arc(hx, hy, hR, 0, Math.PI * 2);
          ctx.fillStyle = pal.hydrogen;
          ctx.fill();
          ctx.strokeStyle = pal.oxygenDark;
          ctx.lineWidth = 1.05;
          ctx.stroke();
        }

        // Central oxygen atom with subtle radial highlight
        const oGrad = ctx.createRadialGradient(-molR * 0.25, -molR * 0.28, molR * 0.1, 0, 0, molR * 0.9);
        oGrad.addColorStop(0, '#FFFFFF');
        oGrad.addColorStop(0.28, pal.oxygen);
        oGrad.addColorStop(1, pal.oxygenDark);

        ctx.beginPath();
        ctx.arc(0, 0, molR * 0.78, 0, Math.PI * 2);
        ctx.fillStyle = oGrad;
        ctx.fill();
        ctx.strokeStyle = pal.oxygenDark;
        ctx.lineWidth = 0.85;
        ctx.stroke();

        ctx.restore();
      }

      // Subtle glass specular highlight inside vessel
      const sheen = ctx.createLinearGradient(vesselX, 0, vesselX + 34, 0);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(vesselX + 6, vesselY + 8, 28, vesselH - 16);

      ctx.restore();

      // --- DRAW CRISP GLASS VESSEL BORDER ---
      ctx.beginPath();
      ctx.roundRect(vesselX, vesselY, vesselW, vesselH, vesselR);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Subtle lid bar across top (sealed 1 atm vessel)
      ctx.beginPath();
      ctx.roundRect(vesselX + 18, vesselY - 5, vesselW - 36, 9, 4.5);
      ctx.fillStyle = '#CBD5E1';
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // --- DRAW HEATER / COOLER BASE UNDERNETH ---
      const baseY = vesselY + vesselH + 10;
      const baseH = 20;
      const baseX = vesselX + 20;
      const baseW = vesselW - 40;

      // Thermal energy glow
      const glowRatio = w.q / 100;
      const isCoolingActive = playing && dir === 'cool';
      const glowColor = isCoolingActive
        ? `rgba(2, 132, 199, ${0.22 + 0.16 * Math.sin(now * 6)})`
        : `rgba(234, 88, 12, ${0.08 + glowRatio * 0.34})`;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(baseX, baseY, baseW, baseH, 8);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Heating coils strip
      const coilCount = 7;
      const coilSpan = baseW - 48;
      for (let i = 0; i < coilCount; i++) {
        const cx = baseX + 24 + (i / (coilCount - 1)) * coilSpan;
        const cy = baseY + baseH / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
        if (isCoolingActive) {
          ctx.fillStyle = '#0284C7';
        } else if (glowRatio < 0.12) {
          ctx.fillStyle = '#94A3B8';
        } else if (glowRatio < 0.58) {
          ctx.fillStyle = '#F59E0B';
        } else {
          ctx.fillStyle = '#DC2626';
        }
        ctx.fill();
      }

      // Animated rising heat waves or downward cooling cues between plate and beaker
      if (macroOn) {
        ctx.beginPath();
        ctx.roundRect(baseX + 8, baseY - 12, baseW - 16, 12, 4);
        ctx.fillStyle = glowColor;
        ctx.fill();

        const waveCount = 5;
        for (let i = 0; i < waveCount; i++) {
          const wx = baseX + 36 + (i / (waveCount - 1)) * (baseW - 72);
          const anim = (now * (playing ? 1.8 : 0.7) + i * 0.25) % 1;
          const wy = baseY - 2 - (isCoolingActive ? 1 - anim : anim) * 10;
          const alpha = (1 - anim) * (playing ? 0.65 : 0.35);

          ctx.beginPath();
          ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = isCoolingActive
            ? `rgba(2, 132, 199, ${alpha})`
            : `rgba(234, 88, 12, ${alpha})`;
          ctx.fill();
        }
      }
      ctx.restore();

      // Quiet bottom label under heater
      ctx.font = '500 11px "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748B';
      ctx.fillText(
        isCoolingActive ? '냉각 중 · 열 방출' : '가열 장치 (1기압 밀폐 용기)',
        vesselX + vesselW / 2,
        baseY + baseH + 16,
      );

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  // Thermometer geometry
  const tempRatio = (water.temperature - TEMP_MIN) / (TEMP_MAX - TEMP_MIN);
  const tubeTop = 26;
  const tubeBottom = 266;
  const tubeH = tubeBottom - tubeTop;
  const mercuryY = tubeBottom - tempRatio * tubeH;
  const y0 = tubeBottom - ((0 - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * tubeH;
  const y100 = tubeBottom - ((100 - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * tubeH;

  return (
    <section
      aria-label="실시간 물 입자 모형"
      className="flex flex-col h-full min-h-[380px] bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden"
    >
      {/* Clean unboxed top readout bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-[#E2E8F0]">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span
            className="text-base font-bold tracking-tight whitespace-nowrap"
            style={{ color: water.phase.color }}
          >
            {water.phase.title}
          </span>
          <span className="text-xs text-[#64748B] whitespace-nowrap hidden sm:inline">
            · {water.phase.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#475569] shrink-0">
          {water.phase.isPlateau && (
            <span className="font-medium whitespace-nowrap">
              {water.phase.id === 'melting'
                ? `얼음 ${Math.round(water.solidRatio * 100)}% · 물 ${Math.round(water.liquidRatio * 100)}%`
                : `물 ${Math.round(water.liquidRatio * 100)}% · 수증기 ${Math.round(water.gasRatio * 100)}%`}
            </span>
          )}
          <div className="flex items-center gap-1.5 font-mono tabular-nums text-lg font-semibold text-[#0F172A] whitespace-nowrap">
            {isPlaying &&
              (direction === 'heat' ? (
                <Flame className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
              ) : (
                <Snowflake className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
              ))}
            <span>{formatTemperature(water.temperature)}</span>
          </div>
        </div>
      </div>

      {/* Main Stage: Integrated Thermometer + Live Particle Canvas */}
      <div className="flex-1 flex items-stretch min-h-0 px-3 pt-2 pb-1 gap-1">
        {/* Crisp SVG Laboratory Thermometer */}
        <div className="w-[72px] shrink-0 flex items-center justify-center py-2">
          <svg
            viewBox="0 0 72 316"
            className="w-full h-full max-h-[460px]"
            aria-label={`온도계 ${formatTemperature(water.temperature)}`}
          >
            {/* Thermometer body tube */}
            <rect
              x="40"
              y={tubeTop - 8}
              width="14"
              height={tubeH + 16}
              rx="7"
              fill="#F1F5F9"
              stroke="#94A3B8"
              strokeWidth="1.5"
            />
            {/* Tick marks every 20 deg */}
            {[-20, 0, 20, 40, 60, 80, 100, 120].map((tVal) => {
              const ty = tubeBottom - ((tVal - TEMP_MIN) / (TEMP_MAX - TEMP_MIN)) * tubeH;
              const isKey = tVal === 0 || tVal === 100;
              return (
                <g key={tVal}>
                  <line
                    x1={isKey ? 30 : 34}
                    y1={ty}
                    x2="40"
                    y2={ty}
                    stroke={tVal === 100 ? '#D97706' : tVal === 0 ? '#0891B2' : '#94A3B8'}
                    strokeWidth={isKey ? 2 : 1}
                  />
                  <text
                    x={isKey ? 27 : 31}
                    y={ty + 3.5}
                    textAnchor="end"
                    fontSize={isKey ? 10 : 8.5}
                    fontWeight={isKey ? 700 : 500}
                    fontFamily="IBM Plex Mono, monospace"
                    fill={tVal === 100 ? '#B45309' : tVal === 0 ? '#0E7490' : '#64748B'}
                  >
                    {tVal}
                  </text>
                </g>
              );
            })}

            {/* Highlighted 0°C and 100°C markers right side */}
            <line x1="54" y1={y0} x2="62" y2={y0} stroke="#0891B2" strokeWidth="1.5" />
            <line x1="54" y1={y100} x2="62" y2={y100} stroke="#D97706" strokeWidth="1.5" />

            {/* Mercury column */}
            <rect
              x="43"
              y={mercuryY}
              width="8"
              height={Math.max(0, tubeBottom + 10 - mercuryY)}
              rx="4"
              fill={water.phase.color}
            />
            {/* Bulb */}
            <circle
              cx="47"
              cy="288"
              r="14"
              fill={water.phase.color}
              stroke="#64748B"
              strokeWidth="1.5"
            />
            <circle cx="43" cy="283" r="3.5" fill="rgba(255,255,255,0.45)" />
            <text
              x="47"
              y="13"
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#475569"
              fontFamily="IBM Plex Mono, monospace"
            >
              ℃
            </text>
          </svg>
        </div>

        {/* 60fps Particle Simulation Canvas */}
        <div ref={containerRef} className="flex-1 min-w-0 relative">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>
      </div>

      {/* Interactive View Option Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            disabled={locked}
            onClick={onToggleBonds}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              locked
                ? 'opacity-50 cursor-not-allowed bg-white text-[#64748B] border border-[#E2E8F0]'
                : showBonds
                  ? 'bg-[#E0F2FE] text-[#0369A1] cursor-pointer'
                  : 'bg-white text-[#475569] border border-[#E2E8F0] hover:bg-[#F1F5F9] cursor-pointer'
            }`}
          >
            <Network className="w-3.5 h-3.5" aria-hidden="true" />
            결합선 표시
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={onToggleVectors}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              locked
                ? 'opacity-50 cursor-not-allowed bg-white text-[#64748B] border border-[#E2E8F0]'
                : showVectors
                  ? 'bg-[#E0F2FE] text-[#0369A1] cursor-pointer'
                  : 'bg-white text-[#475569] border border-[#E2E8F0] hover:bg-[#F1F5F9] cursor-pointer'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            속도 화살표
          </button>
          <button
            type="button"
            disabled={locked}
            onClick={onToggleMacroEffects}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              locked
                ? 'opacity-50 cursor-not-allowed bg-white text-[#64748B] border border-[#E2E8F0]'
                : showMacroEffects
                  ? 'bg-[#E0F2FE] text-[#0369A1] cursor-pointer'
                  : 'bg-white text-[#475569] border border-[#E2E8F0] hover:bg-[#F1F5F9] cursor-pointer'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            거시 효과
          </button>
        </div>

        {footerAction ?? (
          <span className="text-[11px] text-[#64748B] whitespace-nowrap">
            물 분자(H₂O) 48개 모형 · 1기압
          </span>
        )}
      </div>
    </section>
  );
}
