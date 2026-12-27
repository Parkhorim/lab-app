import { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, FileText, RotateCcw } from 'lucide-react';
import { PredictionOverlay, QuizModal, ReportModal } from './components/ActivityModals';
import { HeatingCurve } from './components/HeatingCurve';
import { HeatControlDeck } from './components/HeatControlDeck';
import { ParticleVessel } from './components/ParticleVessel';
import {
  PredictionId,
  QUIZ_QUESTIONS,
  getPredictionOption,
} from './model/activityData';
import { PHASES, PhaseId, Q_MAX, Q_MIN, clampQ, getWaterState } from './model/waterPhysics';

const BASE_RATE_Q_PER_SEC = 5.5;

type ActiveModal = 'none' | 'quiz' | 'report';

export default function App() {
  const [heatQ, setHeatQ] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [direction, setDirection] = useState<'heat' | 'cool'>('heat');
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);

  const [showBonds, setShowBonds] = useState<boolean>(true);
  const [showVectors, setShowVectors] = useState<boolean>(true);
  const [showMacroEffects, setShowMacroEffects] = useState<boolean>(true);
  const [revealFullCurve, setRevealFullCurve] = useState<boolean>(false);

  // In-memory only activity state (zero personal info, zero persistence)
  const [prediction, setPrediction] = useState<PredictionId | null>(null);
  const [visitedPhases, setVisitedPhases] = useState<PhaseId[]>(['solid']);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, string>>({});
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');

  const isLocked = prediction === null;
  const water = useMemo(() => getWaterState(heatQ), [heatQ]);
  const answeredCount = useMemo(
    () => QUIZ_QUESTIONS.filter((q) => Boolean(quizAnswers[q.id])).length,
    [quizAnswers],
  );
  const allQuizAnswered = answeredCount === QUIZ_QUESTIONS.length;
  const predictionOption = useMemo(() => getPredictionOption(prediction), [prediction]);

  // Track visited phases once unlocked
  useEffect(() => {
    if (isLocked) return;
    setVisitedPhases((prev) =>
      prev.includes(water.phase.id) ? prev : [...prev, water.phase.id],
    );
  }, [water.phase.id, isLocked]);

  useEffect(() => {
    if (!isPlaying || isLocked) return;

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      setHeatQ((prev) => {
        const delta = BASE_RATE_Q_PER_SEC * speed * dt * (direction === 'heat' ? 1 : -1);
        const next = clampQ(prev + delta);
        if (next === Q_MAX || next === Q_MIN) {
          setIsPlaying(false);
        }
        return next;
      });

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, direction, speed, isLocked]);

  const handleConfirmPrediction = useCallback((id: PredictionId) => {
    setPrediction(id);
    setVisitedPhases(['solid']);
  }, []);

  const handleManualChangeQ = useCallback(
    (nextQ: number) => {
      if (isLocked) return;
      setIsPlaying(false);
      setHeatQ(clampQ(nextQ));
    },
    [isLocked],
  );

  const handleJumpToPhase = useCallback(
    (jumpQ: number) => {
      if (isLocked) return;
      setIsPlaying(false);
      setHeatQ(jumpQ);
    },
    [isLocked],
  );

  const handleToggleHeatPlay = useCallback(() => {
    if (isLocked) return;
    setIsPlaying((prevPlaying) => {
      if (prevPlaying && direction === 'heat') {
        return false;
      }
      setDirection('heat');
      setHeatQ((prevQ) => (prevQ >= Q_MAX - 0.1 ? Q_MIN : prevQ));
      return true;
    });
  }, [direction, isLocked]);

  const handleToggleCoolPlay = useCallback(() => {
    if (isLocked) return;
    setIsPlaying((prevPlaying) => {
      if (prevPlaying && direction === 'cool') {
        return false;
      }
      setDirection('cool');
      setHeatQ((prevQ) => (prevQ <= Q_MIN + 0.1 ? Q_MAX : prevQ));
      return true;
    });
  }, [direction, isLocked]);

  const handleResetSimulation = useCallback(() => {
    if (isLocked) return;
    setIsPlaying(false);
    setDirection('heat');
    setSpeed(1);
    setHeatQ(0);
    setShowBonds(true);
    setShowVectors(true);
    setShowMacroEffects(true);
  }, [isLocked]);

  const handleAnswerQuiz = useCallback((questionId: string, optionId: string) => {
    setQuizAnswers((prev) => (prev[questionId] ? prev : { ...prev, [questionId]: optionId }));
  }, []);

  const handleRestartActivity = useCallback(() => {
    setIsPlaying(false);
    setDirection('heat');
    setSpeed(1);
    setHeatQ(0);
    setShowBonds(true);
    setShowVectors(true);
    setShowMacroEffects(true);
    setRevealFullCurve(false);
    setPrediction(null);
    setVisitedPhases(['solid']);
    setQuizAnswers({});
    setActiveModal('none');
  }, []);

  const vesselFooterAction = !isLocked ? (
    allQuizAnswered ? (
      <button
        type="button"
        onClick={() => {
          setIsPlaying(false);
          setActiveModal('report');
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0284C7] text-white hover:bg-[#0369A1] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
        비교 보고서 보기
      </button>
    ) : (
      <button
        type="button"
        onClick={() => {
          setIsPlaying(false);
          setActiveModal('quiz');
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#0F172A] text-white hover:bg-[#1E293B] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <ClipboardCheck className="w-3.5 h-3.5" aria-hidden="true" />
        확인 문제 ({answeredCount}/{QUIZ_QUESTIONS.length})
      </button>
    )
  ) : (
    <span className="text-[11px] text-[#64748B] whitespace-nowrap">
      예상 선택 후 조작 가능
    </span>
  );

  return (
    <div className="min-h-screen lg:h-dvh flex flex-col bg-[#F8FAFC] text-[#0F172A] lg:overflow-hidden">
      {/* Three-Zone Single-Row Top Bar (preserved intact) */}
      <header className="h-14 shrink-0 bg-white border-b border-[#E2E8F0] px-5 lg:px-7 flex items-center justify-between gap-6">
        <span className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          물의 상태 변화
        </span>

        <nav
          aria-label="상태 구간 바로가기"
          className="hidden md:flex items-center gap-5 lg:gap-7 overflow-x-auto"
        >
          {PHASES.map((phase) => {
            const isActive = water.phase.id === phase.id;
            return (
              <button
                key={phase.id}
                type="button"
                disabled={isLocked}
                onClick={() => handleJumpToPhase(phase.jumpQ)}
                className={`relative h-14 px-1 text-sm whitespace-nowrap shrink-0 transition-colors ${
                  isLocked
                    ? 'cursor-not-allowed text-[#94A3B8]'
                    : isActive
                      ? 'font-bold text-[#0F172A] cursor-pointer'
                      : 'font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer'
                }`}
              >
                {phase.shortLabel}
                {isActive && (
                  <span
                    className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-t-full"
                    style={{ backgroundColor: phase.color }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          disabled={isLocked}
          onClick={handleResetSimulation}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isLocked
              ? 'text-[#94A3B8] bg-[#F1F5F9] cursor-not-allowed'
              : 'text-[#0F172A] bg-[#F1F5F9] hover:bg-[#E2E8F0] cursor-pointer'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          처음으로
        </button>
      </header>

      {/* Mobile Phase Quick Jump Row (only below md) */}
      <div className="flex md:hidden items-center gap-1 px-4 py-2 bg-white border-b border-[#E2E8F0] overflow-x-auto">
        {PHASES.map((phase) => {
          const isActive = water.phase.id === phase.id;
          return (
            <button
              key={phase.id}
              type="button"
              disabled={isLocked}
              onClick={() => handleJumpToPhase(phase.jumpQ)}
              className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap shrink-0 transition-colors ${
                isLocked
                  ? 'text-[#94A3B8] bg-[#F1F5F9] cursor-not-allowed'
                  : isActive
                    ? 'font-bold text-white cursor-pointer'
                    : 'font-medium text-[#475569] bg-[#F1F5F9] cursor-pointer'
              }`}
              style={!isLocked && isActive ? { backgroundColor: phase.color } : undefined}
            >
              {phase.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Single-Screen Classroom Workspace (preserved intact) */}
      <main
        aria-disabled={isLocked}
        className="flex-1 min-h-0 p-4 lg:p-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1.28fr)_minmax(390px,1fr)] gap-4 lg:gap-5 max-w-[1600px] w-full mx-auto"
      >
        <ParticleVessel
          water={water}
          isPlaying={isPlaying}
          direction={direction}
          showBonds={showBonds}
          showVectors={showVectors}
          showMacroEffects={showMacroEffects}
          locked={isLocked}
          footerAction={vesselFooterAction}
          onToggleBonds={() => setShowBonds((v) => !v)}
          onToggleVectors={() => setShowVectors((v) => !v)}
          onToggleMacroEffects={() => setShowMacroEffects((v) => !v)}
        />

        <div className="flex flex-col min-h-0 gap-4">
          <HeatingCurve
            water={water}
            revealFullCurve={revealFullCurve}
            locked={isLocked}
            onToggleReveal={() => setRevealFullCurve((v) => !v)}
            onChangeQ={handleManualChangeQ}
          />

          <HeatControlDeck
            water={water}
            isPlaying={isPlaying}
            direction={direction}
            speed={speed}
            locked={isLocked}
            predictionLabel={predictionOption?.shortLabel}
            onChangeQ={handleManualChangeQ}
            onToggleHeatPlay={handleToggleHeatPlay}
            onToggleCoolPlay={handleToggleCoolPlay}
            onChangeSpeed={setSpeed}
          />
        </div>
      </main>

      {/* Step 1: Prediction lock overlay shown until a prediction is selected */}
      {isLocked && <PredictionOverlay onConfirm={handleConfirmPrediction} />}

      {/* Step 3: 3 Formative Check Questions with immediate explanations */}
      {!isLocked && activeModal === 'quiz' && (
        <QuizModal
          answers={quizAnswers}
          onAnswer={handleAnswerQuiz}
          onClose={() => setActiveModal('none')}
          onOpenReport={() => setActiveModal('report')}
        />
      )}

      {/* Step 4: Prediction vs Actual Result Comparison Report */}
      {!isLocked && activeModal === 'report' && (
        <ReportModal
          prediction={prediction}
          visitedPhases={visitedPhases}
          answers={quizAnswers}
          onClose={() => setActiveModal('none')}
          onOpenQuiz={() => setActiveModal('quiz')}
          onRestartActivity={handleRestartActivity}
        />
      )}
    </div>
  );
}
