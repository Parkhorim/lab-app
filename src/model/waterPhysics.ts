export type PhaseId = 'solid' | 'melting' | 'liquid' | 'boiling' | 'gas';

export interface PhaseDefinition {
  id: PhaseId;
  code: 'A' | 'B' | 'C' | 'D' | 'E';
  shortLabel: string;
  title: string;
  subtitle: string;
  qStart: number;
  qEnd: number;
  jumpQ: number;
  tempStart: number;
  tempEnd: number;
  color: string;
  softBg: string;
  isPlateau: boolean;
}

/**
 * 1 atm water heating curve using a pedagogical proportional heat scale (Q: 0..100).
 * Keeps vaporization plateau (30) clearly wider than fusion plateau (20) while ensuring
 * every state is comfortable to inspect and drag on a classroom projector.
 */
export const PHASES: PhaseDefinition[] = [
  {
    id: 'solid',
    code: 'A',
    shortLabel: '얼음',
    title: '고체 · 얼음',
    subtitle: '온도 상승 중',
    qStart: 0,
    qEnd: 12,
    jumpQ: 5,
    tempStart: -20,
    tempEnd: 0,
    color: '#0284C7',
    softBg: '#E0F2FE',
    isPlateau: false,
  },
  {
    id: 'melting',
    code: 'B',
    shortLabel: '융해 0℃',
    title: '융해 · 얼음 + 물',
    subtitle: '0℃ 일정 유지',
    qStart: 12,
    qEnd: 32,
    jumpQ: 22,
    tempStart: 0,
    tempEnd: 0,
    color: '#0891B2',
    softBg: '#CFFAFE',
    isPlateau: true,
  },
  {
    id: 'liquid',
    code: 'C',
    shortLabel: '물',
    title: '액체 · 물',
    subtitle: '온도 상승 중',
    qStart: 32,
    qEnd: 58,
    jumpQ: 45,
    tempStart: 0,
    tempEnd: 100,
    color: '#2563EB',
    softBg: '#DBEAFE',
    isPlateau: false,
  },
  {
    id: 'boiling',
    code: 'D',
    shortLabel: '끓음 100℃',
    title: '끓음 · 물 + 수증기',
    subtitle: '100℃ 일정 유지',
    qStart: 58,
    qEnd: 88,
    jumpQ: 73,
    tempStart: 100,
    tempEnd: 100,
    color: '#D97706',
    softBg: '#FEF3C7',
    isPlateau: true,
  },
  {
    id: 'gas',
    code: 'E',
    shortLabel: '수증기',
    title: '기체 · 수증기',
    subtitle: '온도 상승 중',
    qStart: 88,
    qEnd: 100,
    jumpQ: 95,
    tempStart: 100,
    tempEnd: 120,
    color: '#DC2626',
    softBg: '#FEE2E2',
    isPlateau: false,
  },
];

export const TEMP_MIN = -20;
export const TEMP_MAX = 120;
export const Q_MIN = 0;
export const Q_MAX = 100;

export const PHASE_TICKS = [0, 12, 32, 58, 88, 100] as const;

export interface WaterStateSnapshot {
  q: number;
  temperature: number;
  phase: PhaseDefinition;
  /** Progress inside the active phase [0, 1]. */
  phaseProgress: number;
  /** Exact fractions summing to 1. */
  solidRatio: number;
  liquidRatio: number;
  gasRatio: number;
  /** Normalized molecular speed metric [0, 1]. */
  speedNorm: number;
  speedLabel: string;
  arrangementLabel: string;
  spacingLabel: string;
  heatUsageLabel: string;
  observationText: string;
  reverseObservationText: string;
}

export function clampQ(q: number): number {
  return Math.max(Q_MIN, Math.min(Q_MAX, q));
}

export function getTemperatureAtQ(rawQ: number): number {
  const q = clampQ(rawQ);
  for (const phase of PHASES) {
    if (q <= phase.qEnd) {
      const span = phase.qEnd - phase.qStart;
      const t = span === 0 ? 0 : (q - phase.qStart) / span;
      return phase.tempStart + (phase.tempEnd - phase.tempStart) * t;
    }
  }
  return TEMP_MAX;
}

export function getWaterState(rawQ: number): WaterStateSnapshot {
  const q = clampQ(rawQ);
  let phase = PHASES[PHASES.length - 1];
  for (const candidate of PHASES) {
    if (q < candidate.qEnd || (candidate.id === 'gas' && q <= candidate.qEnd)) {
      phase = candidate;
      break;
    }
  }

  const span = phase.qEnd - phase.qStart;
  const phaseProgress = Math.max(0, Math.min(1, span === 0 ? 0 : (q - phase.qStart) / span));
  const temperature = phase.tempStart + (phase.tempEnd - phase.tempStart) * phaseProgress;

  let solidRatio = 0;
  let liquidRatio = 0;
  let gasRatio = 0;
  let speedNorm = 0;
  let speedLabel = '';
  let arrangementLabel = '';
  let spacingLabel = '';
  let heatUsageLabel = '';
  let observationText = '';
  let reverseObservationText = '';

  switch (phase.id) {
    case 'solid':
      solidRatio = 1;
      speedNorm = 0.08 + phaseProgress * 0.1;
      speedLabel = '매우 느림 · 제자리 진동';
      arrangementLabel = '매우 규칙적 (격자 배열)';
      spacingLabel = '가까움';
      heatUsageLabel = '입자 진동 증가 · 온도 상승';
      observationText =
        '가한 열이 얼음 입자의 진동을 빠르게 하며 온도가 -20℃에서 0℃까지 올라갑니다.';
      reverseObservationText =
        '열을 빼앗기면 얼음 입자의 제자리 진동이 점점 느려지며 온도가 내려갑니다.';
      break;

    case 'melting':
      solidRatio = 1 - phaseProgress;
      liquidRatio = phaseProgress;
      speedNorm = 0.18 + phaseProgress * 0.12;
      speedLabel = '느림 · 결합 해제 진행';
      arrangementLabel = '규칙적 → 불규칙적 전환';
      spacingLabel = '가까움 (유동성 증가)';
      heatUsageLabel = '상태 변화(융해) · 온도 일정';
      observationText =
        '0℃에서는 가한 열이 온도를 높이는 대신 입자 사이의 인력을 끊어 액체로 바꾸는 데 쓰입니다.';
      reverseObservationText =
        '0℃ 응고 구간에서는 열을 내놓으며 물 입자가 다시 규칙적인 얼음 격자로 모이는 동안 온도가 일정합니다.';
      break;

    case 'liquid':
      liquidRatio = 1;
      speedNorm = 0.3 + phaseProgress * 0.28;
      speedLabel = '보통 · 자유롭게 미끄러짐';
      arrangementLabel = '불규칙적 (서로 붙어 이동)';
      spacingLabel = '비교적 가까움';
      heatUsageLabel = '입자 운동 증가 · 온도 상승';
      observationText =
        '물 입자들이 서로 붙은 채 불규칙하게 움직이며, 열을 받을수록 속력이 빨라져 온도가 올라갑니다.';
      reverseObservationText =
        '열을 잃으면 물 입자의 움직임이 둔해지면서 온도가 0℃까지 서서히 낮아집니다.';
      break;

    case 'boiling':
      liquidRatio = 1 - phaseProgress;
      gasRatio = phaseProgress;
      speedNorm = 0.58 + phaseProgress * 0.24;
      speedLabel = '빠름 · 기화 탈출 활발';
      arrangementLabel = '불규칙적 → 매우 자유로움';
      spacingLabel = '가까움 → 매우 멀어짐';
      heatUsageLabel = '상태 변화(기화) · 온도 일정';
      observationText =
        '100℃에서는 가한 열이 액체 내부에서 기포를 만들고 입자 간 인력을 끊어 수증기로 바꾸는 데 쓰입니다.';
      reverseObservationText =
        '100℃ 액화(응결) 구간에서는 수증기가 열을 방출하며 다시 물방울로 모이고 온도는 100℃로 유지됩니다.';
      break;

    case 'gas':
      gasRatio = 1;
      speedNorm = 0.82 + phaseProgress * 0.18;
      speedLabel = '매우 빠름 · 고속 직선 운동';
      arrangementLabel = '매우 불규칙적';
      spacingLabel = '매우 멀리 퍼짐';
      heatUsageLabel = '입자 속력 증가 · 온도 상승';
      observationText =
        '수증기 입자들이 공간 전체로 멀리 퍼져 매우 빠르게 운동하며 벽면과 자주 충돌합니다.';
      reverseObservationText =
        '열을 빼앗기면 수증기 입자의 충돌 속력이 느려지며 온도가 100℃까지 내려갑니다.';
      break;
  }

  return {
    q,
    temperature,
    phase,
    phaseProgress,
    solidRatio,
    liquidRatio,
    gasRatio,
    speedNorm,
    speedLabel,
    arrangementLabel,
    spacingLabel,
    heatUsageLabel,
    observationText,
    reverseObservationText,
  };
}

export function formatTemperature(temp: number): string {
  const rounded = Math.round(temp * 10) / 10;
  // Avoid displaying -0.0
  const normalized = Object.is(rounded, -0) || Math.abs(rounded) < 0.05 ? 0 : rounded;
  return `${normalized.toFixed(1)}℃`;
}

export function getGradientCssForHeatBar(): string {
  return 'linear-gradient(90deg, #0284C7 0%, #0284C7 12%, #0891B2 12%, #0891B2 32%, #2563EB 32%, #2563EB 58%, #D97706 58%, #D97706 88%, #DC2626 88%, #DC2626 100%)';
}
