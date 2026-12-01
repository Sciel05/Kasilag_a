import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import { CustomProblemSet, ProblemSetQuestion, ReworkReasonCategory } from '../types';
import { imageAssets } from '../content/imageAssets';
import {
  getSupportedModesForSet,
  shuffleQuestionsKeepingSituations,
} from '../utils/problemSetImport';
import { practiceService } from '../services/practiceService';
import { problemSetService } from '../services/problemSetService';
import {
  practiceTimerService,
  PracticeTimerSnapshot,
} from '../services/practiceTimerService';
import {
  PracticeTimerBar,
  PracticeTimerExpiredModal,
  PracticeTimerPreStartModal,
} from './PracticeTimerUI';
import { BeamDiagram } from './BeamDiagram';
import { ZoomableDiagram } from './ZoomableDiagram';
import { CheckIcon, CloseIcon, LightbulbIcon, AlertCircleIcon } from './Icons';

interface ProblemSetPlayerModalProps {
  visible: boolean;
  problemSet: CustomProblemSet | null;
  previewMode?: boolean;
  onClose: () => void;
  onOpenLinkedSource?: (sourceId: string) => void;
}

const ERROR_REASONS: ReworkReasonCategory[] = [
  'Concept misunderstanding',
  'Wrong equation or assumption',
  'Diagram interpretation',
  'Signs or directions',
  'Units',
  'Algebra or arithmetic',
  'Other or unsure',
];

export const ProblemSetPlayerModal: React.FC<ProblemSetPlayerModalProps> = ({
  visible,
  problemSet,
  previewMode = false,
  onClose,
  onOpenLinkedSource,
}) => {
  const [qIndex, setQIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [shuffleOrder, setShuffleOrder] = useState(false);
  const [activeQuestions, setActiveQuestions] = useState<ProblemSetQuestion[]>([]);
  const [numericInputs, setNumericInputs] = useState<Record<string, string>>({});
  const [choiceInputs, setChoiceInputs] = useState<Record<string, string>>({});
  const [selfInputs, setSelfInputs] = useState<Record<string, string>>({});
  const [scratchNotesByQ, setScratchNotesByQ] = useState<Record<string, string>>({});
  const [showScratchByQ, setShowScratchByQ] = useState<Record<string, boolean>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [hintsShownByQ, setHintsShownByQ] = useState<Record<string, number>>({});
  const [stepsShownByQ, setStepsShownByQ] = useState<Record<string, number>>({});
  const [checkedStatusByQ, setCheckedStatusByQ] = useState<
    Record<string, { checked: boolean; correct: boolean; message: string; reason?: ReworkReasonCategory }>
  >({});
  const [finished, setFinished] = useState(false);

  const [showTimerPicker, setShowTimerPicker] = useState(false);
  const [showQuestionSelector, setShowQuestionSelector] = useState(false);
  const [timerSnap, setTimerSnap] = useState<PracticeTimerSnapshot | null>(null);

  const timerKey = problemSet ? `pset_${problemSet.id}` : 'pset_none';

  useEffect(() => {
    if (visible && problemSet) {
      const allQs = problemSet.questions || [];
      const savedAttempt = !previewMode ? problemSetService.getUnfinishedAttempt(problemSet.id) : null;

      if (savedAttempt && savedAttempt.questionOrderIds.length > 0) {
        const ordered = savedAttempt.questionOrderIds
          .map((id) => allQs.find((q) => q.id === id))
          .filter((q): q is ProblemSetQuestion => Boolean(q));
        setActiveQuestions(ordered.length > 0 ? ordered : allQs);
        setSelectedIds(ordered.length > 0 ? ordered.map((q) => q.id) : allQs.map((q) => q.id));
        setShuffleOrder(Boolean(savedAttempt.shuffled));
        setQIndex(Math.min(savedAttempt.qIndex || 0, Math.max(0, ordered.length - 1)));
        setNumericInputs(savedAttempt.numericInputs || {});
        setChoiceInputs(savedAttempt.choiceInputs || {});
        setSelfInputs(savedAttempt.selfInputs || {});
        setScratchNotesByQ(savedAttempt.scratchNotesByQ || {});
        setFlaggedIds(savedAttempt.flaggedIds || []);
        setHintsShownByQ(savedAttempt.hintsShownByQ || {});
        setStepsShownByQ(savedAttempt.stepsShownByQ || {});
        setCheckedStatusByQ(savedAttempt.checkedStatusByQ || {});
        setFinished(false);
        const existing = practiceTimerService.getSnapshot(`pset_${problemSet.id}`);
        setTimerSnap(existing && !existing.finished ? existing : null);
        setShowTimerPicker(!(existing && !existing.finished));
      } else {
        setActiveQuestions(allQs);
        setSelectedIds(allQs.map((q) => q.id));
        setShuffleOrder(false);
        setQIndex(0);
        setNumericInputs({});
        setChoiceInputs({});
        setSelfInputs({});
        setScratchNotesByQ({});
        setShowScratchByQ({});
        setFlaggedIds([]);
        setHintsShownByQ({});
        setStepsShownByQ({});
        setCheckedStatusByQ({});
        setFinished(false);
        setShowQuestionSelector(false);

        if (previewMode) {
          setShowTimerPicker(false);
          setTimerSnap(null);
        } else {
          const existing = practiceTimerService.getSnapshot(`pset_${problemSet.id}`);
          if (existing && !existing.finished) {
            setTimerSnap(existing);
            setShowTimerPicker(false);
          } else {
            setTimerSnap(null);
            setShowTimerPicker(true);
          }
        }
      }
    }
  }, [visible, problemSet?.id, previewMode]);

  useEffect(() => {
    if (!visible || previewMode || showTimerPicker || finished || !problemSet) return;
    if (activeQuestions.length === 0) return;
    problemSetService.saveUnfinishedAttempt({
      setId: problemSet.id,
      questionOrderIds: activeQuestions.map((q) => q.id),
      qIndex,
      numericInputs,
      choiceInputs,
      selfInputs,
      scratchNotesByQ,
      flaggedIds,
      hintsShownByQ,
      stepsShownByQ,
      checkedStatusByQ,
      shuffled: shuffleOrder,
      updatedAt: new Date().toISOString(),
    });
  }, [
    visible,
    previewMode,
    showTimerPicker,
    finished,
    problemSet?.id,
    activeQuestions,
    qIndex,
    numericInputs,
    choiceInputs,
    selfInputs,
    scratchNotesByQ,
    flaggedIds,
    hintsShownByQ,
    stepsShownByQ,
    checkedStatusByQ,
    shuffleOrder,
  ]);

  useEffect(() => {
    if (!visible || previewMode || showTimerPicker || finished || !problemSet) return;
    setTimerSnap(practiceTimerService.getSnapshot(timerKey));
    const id = setInterval(() => {
      setTimerSnap(practiceTimerService.getSnapshot(timerKey));
    }, 500);
    return () => clearInterval(id);
  }, [visible, previewMode, showTimerPicker, finished, problemSet?.id, timerKey]);

  const supported = useMemo(
    () => (problemSet ? getSupportedModesForSet(problemSet.questions) : null),
    [problemSet]
  );

  const allQuestions = problemSet?.questions || [];
  const questions = activeQuestions.length > 0 ? activeQuestions : allQuestions;

  const retrySubsetIds = useMemo(() => {
    const set = new Set<string>();
    questions.forEach((q) => {
      const st = checkedStatusByQ[q.id];
      if ((st && !st.correct) || flaggedIds.includes(q.id)) {
        set.add(q.id);
      }
    });
    return Array.from(set);
  }, [questions, checkedStatusByQ, flaggedIds]);

  if (!visible || !problemSet) return null;

  const currentQ: ProblemSetQuestion | undefined = questions[qIndex];

  const renderDiagram = (q: ProblemSetQuestion) => {
    const assetSrc = q.diagramAssetKey
      ? imageAssets[q.diagramAssetKey as keyof typeof imageAssets]
      : undefined;

    if (!q.diagramSpec && !assetSrc && !q.diagramDataUrl && !q.diagramDescription) {
      return null;
    }

    return (
      <View style={{ gap: 8 }}>
        {q.diagramSpec?.type === 'pin-roller-beam' && q.diagramSpec.loads?.[0] && (
          <View style={styles.diagramCard}>
            <ZoomableDiagram title={problemSet.title} caption={q.diagramDescription}>
              <BeamDiagram
                distance={q.diagramSpec.loads[0].xM}
                load={q.diagramSpec.loads[0].magnitudeKN}
              />
            </ZoomableDiagram>
          </View>
        )}

        {(assetSrc || q.diagramDataUrl) && (
          <View style={styles.diagramCard}>
            <ZoomableDiagram title={problemSet.title} caption={q.diagramDescription}>
              <Image
                source={assetSrc || { uri: q.diagramDataUrl! }}
                accessibilityLabel={q.diagramDescription || 'Question diagram'}
                resizeMode="contain"
                style={styles.diagramImg}
              />
            </ZoomableDiagram>
          </View>
        )}

        {!!q.diagramDescription && (
          <Text style={styles.diagramDesc}>Diagram: {q.diagramDescription}</Text>
        )}
      </View>
    );
  };

  const handleCheckCurrent = async () => {
    if (!currentQ) return;
    const hintsUsed = hintsShownByQ[currentQ.id] || 0;
    const revealedStepsCount = stepsShownByQ[currentQ.id] || 0;
    const isAssisted = hintsUsed > 0 || revealedStepsCount > 0;
    const snap = !previewMode ? practiceTimerService.getSnapshot(timerKey) : null;

    if (currentQ.answerType === 'numeric') {
      const raw = (numericInputs[currentQ.id] || '').trim();
      const val = Number(raw);
      if (!raw || !Number.isFinite(val)) {
        setCheckedStatusByQ((prev) => ({
          ...prev,
          [currentQ.id]: {
            checked: false,
            correct: false,
            message: 'Enter a valid finite number before checking.',
          },
        }));
        return;
      }
      const expected = currentQ.correctNumeric ?? 0;
      const tol = currentQ.tolerance ?? 0.01;
      const correct = Math.abs(val - expected) <= tol;
      setCheckedStatusByQ((prev) => ({
        ...prev,
        [currentQ.id]: {
          checked: true,
          correct,
          message: correct
            ? `Correct! (${expected}${currentQ.unit ? ' ' + currentQ.unit : ''} ± ${tol})`
            : `Expected ${expected}${currentQ.unit ? ' ' + currentQ.unit : ''} (±${tol}). Review the steps or hints below.`,
        },
      }));
      if (correct && currentQ.solutionSteps.length > 0) {
        setStepsShownByQ((prev) => ({
          ...prev,
          [currentQ.id]: currentQ.solutionSteps.length,
        }));
      }

      if (!previewMode) {
        const wasUnseen = !practiceService.hasAttemptedProblem(currentQ.id);
        practiceService.markProblemAttempted(currentQ.id);
        practiceService.recordPracticeActivity({
          source: 'content',
          itemId: currentQ.id,
          title: `${problemSet.title} · Q${qIndex + 1}`,
          cluster: problemSet.cluster,
          courseId: problemSet.courseId,
          responseType: 'numeric',
          isCorrect: correct,
          isAssisted,
          hintsUsed,
          usedStepReveal: revealedStepsCount > 0,
          isFirstAttempt: wasUnseen,
          wasPreviouslyUnseen: wasUnseen,
          selectedDurationSeconds: snap?.selectedDurationSeconds,
          activeTimeSpentSeconds: snap?.activeTimeSpentSeconds,
          extraTimeAddedSeconds: snap?.extraTimeAddedSeconds,
          mistakeLabel: correct ? undefined : 'Numeric answer outside tolerance',
        });
        await practiceService.recordAttemptOutcome(
          currentQ.id,
          'template',
          problemSet.cluster,
          `${problemSet.title} · Q${qIndex + 1}`,
          correct,
          isAssisted,
          correct ? undefined : 'Numeric answer outside tolerance',
          {
            activityType: 'problem_set',
            assessmentMode: 'checked',
            linkedTargetId: problemSet.id,
          }
        );
      }
      return;
    }

    if (currentQ.answerType === 'multiple_choice') {
      const picked = choiceInputs[currentQ.id];
      if (!picked) {
        setCheckedStatusByQ((prev) => ({
          ...prev,
          [currentQ.id]: {
            checked: false,
            correct: false,
            message: 'Select an option before checking.',
          },
        }));
        return;
      }
      const correct = picked === currentQ.correctChoiceLabel;
      setCheckedStatusByQ((prev) => ({
        ...prev,
        [currentQ.id]: {
          checked: true,
          correct,
          message: correct
            ? `Correct choice (${picked}).`
            : `Not quite. Correct choice is ${currentQ.correctChoiceLabel}.`,
        },
      }));

      if (!previewMode) {
        const wasUnseen = !practiceService.hasAttemptedProblem(currentQ.id);
        practiceService.markProblemAttempted(currentQ.id);
        practiceService.recordPracticeActivity({
          source: 'content',
          itemId: currentQ.id,
          title: `${problemSet.title} · Q${qIndex + 1}`,
          cluster: problemSet.cluster,
          courseId: problemSet.courseId,
          responseType: 'mcq',
          isCorrect: correct,
          isAssisted,
          hintsUsed,
          usedStepReveal: revealedStepsCount > 0,
          isFirstAttempt: wasUnseen,
          wasPreviouslyUnseen: wasUnseen,
          selectedDurationSeconds: snap?.selectedDurationSeconds,
          activeTimeSpentSeconds: snap?.activeTimeSpentSeconds,
          extraTimeAddedSeconds: snap?.extraTimeAddedSeconds,
          mistakeLabel: correct ? undefined : 'Multiple-choice error',
        });
        await practiceService.recordAttemptOutcome(
          currentQ.id,
          'situation',
          problemSet.cluster,
          `${problemSet.title} · Q${qIndex + 1}`,
          correct,
          isAssisted,
          correct ? undefined : 'Multiple-choice error',
          {
            activityType: 'problem_set',
            assessmentMode: 'checked',
            linkedTargetId: problemSet.id,
          }
        );
      }
    }
  };

  const handleSelfCheck = async (passed: boolean) => {
    if (!currentQ) return;
    const hintsUsed = hintsShownByQ[currentQ.id] || 0;
    const revealedStepsCount = stepsShownByQ[currentQ.id] || 0;
    const isAssisted = hintsUsed > 0 || revealedStepsCount > 0;
    const snap = !previewMode ? practiceTimerService.getSnapshot(timerKey) : null;

    setCheckedStatusByQ((prev) => ({
      ...prev,
      [currentQ.id]: {
        checked: true,
        correct: passed,
        message: passed
          ? 'Self-checked as Got it right (kept separate from checked numeric accuracy).'
          : 'Marked Needs review (added to Rework queue).',
      },
    }));

    if (!previewMode) {
      const wasUnseen = !practiceService.hasAttemptedProblem(currentQ.id);
      practiceService.markProblemAttempted(currentQ.id);
      practiceService.recordPracticeActivity({
        source: 'content',
        itemId: currentQ.id,
        title: `${problemSet.title} · Q${qIndex + 1}`,
        cluster: problemSet.cluster,
        courseId: problemSet.courseId,
        responseType: 'self-check',
        isCorrect: passed,
        isAssisted,
        hintsUsed,
        usedStepReveal: revealedStepsCount > 0,
        isFirstAttempt: wasUnseen,
        wasPreviouslyUnseen: wasUnseen,
        selectedDurationSeconds: snap?.selectedDurationSeconds,
        activeTimeSpentSeconds: snap?.activeTimeSpentSeconds,
        extraTimeAddedSeconds: snap?.extraTimeAddedSeconds,
        mistakeLabel: passed ? undefined : 'Self-check needs review',
      });
      await practiceService.recordAttemptOutcome(
        currentQ.id,
        'template',
        problemSet.cluster,
        `${problemSet.title} · Q${qIndex + 1}`,
        passed,
        isAssisted,
        passed ? undefined : 'Self-check needs review',
        {
          activityType: 'problem_set',
          assessmentMode: 'self_assessed',
          linkedTargetId: problemSet.id,
        }
      );
    }
  };

  const handleFinishSet = () => {
    if (!previewMode) {
      setTimerSnap(practiceTimerService.finishTimer(timerKey));
      problemSetService.clearUnfinishedAttempt(problemSet.id);
    }
    setFinished(true);
  };

  const handleRetryMissedOrFlagged = () => {
    if (retrySubsetIds.length === 0) return;
    const subset = allQuestions.filter((q) => retrySubsetIds.includes(q.id));
    setActiveQuestions(subset.length > 0 ? subset : allQuestions);
    setQIndex(0);
    setFinished(false);
    const nextChecked = { ...checkedStatusByQ };
    retrySubsetIds.forEach((id) => delete nextChecked[id]);
    setCheckedStatusByQ(nextChecked);
    setShowTimerPicker(true);
  };

  const handleToggleFlag = (qId: string) => {
    setFlaggedIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  const qStatus = currentQ ? checkedStatusByQ[currentQ.id] : undefined;
  const shownHints = currentQ ? hintsShownByQ[currentQ.id] || 0 : 0;
  const shownSteps = currentQ ? stepsShownByQ[currentQ.id] || 0 : 0;
  const isFlagged = currentQ ? flaggedIds.includes(currentQ.id) : false;
  const scratchVisible = currentQ ? Boolean(showScratchByQ[currentQ.id]) : false;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close problem set">
            <CloseIcon color={colors.ink} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>
              {previewMode ? 'STUDENT PREVIEW · UNSAVED OR DRAFT' : `${problemSet.cluster} · ${problemSet.topic.toUpperCase()}`}
            </Text>
            <Text style={styles.title} numberOfLines={1}>
              {problemSet.title}
            </Text>
          </View>
          {!previewMode && !finished && (
            <>
              <TouchableOpacity
                style={styles.saveExitChip}
                onPress={onClose}
                accessibilityLabel="Save and exit attempt"
              >
                <Text style={styles.saveExitChipText}>Save &amp; Exit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.timerEditChip} onPress={() => setShowTimerPicker(true)}>
                <Text style={styles.timerEditChipText}>Timer</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {!previewMode && !finished && (
          <PracticeTimerBar
            snapshot={timerSnap}
            allowPauseResume
            onPauseToggle={() => {
              if (!timerSnap) return;
              setTimerSnap(
                timerSnap.isPaused
                  ? practiceTimerService.resumeTimer(timerKey)
                  : practiceTimerService.pauseTimer(timerKey)
              );
            }}
          />
        )}

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {supported && (
            <View style={styles.modesBanner}>
              <Text style={styles.modesBannerText}>
                Supported modes: {supported.modes.join(' · ')}
              </Text>
              {(problemSet.sourceMaterialTitle || problemSet.linkedSourceId) && (
                <View style={styles.sourceRow}>
                  <Text style={styles.sourceRefText}>
                    Source: {problemSet.sourceMaterialTitle || 'Linked file'}
                  </Text>
                  {problemSet.linkedSourceId && onOpenLinkedSource && (
                    <TouchableOpacity onPress={() => onOpenLinkedSource(problemSet.linkedSourceId!)}>
                      <Text style={styles.sourceLinkText}>Open source file</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
              {(problemSet.answerKeyMaterialTitle || problemSet.linkedAnswerKeySourceId) && (
                <View style={styles.sourceRow}>
                  <Text style={styles.sourceRefText}>
                    Answer key: {problemSet.answerKeyMaterialTitle || 'Linked key'}
                  </Text>
                  {problemSet.linkedAnswerKeySourceId && onOpenLinkedSource && (
                    <TouchableOpacity onPress={() => onOpenLinkedSource(problemSet.linkedAnswerKeySourceId!)}>
                      <Text style={styles.sourceLinkText}>Open answer key</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>
          )}

          {finished ? (
            <View style={styles.finishCard}>
              <View style={styles.finishCircle}>
                <CheckIcon color="#FFFFFF" size={28} strokeWidth={3} />
              </View>
              <Text style={styles.finishTitle}>Problem Set Complete</Text>
              <Text style={styles.finishMeta}>
                Answered {Object.values(checkedStatusByQ).filter((v) => v.checked).length} of {questions.length} questions
                {flaggedIds.length > 0 ? ` · ${flaggedIds.length} flagged` : ''}.
                {timerSnap
                  ? ` Active time: ${practiceTimerService.formatDuration(
                      timerSnap.activeTimeSpentSeconds
                    )}${
                      timerSnap.extraTimeAddedSeconds > 0
                        ? ` (+${Math.round(timerSnap.extraTimeAddedSeconds / 60)}m extra time)`
                        : ''
                    }`
                  : ''}
              </Text>
              {retrySubsetIds.length > 0 && (
                <TouchableOpacity
                  style={styles.retrySubsetBtn}
                  onPress={handleRetryMissedOrFlagged}
                >
                  <Text style={styles.retrySubsetBtnText}>
                    Retry {retrySubsetIds.length} missed / flagged / review Q{retrySubsetIds.length === 1 ? '' : 's'}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.primaryBtnFull} onPress={onClose}>
                <Text style={styles.primaryBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          ) : currentQ ? (
            <View style={{ gap: 12 }}>
              {currentQ.situationGroupId && (
                <View style={styles.situationBanner}>
                  <Text style={styles.situationBannerLabel}>
                    {currentQ.situationTitle || 'SHARED SITUATION'}
                  </Text>
                  {!!currentQ.situationPrompt && (
                    <Text style={styles.situationBannerText}>{currentQ.situationPrompt}</Text>
                  )}
                </View>
              )}

              <View style={styles.card}>
                <View style={styles.qMetaRow}>
                  <Text style={styles.qCounter}>
                    QUESTION {currentQ.questionNumberLabel || qIndex + 1} ({qIndex + 1} OF {questions.length})
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <TouchableOpacity
                      style={[styles.flagPill, isFlagged && styles.flagPillActive]}
                      onPress={() => handleToggleFlag(currentQ.id)}
                    >
                      <Text style={[styles.flagPillText, isFlagged && styles.flagPillTextActive]}>
                        {isFlagged ? '★ Flagged' : '☆ Flag'}
                      </Text>
                    </TouchableOpacity>
                    <View style={styles.typePill}>
                      <Text style={styles.typePillText}>
                        {currentQ.answerType === 'numeric'
                          ? 'Numeric'
                          : currentQ.answerType === 'multiple_choice'
                          ? 'Multiple choice'
                          : 'Self-check'}
                      </Text>
                    </View>
                  </View>
                </View>

                <Text style={styles.statementText}>{currentQ.statement}</Text>
                {!!currentQ.givenValues && (
                  <View style={styles.givenBox}>
                    <Text style={styles.givenText}>Given: {currentQ.givenValues}</Text>
                  </View>
                )}

                {renderDiagram(currentQ)}

                <TouchableOpacity
                  style={styles.scratchToggleBtn}
                  onPress={() =>
                    setShowScratchByQ((prev) => ({
                      ...prev,
                      [currentQ.id]: !prev[currentQ.id],
                    }))
                  }
                >
                  <Text style={styles.scratchToggleText}>
                    {scratchVisible ? 'Hide scratch work' : 'Open scratch work'}
                  </Text>
                </TouchableOpacity>

                {scratchVisible && (
                  <TextInput
                    style={[styles.numericInput, { minHeight: 68, textAlignVertical: 'top' }]}
                    multiline
                    value={scratchNotesByQ[currentQ.id] || ''}
                    onChangeText={(txt) =>
                      setScratchNotesByQ((prev) => ({ ...prev, [currentQ.id]: txt }))
                    }
                    placeholder="Scratch equations, FBD balance notes, or rough math (saved with attempt)..."
                    placeholderTextColor={colors.muted}
                  />
                )}
              </View>

              {/* Answer Input Card */}
              <View style={styles.card}>
                {currentQ.answerType === 'numeric' && (
                  <View style={{ gap: 10 }}>
                    <View style={styles.numericRow}>
                      <TextInput
                        style={styles.numericInput}
                        keyboardType="numeric"
                        value={numericInputs[currentQ.id] || ''}
                        onChangeText={(t) =>
                          setNumericInputs((prev) => ({ ...prev, [currentQ.id]: t }))
                        }
                        placeholder="Enter numeric value"
                        placeholderTextColor={colors.muted}
                      />
                      {!!currentQ.unit && (
                        <View style={styles.unitBadge}>
                          <Text style={styles.unitBadgeText}>{currentQ.unit}</Text>
                        </View>
                      )}
                    </View>
                    <TouchableOpacity style={styles.primaryBtn} onPress={handleCheckCurrent}>
                      <Text style={styles.primaryBtnText}>Check answer</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {currentQ.answerType === 'multiple_choice' && (
                  <View style={{ gap: 8 }}>
                    {(currentQ.choices || []).map((c) => {
                      const picked = choiceInputs[currentQ.id] === c.label;
                      return (
                        <TouchableOpacity
                          key={c.label}
                          style={[styles.choiceRow, picked && styles.choiceRowActive]}
                          onPress={() =>
                            setChoiceInputs((prev) => ({ ...prev, [currentQ.id]: c.label }))
                          }
                        >
                          <View style={[styles.choiceLetterBox, picked && styles.choiceLetterBoxActive]}>
                            <Text style={[styles.choiceLetterText, picked && { color: '#FFFFFF' }]}>
                              {c.label}
                            </Text>
                          </View>
                          <Text style={styles.choiceBodyText}>{c.text}</Text>
                        </TouchableOpacity>
                      );
                    })}
                    <TouchableOpacity style={styles.primaryBtn} onPress={handleCheckCurrent}>
                      <Text style={styles.primaryBtnText}>Check choice</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {currentQ.answerType === 'self_check' && (
                  <View style={{ gap: 10 }}>
                    <TextInput
                      style={[styles.numericInput, { minHeight: 74, textAlignVertical: 'top' }]}
                      multiline
                      value={selfInputs[currentQ.id] || ''}
                      onChangeText={(t) =>
                        setSelfInputs((prev) => ({ ...prev, [currentQ.id]: t }))
                      }
                      placeholder="Write your setup/explanation, then reveal solution to self-check..."
                      placeholderTextColor={colors.muted}
                    />
                    {currentQ.expectedSelfCheckAnswer ? (
                      <View style={styles.expectedBox}>
                        <Text style={styles.expectedLabel}>SUPPLIED REFERENCE ANSWER</Text>
                        <Text style={styles.expectedBody}>{currentQ.expectedSelfCheckAnswer}</Text>
                      </View>
                    ) : null}
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        style={[styles.selfBtn, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}
                        onPress={() => handleSelfCheck(true)}
                      >
                        <Text style={[styles.selfBtnText, { color: '#15803D' }]}>Got it right</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.selfBtn, { backgroundColor: colors.pinkSoft, borderColor: colors.pinkAccent }]}
                        onPress={() => handleSelfCheck(false)}
                      >
                        <Text style={[styles.selfBtnText, { color: colors.roseText }]}>Needs review</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {qStatus && (
                  <View
                    style={[
                      styles.feedbackBox,
                      qStatus.correct ? styles.feedbackOk : styles.feedbackErr,
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <AlertCircleIcon
                        size={15}
                        color={qStatus.correct ? '#15803D' : '#B91C1C'}
                      />
                      <Text
                        style={[
                          styles.feedbackText,
                          { color: qStatus.correct ? '#15803D' : '#B91C1C' },
                        ]}
                      >
                        {qStatus.message}
                      </Text>
                    </View>

                    {!qStatus.correct && qStatus.checked && !previewMode && (
                      <View style={styles.reasonWrap}>
                        <Text style={styles.reasonLabel}>Why did this miss? (Optional)</Text>
                        <View style={styles.reasonRow}>
                          {ERROR_REASONS.map((reason) => {
                            const selected = qStatus.reason === reason;
                            return (
                              <TouchableOpacity
                                key={reason}
                                style={[styles.reasonChip, selected && styles.reasonChipActive]}
                                onPress={() => {
                                  practiceService.setReworkSelfReportedReason(currentQ.id, reason);
                                  setCheckedStatusByQ((prev) => ({
                                    ...prev,
                                    [currentQ.id]: { ...prev[currentQ.id], reason },
                                  }));
                                }}
                              >
                                <Text
                                  style={[
                                    styles.reasonChipText,
                                    selected && { color: '#FFFFFF' },
                                  ]}
                                >
                                  {reason}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                    )}
                  </View>
                )}
              </View>

              {/* Hints & Guided Solution Steps */}
              <View style={styles.aidRow}>
                {currentQ.hints.length > 0 && (
                  <TouchableOpacity
                    style={styles.aidBtn}
                    disabled={shownHints >= currentQ.hints.length}
                    onPress={() =>
                      setHintsShownByQ((prev) => ({
                        ...prev,
                        [currentQ.id]: Math.min(currentQ.hints.length, shownHints + 1),
                      }))
                    }
                  >
                    <LightbulbIcon color={colors.roseText} size={14} />
                    <Text style={styles.aidBtnText}>
                      {shownHints >= currentQ.hints.length
                        ? `All hints (${shownHints}/${currentQ.hints.length})`
                        : `Show hint (${shownHints}/${currentQ.hints.length})`}
                    </Text>
                  </TouchableOpacity>
                )}

                {currentQ.solutionSteps.length > 0 && (
                  <TouchableOpacity
                    style={styles.aidBtn}
                    disabled={shownSteps >= currentQ.solutionSteps.length}
                    onPress={() =>
                      setStepsShownByQ((prev) => ({
                        ...prev,
                        [currentQ.id]: Math.min(currentQ.solutionSteps.length, shownSteps + 1),
                      }))
                    }
                  >
                    <Text style={styles.aidBtnText}>
                      {shownSteps >= currentQ.solutionSteps.length
                        ? `All steps (${shownSteps}/${currentQ.solutionSteps.length})`
                        : `Reveal step (${shownSteps}/${currentQ.solutionSteps.length})`}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {shownHints > 0 && (
                <View style={styles.card}>
                  <Text style={styles.subHeading}>HINTS</Text>
                  {currentQ.hints.slice(0, shownHints).map((h, i) => (
                    <Text key={i} style={styles.stepBody}>
                      {i + 1}. {h}
                    </Text>
                  ))}
                </View>
              )}

              {shownSteps > 0 && (
                <View style={styles.card}>
                  <Text style={styles.subHeading}>SOLUTION STEPS</Text>
                  {currentQ.solutionSteps.slice(0, shownSteps).map((st, i) => (
                    <View key={st.id} style={styles.stepBlock}>
                      <Text style={styles.stepTitle}>
                        {i + 1}. {st.title}
                      </Text>
                      {!!st.equation && <Text style={styles.stepEq}>{st.equation}</Text>}
                      {!!st.explanation && <Text style={styles.stepBody}>{st.explanation}</Text>}
                    </View>
                  ))}
                </View>
              )}

              {/* Question Navigation */}
              <View style={styles.navRow}>
                <TouchableOpacity
                  style={[styles.secondaryBtn, qIndex === 0 && { opacity: 0.45 }]}
                  disabled={qIndex === 0}
                  onPress={() => setQIndex((p) => Math.max(0, p - 1))}
                >
                  <Text style={styles.secondaryBtnText}>← Previous</Text>
                </TouchableOpacity>
                {qIndex + 1 < questions.length ? (
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { backgroundColor: colors.pinkSoft }]}
                    onPress={() => setQIndex((p) => p + 1)}
                  >
                    <Text style={[styles.secondaryBtnText, { color: colors.roseText }]}>
                      Next →
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity style={styles.primaryBtnFlex} onPress={handleFinishSet}>
                    <Text style={styles.primaryBtnText}>Finish &amp; Review</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : null}
        </ScrollView>

        {!previewMode && (
          <>
            <PracticeTimerPreStartModal
              visible={showTimerPicker}
              setTitle={problemSet.title}
              subtitle={`${questions.length} question${questions.length === 1 ? '' : 's'} selected · ${supported?.modes.join(', ')}`}
              extraOptionsContent={
                <View style={styles.preStartOptionsWrap}>
                  <View style={styles.preStartOptionsRow}>
                    <TouchableOpacity
                      style={[styles.preStartPill, shuffleOrder && styles.preStartPillActive]}
                      onPress={() => setShuffleOrder((p) => !p)}
                    >
                      <Text
                        style={[
                          styles.preStartPillText,
                          shuffleOrder && styles.preStartPillTextActive,
                        ]}
                      >
                        Shuffle independent Qs: {shuffleOrder ? 'On' : 'Off'}
                      </Text>
                    </TouchableOpacity>
                    {allQuestions.length > 1 && (
                      <TouchableOpacity
                        style={styles.preStartPill}
                        onPress={() => setShowQuestionSelector((p) => !p)}
                      >
                        <Text style={styles.preStartPillText}>
                          Select Qs ({selectedIds.length}/{allQuestions.length})
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {showQuestionSelector && (
                    <View style={styles.qSelectWrap}>
                      {allQuestions.map((qItem, qI) => {
                        const checked = selectedIds.includes(qItem.id);
                        return (
                          <TouchableOpacity
                            key={qItem.id}
                            style={[styles.qSelectChip, checked && styles.qSelectChipActive]}
                            onPress={() => {
                              setSelectedIds((prev) => {
                                if (prev.includes(qItem.id)) {
                                  return prev.length > 1 ? prev.filter((id) => id !== qItem.id) : prev;
                                }
                                return [...prev, qItem.id];
                              });
                            }}
                          >
                            <Text
                              style={[
                                styles.qSelectChipText,
                                checked && styles.qSelectChipTextActive,
                              ]}
                            >
                              Q{qItem.questionNumberLabel || qI + 1}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  )}
                </View>
              }
              onCancel={() => {
                setShowTimerPicker(false);
                if (!timerSnap) {
                  practiceTimerService.startTimer(timerKey, null);
                  setTimerSnap(practiceTimerService.getSnapshot(timerKey));
                }
              }}
              onStart={(mins) => {
                const chosen = allQuestions.filter((q) => selectedIds.includes(q.id));
                const ordered = shuffleOrder
                  ? shuffleQuestionsKeepingSituations(chosen)
                  : chosen;
                setActiveQuestions(ordered);
                setQIndex(0);
                practiceTimerService.startTimer(timerKey, mins);
                setTimerSnap(practiceTimerService.getSnapshot(timerKey));
                setShowTimerPicker(false);
              }}
            />

            <PracticeTimerExpiredModal
              visible={Boolean(!finished && timerSnap?.isExpired)}
              setTitle={problemSet.title}
              activeTimeSpentSeconds={timerSnap?.activeTimeSpentSeconds || 0}
              onContinueUntimed={() => setTimerSnap(practiceTimerService.continueUntimed(timerKey))}
              onAddTime={(mins) => setTimerSnap(practiceTimerService.addExtraTime(timerKey, mins))}
              onFinishAndReview={handleFinishSet}
            />
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  timerEditChip: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.chip,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  timerEditChipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 36,
  },
  modesBanner: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  modesBannerText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sourceRefText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    flex: 1,
  },
  sourceLinkText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 10,
  },
  qMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qCounter: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.5,
  },
  typePill: {
    backgroundColor: colors.blueSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  typePillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  statementText: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
    lineHeight: 21,
  },
  givenBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
  },
  givenText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.monoRegular,
    color: colors.ink,
  },
  diagramCard: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 8,
  },
  diagramImg: {
    width: '100%',
    height: 190,
  },
  diagramDesc: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  numericRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  numericInput: {
    flex: 1,
    backgroundColor: colors.bg,
    borderWidth: 1.5,
    borderColor: colors.pinkInput,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14.5,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.ink,
  },
  unitBadge: {
    backgroundColor: colors.pinkSoft,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  unitBadgeText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.roseText,
  },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    padding: 10,
  },
  choiceRowActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  choiceLetterBox: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLetterBoxActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  choiceLetterText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  choiceBodyText: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  expectedBox: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  expectedLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  expectedBody: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  selfBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  selfBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  feedbackBox: {
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    gap: 8,
  },
  feedbackOk: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  feedbackErr: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FCA5A5',
  },
  feedbackText: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
  },
  reasonWrap: { gap: 6 },
  reasonLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  reasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  reasonChip: {
    backgroundColor: colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reasonChipActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  reasonChipText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  aidRow: {
    flexDirection: 'row',
    gap: 8,
  },
  aidBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    paddingVertical: 10,
  },
  aidBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  subHeading: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.6,
  },
  stepBlock: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  stepTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  stepEq: {
    fontSize: 13,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.roseText,
  },
  stepBody: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    lineHeight: 19,
  },
  navRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  primaryBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnFlex: {
    flex: 1,
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  finishCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  finishCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishTitle: {
    fontSize: 19,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  finishMeta: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  saveExitChip: {
    backgroundColor: colors.blueSoft,
    borderRadius: radii.chip,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  saveExitChipText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  situationBanner: {
    backgroundColor: colors.blueSoft,
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  situationBannerLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
    letterSpacing: 0.6,
  },
  situationBannerText: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  flagPill: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  flagPillActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
  },
  flagPillText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  flagPillTextActive: {
    color: '#92400E',
    fontFamily: typography.fontFamily.bold,
  },
  scratchToggleBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  scratchToggleText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  retrySubsetBtn: {
    width: '100%',
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkAccent,
    borderRadius: radii.chip,
    paddingVertical: 11,
    alignItems: 'center',
  },
  retrySubsetBtnText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  primaryBtnFull: {
    width: '100%',
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  preStartOptionsWrap: {
    gap: 8,
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  preStartOptionsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  preStartPill: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  preStartPillActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  preStartPillText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  preStartPillTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  qSelectWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  qSelectChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.surface,
  },
  qSelectChipActive: {
    backgroundColor: colors.blue,
    borderColor: colors.blue,
  },
  qSelectChipText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  qSelectChipTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
});
