import type { CSSProperties } from 'react';
import { Flame, Pause, Snowflake } from 'lucide-react';
import {
  PHASES,
  PHASE_TICKS,
  Q_MAX,
  Q_MIN,
  WaterStateSnapshot,
  getGradientCssForHeatBar,
} from '../model/waterPhysics';

interface HeatControlDeckProps {
  water: WaterStateSnapshot;
  isPlaying: boolean;
  direction: 'heat' | 'cool';
  speed: 0.5 | 1 | 2;
  locked?: boolean;
  predictionLabel?: string;
  onChangeQ: (q: number) => void;
  onToggleHeatPlay: () => void;
  onToggleCoolPlay: () => void;
  onChangeSpeed: (s: 0.5 | 1 | 2) => void;
}

const SPEED_OPTIONS: (0.5 | 1 | 2)[] = [0.5, 1, 2];

export function HeatControlDeck({
  water,
  isPlaying,
  direction,
  speed,
  locked = false,
  predictionLabel,
  onChangeQ,
  onToggleHeatPlay,
  onToggleCoolPlay,
  onChangeSpeed,
}: HeatControlDeckProps) {
  const isHeating = isPlaying && direction === 'heat';
  const isCooling = isPlaying && direction === 'cool';
  const pctSolid = Math.round(water.solidRatio * 100);
  const pctLiquid = Math.round(water.liquidRatio * 100);
  const pctGas = Math.round(water.gasRatio * 100);

  return (
    <section
      aria-label="열량 막대와 관찰 요약"
      className="flex flex-col shrink-0 justify-between bg-white border border-[#E2E8F0] rounded-2xl p-4 lg:p-5 gap-3.5"
    >
      {/* Heat Energy Bar (열량 막대) */}
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="heat-q-slider" className="text-sm font-bold text-[#0F172A]">
            가한 열량 막대
          </label>
          <span className="font-mono tabular-nums text-sm font-semibold text-[#0F172A]">
            Q = {Math.round(water.q)} / {Q_MAX}
          </span>
        </div>

        <div className="relative pt-1 pb-5">
          {/* Colored segmented background track */}
          <div
            className="absolute left-0 right-0 top-[11px] h-4 rounded-full overflow-hidden border border-black/5"
            style={{ background: getGradientCssForHeatBar() }}
          >
            {/* Unfilled muted veil on the right side for clearer progress reading */}
            <div
              className="absolute top-0 bottom-0 right-0 bg-white/62 transition-none"
              style={{ width: `${Math.max(0, 100 - water.q)}%` }}
            />
          </div>

          <input
            id="heat-q-slider"
            type="range"
            min={Q_MIN}
            max={Q_MAX}
            step={0.2}
            disabled={locked}
            value={water.q}
            onChange={(e) => onChangeQ(parseFloat(e.target.value))}
            aria-valuetext={`가한 열량 ${Math.round(water.q)}, ${water.phase.title}, 온도 ${water.temperature.toFixed(1)}도`}
            className={`heat-slider relative z-10 w-full h-7 block m-0 ${
              locked ? 'opacity-50 cursor-not-allowed' : ''
            }`}
            style={{ '--thumb-color': water.phase.color } as CSSProperties}
          />

          {/* Tick markers */}
          <div className="relative w-full h-4 mt-1 text-[10px] font-mono tabular-nums text-[#64748B]">
            {PHASE_TICKS.map((tick) => {
              const alignClass =
                tick === 0
                  ? 'translate-x-0 text-left'
                  : tick === 100
                    ? '-translate-x-full text-right'
                    : '-translate-x-1/2 text-center';
              return (
                <span
                  key={tick}
                  className={`absolute top-0 whitespace-nowrap ${alignClass}`}
                  style={{ left: `${tick}%` }}
                >
                  {tick}
                </span>
              );
            })}
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={locked}
              onClick={onToggleHeatPlay}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                locked
                  ? 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
                  : isHeating
                    ? 'bg-[#D97706] text-white hover:bg-[#B45309] cursor-pointer'
                    : 'bg-[#0F172A] text-white hover:bg-[#1E293B] cursor-pointer'
              }`}
            >
              {isHeating ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  일시정지
                </>
              ) : (
                <>
                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  자동 가열
                </>
              )}
            </button>

            <button
              type="button"
              disabled={locked}
              onClick={onToggleCoolPlay}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                locked
                  ? 'bg-[#F1F5F9] text-[#94A3B8] cursor-not-allowed'
                  : isCooling
                    ? 'bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer'
                    : 'bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0] cursor-pointer'
              }`}
            >
              {isCooling ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  일시정지
                </>
              ) : (
                <>
                  <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                  자동 냉각
                </>
              )}
            </button>
          </div>

          <div
            className="inline-flex items-center gap-0.5 p-1 bg-[#F1F5F9] rounded-lg"
            role="group"
            aria-label="재생 배속"
          >
            {SPEED_OPTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={locked}
                onClick={() => onChangeSpeed(s)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono font-medium whitespace-nowrap shrink-0 transition-colors ${
                  locked
                    ? 'text-[#94A3B8] cursor-not-allowed'
                    : speed === s
                      ? 'bg-white text-[#0F172A] shadow-sm cursor-pointer'
                      : 'text-[#64748B] hover:text-[#0F172A] cursor-pointer'
                }`}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Observation Summary (Hairline separated, zero nested card clutter) */}
      <div className="border-t border-[#E2E8F0] pt-3.5 space-y-3">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold" style={{ color: water.phase.color }}>
              {water.heatUsageLabel}
            </span>
            <span className="text-[#64748B] whitespace-nowrap">
              {predictionLabel
                ? `내 예상: ${predictionLabel}`
                : direction === 'cool' && isPlaying
                  ? '냉각 관찰 중'
                  : '가열 관찰 기준'}
            </span>
          </div>
          <p className="text-[13px] leading-relaxed text-[#334155]">
            {direction === 'cool' && isPlaying
              ? water.reverseObservationText
              : water.observationText}
          </p>
        </div>

        {/* Phase Composition Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#475569] font-mono tabular-nums">
            <span>상태 비율</span>
            <span>
              얼음 {pctSolid}% · 물 {pctLiquid}% · 수증기 {pctGas}%
            </span>
          </div>
          <div className="flex h-2 w-full rounded-full overflow-hidden bg-[#F1F5F9]">
            <div
              className="h-full transition-none"
              style={{ width: `${pctSolid}%`, backgroundColor: PHASES[0].color }}
            />
            <div
              className="h-full transition-none"
              style={{ width: `${pctLiquid}%`, backgroundColor: PHASES[2].color }}
            />
            <div
              className="h-full transition-none"
              style={{ width: `${pctGas}%`, backgroundColor: PHASES[4].color }}
            />
          </div>
        </div>

        {/* Speed & Arrangement Readout Grid */}
        <div className="grid grid-cols-2 gap-4 pt-1 border-t border-[#F1F5F9]">
          <div className="space-y-1.5">
            <div className="text-[11px] text-[#64748B]">입자 평균 속력</div>
            <div className="h-1.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.round(water.speedNorm * 100)}%`,
                  backgroundColor: water.phase.color,
                }}
              />
            </div>
            <div className="text-xs font-semibold text-[#0F172A] truncate">
              {water.speedLabel}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] text-[#64748B]">입자 배열 · 거리</div>
            <div className="text-xs font-semibold text-[#0F172A] truncate">
              {water.arrangementLabel}
            </div>
            <div className="text-[11px] text-[#475569] truncate">
              입자 사이 거리: {water.spacingLabel}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
