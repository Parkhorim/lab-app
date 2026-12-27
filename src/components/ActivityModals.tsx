import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Lock,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import {
  CORRECT_PREDICTION_ID,
  PREDICTION_OPTIONS,
  PREDICTION_QUESTION,
  QUIZ_QUESTIONS,
  PredictionId,
  getPredictionOption,
} from '../model/activityData';
import { PHASES, PhaseId } from '../model/waterPhysics';

interface PredictionOverlayProps {
  onConfirm: (id: PredictionId) => void;
}

export function PredictionOverlay({ onConfirm }: PredictionOverlayProps) {
  const [selected, setSelected] = useState<PredictionId | null>(null);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#0F172A]/28 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prediction-title"
    >
      <div className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-6 pt-5 pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-2 text-xs font-medium text-[#0284C7]">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>1단계 · 탐구 전 예상하기</span>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="text-[#64748B]">예상을 고르면 조작이 열립니다</span>
          </div>
          <h2
            id="prediction-title"
            className="mt-2 text-xl font-bold tracking-tight text-[#0F172A] leading-snug"
            style={{ textWrap: 'balance' }}
          >
            “{PREDICTION_QUESTION}”
          </h2>
          <p className="mt-1.5 text-sm text-[#475569]">
            얼음(-20℃)에 열을 계속 가해 0℃에서 녹는 동안 온도계가 어떻게 변할지 예상해 보세요.
          </p>
        </div>

        <div className="p-6 space-y-2.5" role="radiogroup" aria-labelledby="prediction-title">
          {PREDICTION_OPTIONS.map((opt) => {
            const isActive = selected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => setSelected(opt.id)}
                className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#E0F2FE]/65 border-[#0284C7] text-[#0F172A]'
                    : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:bg-[#F1F5F9] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                      isActive ? 'border-[#0284C7]' : 'border-[#94A3B8]'
                    }`}
                    aria-hidden="true"
                  >
                    {isActive && <span className="w-2 h-2 rounded-full bg-[#0284C7]" />}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0F172A]">{opt.label}</div>
                    <div className="mt-0.5 text-xs text-[#64748B]">{opt.description}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-3">
          <span className="text-xs text-[#64748B]">
            개인정보 입력이나 저장은 없습니다.
          </span>
          <button
            type="button"
            disabled={!selected}
            onClick={() => {
              if (selected) onConfirm(selected);
            }}
            className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selected
                ? 'bg-[#0284C7] text-white hover:bg-[#0369A1] cursor-pointer'
                : 'bg-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
            }`}
          >
            예상 확정하고 탐구 시작
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

interface QuizModalProps {
  answers: Record<string, string>;
  onAnswer: (questionId: string, optionId: string) => void;
  onClose: () => void;
  onOpenReport: () => void;
}

export function QuizModal({ answers, onAnswer, onClose, onOpenReport }: QuizModalProps) {
  const [index, setIndex] = useState<number>(() => {
    const firstUnanswered = QUIZ_QUESTIONS.findIndex((q) => !answers[q.id]);
    return firstUnanswered === -1 ? 0 : firstUnanswered;
  });

  const currentQ = QUIZ_QUESTIONS[index];
  const chosenId = answers[currentQ.id];
  const isAnswered = Boolean(chosenId);
  const isCorrect = chosenId === currentQ.correctOptionId;
  const answeredCount = QUIZ_QUESTIONS.filter((q) => Boolean(answers[q.id])).length;
  const allAnswered = answeredCount === QUIZ_QUESTIONS.length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-modal-title"
    >
      <div className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardCheck className="w-4 h-4 text-[#0284C7] shrink-0" aria-hidden="true" />
            <h2 id="quiz-modal-title" className="text-base font-bold text-[#0F172A] whitespace-nowrap">
              확인 문제
            </h2>
            <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
            <span className="text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap">
              {answeredCount} / {QUIZ_QUESTIONS.length} 완료
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="확인 문제 닫기"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Question Step Tabs */}
        <div className="px-6 pt-3 pb-2 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center gap-2 shrink-0">
          {QUIZ_QUESTIONS.map((q, idx) => {
            const ans = answers[q.id];
            const right = ans === q.correctOptionId;
            const active = idx === index;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => setIndex(idx)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F172A] border border-[#CBD5E1] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#E2E8F0]/60'
                }`}
              >
                <span>문제 {q.number}</span>
                {ans &&
                  (right ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" aria-label="정답" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-[#DC2626]" aria-label="오답" />
                  ))}
              </button>
            );
          })}
        </div>

        {/* Question Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1 min-h-0">
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#64748B]">
              문제 {currentQ.number} / {QUIZ_QUESTIONS.length}
            </div>
            <h3 className="text-lg font-bold text-[#0F172A] leading-snug">
              {currentQ.prompt}
            </h3>
          </div>

          <div className="space-y-2.5">
            {currentQ.options.map((opt, optIdx) => {
              const isPicked = chosenId === opt.id;
              const isRightOpt = opt.id === currentQ.correctOptionId;

              let styleClass =
                'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:bg-[#F1F5F9] hover:border-[#CBD5E1] cursor-pointer';
              if (isAnswered) {
                if (isRightOpt) {
                  styleClass = 'bg-[#ECFDF5] border-[#059669] text-[#065F46] cursor-default';
                } else if (isPicked) {
                  styleClass = 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B] cursor-default';
                } else {
                  styleClass = 'bg-white border-[#E2E8F0] text-[#64748B] cursor-default opacity-75';
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => onAnswer(currentQ.id, opt.id)}
                  className={`w-full text-left px-4 py-3 rounded-xl border transition-colors flex items-center justify-between gap-3 ${styleClass}`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-semibold opacity-75 shrink-0">
                      {optIdx + 1}.
                    </span>
                    <span className="text-sm font-medium">{opt.label}</span>
                  </div>
                  {isAnswered && isRightOpt && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      정답
                    </span>
                  )}
                  {isAnswered && isPicked && !isRightOpt && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#DC2626] whitespace-nowrap shrink-0">
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      내 선택
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Immediate Explanation after choosing an option */}
          {isAnswered && (
            <div
              className={`rounded-xl p-4 border text-sm leading-relaxed ${
                isCorrect
                  ? 'bg-[#ECFDF5]/70 border-[#A7F3D0] text-[#064E3B]'
                  : 'bg-[#FFFBEB] border-[#FCD34D] text-[#78350F]'
              }`}
              role="status"
            >
              <div className="font-bold mb-1">
                {isCorrect ? '정답입니다! · 해설' : '아쉬워요, 해설을 확인해 보세요.'}
              </div>
              <p className="text-[13px] leading-relaxed">{currentQ.explanation}</p>
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              index === 0
                ? 'text-[#CBD5E1] cursor-not-allowed'
                : 'text-[#334155] hover:bg-[#E2E8F0] cursor-pointer'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            이전 문제
          </button>

          <div className="flex items-center gap-2">
            {index < QUIZ_QUESTIONS.length - 1 ? (
              <button
                type="button"
                onClick={() => setIndex((i) => Math.min(QUIZ_QUESTIONS.length - 1, i + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                다음 문제
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            ) : allAnswered ? (
              <button
                type="button"
                onClick={onOpenReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                비교 보고서 보기
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const missing = QUIZ_QUESTIONS.findIndex((q) => !answers[q.id]);
                  if (missing !== -1) setIndex(missing);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                남은 문제 풀기
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface ReportModalProps {
  prediction: PredictionId;
  visitedPhases: PhaseId[];
  answers: Record<string, string>;
  onClose: () => void;
  onOpenQuiz: () => void;
  onRestartActivity: () => void;
}

export function ReportModal({
  prediction,
  visitedPhases,
  answers,
  onClose,
  onOpenQuiz,
  onRestartActivity,
}: ReportModalProps) {
  const pickedOption = getPredictionOption(prediction);
  const actualOption = getPredictionOption(CORRECT_PREDICTION_ID);
  const predictionMatched = prediction === CORRECT_PREDICTION_ID;

  const correctCount = QUIZ_QUESTIONS.filter(
    (q) => answers[q.id] === q.correctOptionId,
  ).length;
  const visitedCount = PHASES.filter((p) => visitedPhases.includes(p.id)).length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0F172A]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 id="report-modal-title" className="text-base font-bold text-[#0F172A]">
              내 예상과 탐구 결과 비교 보고서
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              개인정보 입력·저장 없이 현재 화면에서만 확인되는 일회성 보고서입니다.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="보고서 닫기"
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Report Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 min-h-0">
          {/* 1. Prediction vs Actual Result */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F172A]">
                1. “{PREDICTION_QUESTION}”
              </h3>
              <span
                className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap ${
                  predictionMatched ? 'text-[#059669]' : 'text-[#0284C7]'
                }`}
              >
                {predictionMatched ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    예상과 일치
                  </>
                ) : (
                  '예상과 다름 · 새로 발견'
                )}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                <div className="text-[11px] font-medium text-[#64748B]">탐구 전 내 예상</div>
                <div className="text-sm font-bold text-[#0F172A]">
                  {pickedOption?.label}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#ECFEFF] border border-[#A5F3FC] space-y-1">
                <div className="text-[11px] font-medium text-[#0E7490]">실제 실험 결과 (1기압)</div>
                <div className="text-sm font-bold text-[#0E7490]">
                  {actualOption?.label}
                </div>
              </div>
            </div>

            <p className="text-[13px] text-[#334155] leading-relaxed">
              {predictionMatched
                ? '처음 세운 예상이 실제 결과와 정확히 일치했습니다. 얼음이 녹는 동안에는 가한 열이 입자 사이의 인력을 끊어 상태를 바꾸는 데 쓰여 온도가 0℃로 유지됩니다.'
                : '직접 관찰한 결과, 얼음과 물이 함께 있는 동안에는 열을 계속 가해도 온도가 오르지 않고 0℃로 일정했습니다. 가한 열이 입자 사이의 인력을 끊어 액체로 바꾸는 데 쓰이기 때문입니다.'}
            </p>
          </div>

          {/* 2. Explored Phases */}
          <div className="pt-4 border-t border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between text-sm">
              <h3 className="font-bold text-[#0F172A]">2. 내가 관찰한 상태 구간</h3>
              <span className="font-mono tabular-nums text-xs text-[#64748B]">
                {visitedCount} / {PHASES.length} 구간
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {PHASES.map((phase) => {
                const visited = visitedPhases.includes(phase.id);
                return (
                  <div
                    key={phase.id}
                    className={`px-2 py-2 rounded-lg border text-center text-xs ${
                      visited
                        ? 'bg-white border-[#CBD5E1] text-[#0F172A] font-semibold'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8]'
                    }`}
                  >
                    <div
                      className="h-1 w-full rounded-full mb-1.5"
                      style={{
                        backgroundColor: visited ? phase.color : '#E2E8F0',
                      }}
                    />
                    <div className="truncate">{phase.shortLabel}</div>
                    <div className="text-[10px] font-normal mt-0.5">
                      {visited ? '관찰함' : '미관찰'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. Quiz Results */}
          <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <h3 className="font-bold text-[#0F172A]">3. 확인 문제 결과</h3>
              <span className="font-mono tabular-nums text-sm font-bold text-[#0F172A]">
                {correctCount} / {QUIZ_QUESTIONS.length} 정답
              </span>
            </div>

            <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-xl overflow-hidden">
              {QUIZ_QUESTIONS.map((q) => {
                const pickedId = answers[q.id];
                const right = pickedId === q.correctOptionId;
                const pickedLabel =
                  q.options.find((o) => o.id === pickedId)?.label ?? '미응답';
                const rightLabel = q.options.find((o) => o.id === q.correctOptionId)?.label;

                return (
                  <div key={q.id} className="p-4 bg-white space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-[13px] font-semibold text-[#0F172A] leading-snug">
                        Q{q.number}. {q.prompt}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 ${
                          right ? 'text-[#059669]' : 'text-[#DC2626]'
                        }`}
                      >
                        {right ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            정답
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            오답
                          </>
                        )}
                      </span>
                    </div>

                    <div className="text-xs text-[#475569] flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>내 답: {pickedLabel}</span>
                      {!right && <span className="text-[#059669] font-medium">정답: {rightLabel}</span>}
                    </div>
                    <p className="text-xs text-[#64748B] leading-relaxed">{q.explanation}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onRestartActivity}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E8F0] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            처음부터 다시 활동하기
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenQuiz}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-white border border-[#CBD5E1] text-[#0F172A] hover:bg-[#F1F5F9] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              문제 해설 다시 보기
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              시뮬레이션으로 돌아가기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
