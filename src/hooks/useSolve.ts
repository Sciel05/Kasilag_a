import { useState, useEffect, useCallback, useRef } from 'react';
import { ReworkReasonCategory, Template, TemplateStep } from '../types';
import { solveService, StepCheckResult } from '../services/solveService';
import { practiceService } from '../services/practiceService';
import { localStore } from '../services/localStore';

const SOLVE_DRAFTS_KEY = 'solve_drafts_v1';

interface SavedSolveDraft {
  currentStepOrder: number;
  completedSteps: Array<{
    stepOrder: number;
    value: number;
    unit: string;
    hintsUsed: number;
    selfCheck?: boolean;
    revealed?: boolean;
    videoAssisted?: boolean;
  }>;
  draftTextByStep: Record<number, string>;
  draftUnitByStep: Record<number, string>;
  prePromptAnswers?: Record<string, string>;
  revealedHints: Record<number, number>;
  revealedSteps: Record<number, boolean>;
  videoAssistedSteps?: Record<number, boolean>;
  attemptCountByStep?: Record<number, number>;
  elapsedSeconds?: number;
  assistanceUnlocked?: boolean;
  showFullSolution: boolean;
  isCompleted: boolean;
}

function getAllDrafts(): Record<string, SavedSolveDraft> {
  return localStore.getJson<Record<string, SavedSolveDraft>>(SOLVE_DRAFTS_KEY, {});
}

function saveDraftForTemplate(templateId: string, draft: SavedSolveDraft) {
  const all = getAllDrafts();
  localStore.setJson(SOLVE_DRAFTS_KEY, { ...all, [templateId]: draft });
}

function clearDraftForTemplate(templateId: string) {
  const all = getAllDrafts();
  delete all[templateId];
  localStore.setJson(SOLVE_DRAFTS_KEY, all);
}

export function useSolve(templateId: string = 'torsion_hollow') {
  const [template, setTemplate] = useState<Template | null>(null);
  const [currentStepOrder, setCurrentStepOrder] = useState<number>(1);
  const [userAnswers, setUserAnswers] = useState<Record<number, { value: number; unit: string }>>({});
  const [completedSteps, setCompletedSteps] = useState<
    Array<{ step: TemplateStep; value: number; unit: string; hintsUsed: number; selfCheck?: boolean; revealed?: boolean; videoAssisted?: boolean }>
  >([]);
  const [draftTextByStep, setDraftTextByStep] = useState<Record<number, string>>({});
  const [draftUnitByStep, setDraftUnitByStep] = useState<Record<number, string>>({});
  const [prePromptAnswers, setPrePromptAnswers] = useState<Record<string, string>>({});
  const [revealedHints, setRevealedHints] = useState<Record<number, number>>({});
  const [revealedSteps, setRevealedSteps] = useState<Record<number, boolean>>({});
  const [videoAssistedSteps, setVideoAssistedSteps] = useState<Record<number, boolean>>({});
  const [attemptCountByStep, setAttemptCountByStep] = useState<Record<number, number>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [assistanceUnlocked, setAssistanceUnlocked] = useState<boolean>(false);
  const [showFullSolution, setShowFullSolution] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<StepCheckResult | null>(null);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [checking, setChecking] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const wasUnseenRef = useRef<boolean>(false);
  const stepStartSecRef = useRef<number>(0);

  const loadTemplate = useCallback(async (forceReset: boolean = false) => {
    try {
      setLoading(true);
      setError(null);
      const data = await solveService.getTemplateById(templateId);
      if (!data) {
        throw new Error(`Template not found: ${templateId}`);
      }
      wasUnseenRef.current = !practiceService.hasAttemptedProblem(data.id);
      setTemplate(data);

      const saved = !forceReset ? getAllDrafts()[templateId] : undefined;
      if (saved) {
        setCurrentStepOrder(saved.currentStepOrder || 1);
        const restoredCompleted = (saved.completedSteps || [])
          .map((item) => {
            const st = data.steps.find((s) => s.order === item.stepOrder);
            return st
              ? {
                  step: st,
                  value: item.value,
                  unit: item.unit,
                  hintsUsed: item.hintsUsed,
                  selfCheck: item.selfCheck,
                  revealed: item.revealed,
                  videoAssisted: item.videoAssisted,
                }
              : null;
          })
          .filter(Boolean) as Array<{
          step: TemplateStep;
          value: number;
          unit: string;
          hintsUsed: number;
          selfCheck?: boolean;
          revealed?: boolean;
          videoAssisted?: boolean;
        }>;
        setCompletedSteps(restoredCompleted);
        setDraftTextByStep(saved.draftTextByStep || {});
        setDraftUnitByStep(saved.draftUnitByStep || {});
        setPrePromptAnswers(saved.prePromptAnswers || {});
        setRevealedHints(saved.revealedHints || {});
        setRevealedSteps(saved.revealedSteps || {});
        setVideoAssistedSteps(saved.videoAssistedSteps || {});
        setAttemptCountByStep(saved.attemptCountByStep || {});
        setElapsedSeconds(saved.elapsedSeconds || 0);
        stepStartSecRef.current = saved.elapsedSeconds || 0;
        setAssistanceUnlocked(Boolean(saved.assistanceUnlocked));
        setShowFullSolution(Boolean(saved.showFullSolution));
        setIsCompleted(Boolean(saved.isCompleted));
      } else {
        setCurrentStepOrder(1);
        setCompletedSteps([]);
        setDraftTextByStep({});
        setDraftUnitByStep({});
        setPrePromptAnswers({});
        setRevealedHints({});
        setRevealedSteps({});
        setVideoAssistedSteps({});
        setAttemptCountByStep({});
        setElapsedSeconds(0);
        stepStartSecRef.current = 0;
        setAssistanceUnlocked(data.learningStage !== 'independent');
        setShowFullSolution(false);
        setIsCompleted(false);
      }
      setFeedback(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to load problem');
    } finally {
      setLoading(false);
    }
  }, [templateId]);

  useEffect(() => {
    loadTemplate(false);
  }, [loadTemplate]);

  // Persist unfinished answers & progress automatically
  useEffect(() => {
    if (!template || loading) return;
    saveDraftForTemplate(template.id, {
      currentStepOrder,
      completedSteps: completedSteps.map((cs) => ({
        stepOrder: cs.step.order,
        value: cs.value,
        unit: cs.unit,
        hintsUsed: cs.hintsUsed,
        selfCheck: cs.selfCheck,
        revealed: cs.revealed,
        videoAssisted: cs.videoAssisted,
      })),
      draftTextByStep,
      draftUnitByStep,
      prePromptAnswers,
      revealedHints,
      revealedSteps,
      videoAssistedSteps,
      attemptCountByStep,
      elapsedSeconds,
      assistanceUnlocked,
      showFullSolution,
      isCompleted,
    });
  }, [
    template,
    loading,
    currentStepOrder,
    completedSteps,
    draftTextByStep,
    draftUnitByStep,
    prePromptAnswers,
    revealedHints,
    revealedSteps,
    videoAssistedSteps,
    attemptCountByStep,
    elapsedSeconds,
    assistanceUnlocked,
    showFullSolution,
    isCompleted,
  ]);

  const currentStep = template?.steps.find((s) => s.order === currentStepOrder) || null;
  const currentStepHintsRevealed = revealedHints[currentStepOrder] || 0;

  const setStepDraft = useCallback((stepOrder: number, text?: string, unit?: string) => {
    if (text !== undefined) {
      setDraftTextByStep((prev) => ({ ...prev, [stepOrder]: text }));
    }
    if (unit !== undefined) {
      setDraftUnitByStep((prev) => ({ ...prev, [stepOrder]: unit }));
    }
  }, []);

  const setPrePromptAnswer = useCallback((stepOrder: number, promptId: string, text: string) => {
    const key = `${stepOrder}-${promptId}`;
    setPrePromptAnswers((prev) => ({ ...prev, [key]: text }));
  }, []);

  const markVideoAssisted = useCallback((stepOrder: number) => {
    setVideoAssistedSteps((prev) => ({ ...prev, [stepOrder]: true }));
  }, []);

  const unlockAssistance = useCallback(() => {
    setAssistanceUnlocked(true);
  }, []);

  const revealNextHint = useCallback(() => {
    if (!currentStep) return;
    const maxHints = currentStep.hints.length;
    setRevealedHints((prev) => {
      const current = prev[currentStepOrder] || 0;
      if (current < maxHints) {
        return { ...prev, [currentStepOrder]: current + 1 };
      }
      return prev;
    });
  }, [currentStep, currentStepOrder]);

  const revealCurrentStepSolution = useCallback(() => {
    if (!currentStep) return;
    setRevealedSteps((prev) => ({ ...prev, [currentStep.order]: true }));
  }, [currentStep]);

  const toggleFullSolution = useCallback(() => {
    setShowFullSolution((prev) => !prev);
  }, []);

  const advanceStep = useCallback(
    (step: TemplateStep, value: number, unit: string, hintsCount: number, meta?: { selfCheck?: boolean; revealed?: boolean; videoAssisted?: boolean }) => {
      setCompletedSteps((prev) => [
        ...prev.filter((c) => c.step.order !== step.order),
        { step, value, unit, hintsUsed: hintsCount, selfCheck: meta?.selfCheck, revealed: meta?.revealed, videoAssisted: meta?.videoAssisted },
      ]);
      const nextOrder = step.order + 1;
      const nextStep = template?.steps.find((s) => s.order === nextOrder);
      if (nextStep) {
        setCurrentStepOrder(nextOrder);
        setFeedback(null);
      } else {
        setIsCompleted(true);
      }
    },
    [template]
  );

  const continueAfterStepReveal = useCallback(() => {
    if (!currentStep) return;
    const hintsCount = revealedHints[currentStep.order] || 0;
    advanceStep(
      currentStep,
      currentStep.calculatedValue,
      currentStep.answerUnit,
      hintsCount,
      { revealed: true }
    );
  }, [currentStep, revealedHints, advanceStep]);

  const submitSelfCheckStep = useCallback(
    async (passed: boolean) => {
      if (!template || !currentStep) return;
      const hintsCount = revealedHints[currentStep.order] || 0;
      const usedReveal = Boolean(revealedSteps[currentStep.order]);
      const usedVideo = Boolean(videoAssistedSteps[currentStep.order]);
      const isAssisted = hintsCount > 0 || usedReveal || usedVideo || showFullSolution;
      const prevTries = attemptCountByStep[currentStep.order] || 0;
      const isFirstAttempt = prevTries === 0;
      setAttemptCountByStep((prev) => ({ ...prev, [currentStep.order]: prevTries + 1 }));
      practiceService.markProblemAttempted(template.id);

      practiceService.recordPracticeActivity({
        source: 'solve',
        itemId: `${template.id}-step-${currentStep.order}`,
        title: `${template.title} · Step ${currentStep.order}`,
        cluster: template.cluster,
        courseId: template.topic === 'Torsion' || template.topic === 'Axial Stress & Strain' || template.topic === 'Stresses in Beams' ? 'deformable' : template.topic === 'Rigid Body Rotation' ? 'MECH02' : 'structural',
        responseType: 'self-check',
        isCorrect: passed,
        isAssisted,
        hintsUsed: hintsCount,
        usedStepReveal: usedReveal,
        usedVideoHelp: usedVideo,
        isFirstAttempt,
        wasPreviouslyUnseen: wasUnseenRef.current,
        mistakeLabel: passed ? undefined : 'Self-check needs review',
      });
      await practiceService.recordAttemptOutcome(
        `${template.id}-step-${currentStep.order}`,
        'template',
        template.cluster,
        `${template.title} · ${currentStep.prompt}`,
        passed,
        isAssisted,
        passed ? undefined : 'Self-check needs review',
        {
          activityType: 'guided_problem',
          assessmentMode: 'self_assessed',
          linkedTargetId: template.id,
          relatedGuidedId: 'beam_reactions_guided',
          relatedFreshId: 'beam_reactions_independent',
        }
      );
      stepStartSecRef.current = elapsedSeconds;
      advanceStep(currentStep, 0, 'self-check', hintsCount, { selfCheck: true, videoAssisted: usedVideo });
    },
    [template, currentStep, revealedHints, revealedSteps, videoAssistedSteps, showFullSolution, attemptCountByStep, elapsedSeconds, advanceStep]
  );

  const checkAnswer = useCallback(
    async (numericVal: number, unit: string) => {
      if (!template || !currentStep) return;
      try {
        setChecking(true);
        const priorNumbers: Record<number, number> = {};
        Object.entries(userAnswers).forEach(([k, v]) => {
          priorNumbers[Number(k)] = v.value;
        });

        const result = await solveService.checkStepAnswer(
          template.id,
          currentStep.order,
          numericVal,
          unit,
          priorNumbers
        );

        setFeedback(result);
        const hintsCount = revealedHints[currentStep.order] || 0;
        const wasRevealed = Boolean(revealedSteps[currentStep.order]);
        const usedVideo = Boolean(videoAssistedSteps[currentStep.order]);
        const isAssisted = hintsCount > 0 || wasRevealed || usedVideo || showFullSolution;
        const prevTries = attemptCountByStep[currentStep.order] || 0;
        const isFirstAttempt = prevTries === 0;
        const stepDuration = Math.max(1, elapsedSeconds - stepStartSecRef.current);

        setAttemptCountByStep((prev) => ({ ...prev, [currentStep.order]: prevTries + 1 }));
        practiceService.markProblemAttempted(template.id);

        await solveService.logStepAttempt({
          attemptId: `att-${template.id}`,
          stepOrder: currentStep.order,
          answer: numericVal,
          unit,
          isCorrect: result.isCorrect,
          mistakeLabel: result.mistakeLabel,
          hintsUsed: hintsCount,
          tries: prevTries + 1,
          timeMs: stepDuration * 1000,
        });

        practiceService.recordPracticeActivity({
          source: 'solve',
          itemId: `${template.id}-step-${currentStep.order}`,
          title: `${template.title} · Step ${currentStep.order}`,
          cluster: template.cluster,
          courseId:
            template.topic === 'Torsion' || template.topic === 'Axial Stress & Strain' || template.topic === 'Stresses in Beams'
              ? 'deformable'
              : template.topic === 'Rigid Body Rotation'
              ? 'MECH02'
              : 'structural',
          responseType: 'numeric',
          isCorrect: result.isCorrect,
          isAssisted,
          hintsUsed: hintsCount,
          usedStepReveal: wasRevealed,
          usedVideoHelp: usedVideo,
          isFirstAttempt,
          wasPreviouslyUnseen: wasUnseenRef.current,
          durationSeconds: stepDuration,
          mistakeLabel: result.mistakeLabel,
        });

        await practiceService.recordAttemptOutcome(
          `${template.id}-step-${currentStep.order}`,
          'template',
          template.cluster,
          `${template.title} · ${currentStep.prompt}`,
          result.isCorrect,
          isAssisted,
          result.mistakeLabel,
          {
            activityType: 'guided_problem',
            assessmentMode: 'checked',
            linkedTargetId: template.id,
            autoDetectedPattern: result.mistakeLabel,
            relatedGuidedId: 'beam_reactions_guided',
            relatedFreshId: 'beam_reactions_independent',
          }
        );

        if (result.isCorrect) {
          setUserAnswers((prev) => ({
            ...prev,
            [currentStep.order]: { value: numericVal, unit },
          }));
          stepStartSecRef.current = elapsedSeconds;
          advanceStep(currentStep, numericVal, unit, hintsCount, { videoAssisted: usedVideo });
        }
      } catch (err: any) {
        setError(err?.message || 'Error checking answer');
      } finally {
        setChecking(false);
      }
    },
    [template, currentStep, userAnswers, revealedHints, revealedSteps, videoAssistedSteps, showFullSolution, attemptCountByStep, elapsedSeconds, advanceStep]
  );

  const reportErrorReason = useCallback(
    (reason: ReworkReasonCategory) => {
      if (!template || !currentStep) return;
      practiceService.setReworkSelfReportedReason(
        `${template.id}-step-${currentStep.order}`,
        reason
      );
    },
    [template, currentStep]
  );

  const restart = useCallback(() => {
    clearDraftForTemplate(templateId);
    loadTemplate(true);
  }, [templateId, loadTemplate]);

  return {
    template,
    currentStep,
    currentStepOrder,
    totalSteps: template?.steps.length || 0,
    completedSteps,
    draftTextByStep,
    draftUnitByStep,
    setStepDraft,
    prePromptAnswers,
    setPrePromptAnswer,
    elapsedSeconds,
    setElapsedSeconds,
    assistanceUnlocked,
    unlockAssistance,
    videoAssistedSteps,
    markVideoAssisted,
    hintsRevealedCount: currentStepHintsRevealed,
    activeHints: currentStep ? currentStep.hints.slice(0, currentStepHintsRevealed) : [],
    revealNextHint,
    isStepSolutionRevealed: currentStep ? Boolean(revealedSteps[currentStep.order]) : false,
    revealCurrentStepSolution,
    continueAfterStepReveal,
    showFullSolution,
    toggleFullSolution,
    submitSelfCheckStep,
    checkAnswer,
    reportErrorReason,
    feedback,
    clearFeedback: useCallback(() => setFeedback(null), []),
    isCompleted,
    loading,
    checking,
    error,
    restart,
  };
}
