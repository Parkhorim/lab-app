import { PhaseId } from './waterPhysics';

export type PredictionId = 'always_rise' | 'stay_zero' | 'drop_then_rise';

export interface PredictionOption {
  id: PredictionId;
  label: string;
  shortLabel: string;
  description: string;
}

export const PREDICTION_QUESTION = '얼음이 녹는 동안에도 온도가 계속 오를까?';
export const CORRECT_PREDICTION_ID: PredictionId = 'stay_zero';

export const PREDICTION_OPTIONS: PredictionOption[] = [
  {
    id: 'always_rise',
    label: '열을 계속 가하므로 온도도 계속 오른다',
    shortLabel: '계속 오른다',
    description: '가열하는 동안에는 멈추지 않고 온도가 올라갈 것 같다.',
  },
  {
    id: 'stay_zero',
    label: '얼음이 다 녹을 때까지 0℃로 일정하다',
    shortLabel: '0℃ 일정',
    description: '얼음과 물이 함께 있는 동안에는 온도가 변하지 않을 것 같다.',
  },
  {
    id: 'drop_then_rise',
    label: '잠시 내려갔다가 다 녹으면 다시 오른다',
    shortLabel: '내려갔다 상승',
    description: '차가운 얼음이 녹으면서 온도가 먼저 내려갈 것 같다.',
  },
];

export function getPredictionOption(id: PredictionId | null): PredictionOption | undefined {
  return PREDICTION_OPTIONS.find((opt) => opt.id === id);
}

export interface QuizQuestion {
  id: string;
  number: number;
  prompt: string;
  options: { id: string; label: string }[];
  correctOptionId: string;
  explanation: string;
  relatedPhase: PhaseId;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'q1_melting_temp',
    number: 1,
    prompt: '1기압에서 얼음이 녹기 시작하여 모두 물이 될 때까지의 온도 변화로 옳은 것은?',
    options: [
      { id: 'a', label: '0℃에서 일정하게 유지된다.' },
      { id: 'b', label: '0℃에서 100℃까지 서서히 오른다.' },
      { id: 'c', label: '열을 줄수록 온도가 계속 높아진다.' },
      { id: 'd', label: '-20℃까지 내려갔다가 다시 오른다.' },
    ],
    correctOptionId: 'a',
    explanation:
      '1기압에서 얼음의 녹는점은 0℃입니다. 얼음과 물이 함께 존재하는 융해 구간에서는 열을 계속 가해도 온도가 0℃로 일정하게 유지됩니다.',
    relatedPhase: 'melting',
  },
  {
    id: 'q2_latent_heat',
    number: 2,
    prompt: '얼음이 녹는 동안(0℃) 계속 가한 열에너지는 주로 어디에 쓰일까요?',
    options: [
      { id: 'a', label: '물 입자의 크기를 점점 크게 만드는 데 쓰인다.' },
      { id: 'b', label: '입자 사이의 인력을 끊고 배열을 바꾸는 데 쓰인다.' },
      { id: 'c', label: '물 입자를 새로 만들어 개수를 늘리는 데 쓰인다.' },
      { id: 'd', label: '아무 일도 하지 않고 열이 사라진다.' },
    ],
    correctOptionId: 'b',
    explanation:
      '상태 변화가 일어나는 동안에는 가한 열이 온도를 높이는 대신 규칙적인 얼음 격자 사이의 인력을 끊어 자유로운 액체로 바꾸는 데 쓰입니다. 입자의 크기나 개수는 변하지 않습니다.',
    relatedPhase: 'melting',
  },
  {
    id: 'q3_boiling_particles',
    number: 3,
    prompt: '1기압에서 물이 100℃로 끓는 동안 일어나는 현상으로 옳은 것은?',
    options: [
      { id: 'a', label: '온도가 120℃까지 오르면서 수증기가 만들어진다.' },
      { id: 'b', label: '입자 운동이 점점 느려지며 거리가 가까워진다.' },
      { id: 'c', label: '온도는 100℃로 일정하고, 입자가 빠르게 움직이며 멀어진다.' },
      { id: 'd', label: '물 표면에서만 조용히 증발하고 기포는 생기지 않는다.' },
    ],
    correctOptionId: 'c',
    explanation:
      '1기압에서 물은 100℃에서 끓으며, 물이 모두 수증기로 변할 때까지 온도가 100℃로 일정합니다. 이때 물 내부에서 기포가 생기고 수증기 입자는 매우 빠르게 운동하며 멀리 퍼집니다.',
    relatedPhase: 'boiling',
  },
];
