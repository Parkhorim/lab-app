import { useRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import {
  PHASES,
  Q_MAX,
  Q_MIN,
  TEMP_MAX,
  TEMP_MIN,
  WaterStateSnapshot,
  clampQ,
  formatTemperature,
  getTemperatureAtQ,
} from '../model/waterPhysics';

interface HeatingCurveProps {
  water: WaterStateSnapshot;
  revealFullCurve: boolean;
  locked?: boolean;
  onToggleReveal: () => void;
  onChangeQ: (q: number) => void;
}

const VB_W = 540;
const VB_H = 278;
const PAD_L = 50;
const PAD_R = 20;
const PAD_T = 22;
const PAD_B = 42;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;

function xOf(q: number): number {
  return PAD_L + (clampQ(q) / Q_MAX) * PLOT_W;
}

function yOf(temp: number): number {
  return PAD_T + ((TEMP_MAX - temp) / (TEMP_MAX - TEMP_MIN)) * PLOT_H;
}

export function HeatingCurve({
  water,
  revealFullCurve,
  locked = false,
  onToggleReveal,
  onChangeQ,
}: HeatingCurveProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (locked) return;
    const svg = svgRef.current;
    if (!svg) return;
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());
      const rawQ = ((svgPt.x - PAD_L) / PLOT_W) * Q_MAX;
      onChangeQ(clampQ(rawQ));
      return;
    }
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * VB_W;
    const rawQ = ((relX - PAD_L) / PLOT_W) * Q_MAX;
    onChangeQ(clampQ(rawQ));
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (locked) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (locked || !draggingRef.current) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const curX = xOf(water.q);
  const curY = yOf(water.temperature);

  const yTicks = [-20, 0, 40, 80, 100, 120];
  const fullPathD = PHASES.map((p, idx) =>
    `${idx === 0 ? `M ${xOf(p.qStart)} ${yOf(p.tempStart)} ` : ''}L ${xOf(p.qEnd)} ${yOf(p.tempEnd)}`,
  ).join(' ');

  return (
    <section
      aria-label="가열 곡선 그래프"
      className="flex flex-col flex-1 min-h-[260px] bg-white border border-[#E2E8F0] rounded-2xl overflow-hidden"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-2.5 border-b border-[#E2E8F0] shrink-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-sm font-bold text-[#0F172A] whitespace-nowrap">가열 곡선</h2>
          <span className="text-xs text-[#64748B] truncate">그래프를 끌어 열량 조절</span>
        </div>

        <button
          type="button"
          disabled={locked}
          onClick={onToggleReveal}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            locked
              ? 'opacity-50 cursor-not-allowed bg-[#F1F5F9] text-[#64748B]'
              : revealFullCurve
                ? 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0] cursor-pointer'
                : 'bg-[#FEF3C7] text-[#B45309] hover:bg-[#FDE68A] cursor-pointer'
          }`}
        >
          {revealFullCurve ? (
            <>
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              전체 경로 보기
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              예측 모드
            </>
          )}
        </button>
      </div>

      <div className="flex-1 min-h-0 px-3 pt-1.5 pb-1 flex items-center justify-center">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          preserveAspectRatio="xMidYMid meet"
          className={`w-full h-full max-h-[340px] block select-none touch-none ${
            locked ? 'cursor-not-allowed' : 'cursor-ew-resize'
          }`}
          role="slider"
          aria-label="가열 곡선 상의 가한 열량 위치"
          aria-disabled={locked}
          aria-valuemin={Q_MIN}
          aria-valuemax={Q_MAX}
          aria-valuenow={Math.round(water.q)}
          aria-valuetext={`열량 ${Math.round(water.q)}, 온도 ${formatTemperature(water.temperature)}`}
          tabIndex={locked ? -1 : 0}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={(e) => {
            if (locked) return;
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              onChangeQ(clampQ(water.q + 2));
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              onChangeQ(clampQ(water.q - 2));
            }
          }}
        >
          {/* Active phase subtle vertical highlight band */}
          <rect
            x={xOf(water.phase.qStart)}
            y={PAD_T}
            width={xOf(water.phase.qEnd) - xOf(water.phase.qStart)}
            height={PLOT_H}
            fill={water.phase.softBg}
            opacity="0.55"
          />

          {/* Horizontal reference gridlines */}
          {yTicks.map((tv) => {
            const y = yOf(tv);
            const isKey = tv === 0 || tv === 100;
            return (
              <g key={tv}>
                <line
                  x1={PAD_L}
                  y1={y}
                  x2={VB_W - PAD_R}
                  y2={y}
                  stroke={tv === 100 ? '#F59E0B' : tv === 0 ? '#06B6D4' : '#E2E8F0'}
                  strokeWidth={isKey ? 1.2 : 1}
                  strokeDasharray={isKey ? '5 4' : undefined}
                  opacity={isKey ? 0.72 : 1}
                />
                <text
                  x={PAD_L - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10.5"
                  fontWeight={isKey ? 700 : 500}
                  fontFamily="IBM Plex Mono, monospace"
                  fill={tv === 100 ? '#B45309' : tv === 0 ? '#0E7490' : '#64748B'}
                >
                  {tv}℃
                </text>
              </g>
            );
          })}

          {/* Vertical phase boundary ticks */}
          {PHASES.slice(1).map((p) => {
            const x = xOf(p.qStart);
            return (
              <line
                key={p.id}
                x1={x}
                y1={PAD_T}
                x2={x}
                y2={PAD_T + PLOT_H}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
            );
          })}

          {/* Region labels along bottom inside plot */}
          {PHASES.map((p) => {
            const midX = (xOf(p.qStart) + xOf(p.qEnd)) / 2;
            const isActive = p.id === water.phase.id;
            return (
              <text
                key={p.id}
                x={midX}
                y={PAD_T + PLOT_H + 16}
                textAnchor="middle"
                fontSize="10"
                fontWeight={isActive ? 700 : 500}
                fill={isActive ? p.color : '#64748B'}
              >
                {p.code}. {p.shortLabel.replace(' 0℃', '').replace(' 100℃', '')}
              </text>
            );
          })}

          {/* Axes lines */}
          <line
            x1={PAD_L}
            y1={PAD_T}
            x2={PAD_L}
            y2={PAD_T + PLOT_H}
            stroke="#94A3B8"
            strokeWidth="1.4"
          />
          <line
            x1={PAD_L}
            y1={PAD_T + PLOT_H}
            x2={VB_W - PAD_R}
            y2={PAD_T + PLOT_H}
            stroke="#94A3B8"
            strokeWidth="1.4"
          />

          {/* Axis title */}
          <text
            x={PAD_L + PLOT_W / 2}
            y={VB_H - 7}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#475569"
          >
            가한 열량 (Q, 교육용 비례 눈금)
          </text>

          {/* Optional muted preview of the full curve */}
          {revealFullCurve && (
            <path
              d={fullPathD}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="2.5"
              strokeDasharray="4 4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Drawn colored segments up to current Q */}
          {PHASES.map((p) => {
            if (water.q <= p.qStart && p.qStart > 0) return null;
            const segEndQ = Math.min(water.q, p.qEnd);
            const segEndTemp = getTemperatureAtQ(segEndQ);
            return (
              <line
                key={p.id}
                x1={xOf(p.qStart)}
                y1={yOf(p.tempStart)}
                x2={xOf(segEndQ)}
                y2={yOf(segEndTemp)}
                stroke={p.color}
                strokeWidth="3.6"
                strokeLinecap="round"
              />
            );
          })}

          {/* Plateau callout annotations when curve revealed or reached */}
          {(revealFullCurve || water.q >= 15) && (
            <text
              x={(xOf(12) + xOf(32)) / 2}
              y={yOf(0) - 9}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#0E7490"
            >
              융해 (0℃ 일정)
            </text>
          )}
          {(revealFullCurve || water.q >= 62) && (
            <text
              x={(xOf(58) + xOf(88)) / 2}
              y={yOf(100) - 9}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#B45309"
            >
              끓음 (100℃ 일정)
            </text>
          )}

          {/* Subtle crosshair from active point to axes */}
          <line
            x1={curX}
            y1={curY}
            x2={curX}
            y2={PAD_T + PLOT_H}
            stroke={water.phase.color}
            strokeWidth="1.2"
            strokeDasharray="3 3"
            opacity="0.7"
          />
          <line
            x1={PAD_L}
            y1={curY}
            x2={curX}
            y2={curY}
            stroke={water.phase.color}
            strokeWidth="1.2"
            strokeDasharray="3 3"
            opacity="0.7"
          />

          {/* Interactive draggable current point */}
          <circle
            cx={curX}
            cy={curY}
            r="10"
            fill={water.phase.color}
            opacity="0.18"
          />
          <circle
            cx={curX}
            cy={curY}
            r="6"
            fill="#FFFFFF"
            stroke={water.phase.color}
            strokeWidth="3"
          />
        </svg>
      </div>

      <div className="px-5 py-2 border-t border-[#F1F5F9] text-[11px] text-[#64748B] leading-snug">
        1기압 기준 · 교육용 비례 축 (실제로는 기화열이 융해열의 약 6.8배 큽니다)
      </div>
    </section>
  );
}
