import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect, Ellipse, Path, Line, Text as SvgText } from 'react-native-svg';
import type { RootStackScreenProps } from '../navigation/types';
import { useSolve } from '../hooks';
import { colors, typography, radii, spacing } from '../theme';
import {
  CloseIcon,
  CheckIcon,
  LightbulbIcon,
  AlertCircleIcon,
  AwardIcon,
  PlayIcon,
  RefreshIcon,
} from '../components/Icons';
import { BeamDiagram } from '../components/BeamDiagram';
import { ZoomableDiagram } from '../components/ZoomableDiagram';
import { YouTubePlayerModal } from '../components/YouTubePlayerModal';
import {
  PracticeTimerBar,
  PracticeTimerExpiredModal,
  PracticeTimerPreStartModal,
} from '../components/PracticeTimerUI';
import { practiceTimerService, PracticeTimerSnapshot } from '../services/practiceTimerService';
import { videoService } from '../services/videoService';
import { imageAssets } from '../content/imageAssets';
import { ReworkReasonCategory, VideoExplanation } from '../types';
import { parseNumericInput, formatSecondsToTimer } from '../utils/math';

const ERROR_REASON_OPTIONS: ReworkReasonCategory[] = [
  'Concept misunderstanding',
  'Wrong equation or assumption',
  'Diagram interpretation',
  'Signs or directions',
  'Units',
  'Algebra or arithmetic',
  'Other or unsure',
];

export const SolveScreen: React.FC<RootStackScreenProps<'Solve'>> = ({ route, navigation }) => {
  const insets = useSafeAreaInsets();
  const templateId = route.params?.templateId || 'torsion_hollow';

  const {
    template,
    currentStep,
    currentStepOrder,
    totalSteps,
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
    hintsRevealedCount,
    activeHints,
    revealNextHint,
    isStepSolutionRevealed,
    revealCurrentStepSolution,
    continueAfterStepReveal,
    showFullSolution,
    toggleFullSolution,
    submitSelfCheckStep,
    checkAnswer,
    reportErrorReason,
    feedback,
    clearFeedback,
    isCompleted,
    loading,
    checking,
    error,
    restart,
  } = useSolve(templateId);

  const [inputError, setInputError] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<ReworkReasonCategory | null>(null);
  const [activeVideoModal, setActiveVideoModal] = useState<{
    video: VideoExplanation;
    startSeconds: number;
  } | null>(null);
  const timerKey = `solve_${templateId}`;
  const [showTimerPrompt, setShowTimerPrompt] = useState(false);
  const [timerSnap, setTimerSnap] = useState<PracticeTimerSnapshot | null>(null);

  useEffect(() => {
    if (!loading && template && !isCompleted) {
      const existing = practiceTimerService.getSnapshot(timerKey);
      if (existing && !existing.finished) {
        setTimerSnap(existing);
        setShowTimerPrompt(false);
      } else if (!existing) {
        setShowTimerPrompt(true);
      }
    }
  }, [loading, template?.id, isCompleted, timerKey]);

  useEffect(() => {
    if (isCompleted) {
      const fin = practiceTimerService.finishTimer(timerKey);
      if (fin) setTimerSnap(fin);
    }
  }, [isCompleted, timerKey]);

  const inputValue = currentStep ? draftTextByStep[currentStep.order] ?? '' : '';
  const selectedUnit = currentStep
    ? draftUnitByStep[currentStep.order] ?? currentStep.answerUnit
    : 'kN';

  // Reset inline error / feedback cleanly when switching step
  useEffect(() => {
    if (currentStep) {
      setInputError(null);
      setSelectedReason(null);
      clearFeedback();
    }
  }, [currentStep?.order, clearFeedback]);

  // Timestamp-backed Practice timer + active solving seconds sync
  useEffect(() => {
    if (isCompleted || loading || Boolean(activeVideoModal) || showTimerPrompt) return;
    const snapNow = practiceTimerService.getSnapshot(timerKey);
    if (snapNow) setTimerSnap(snapNow);
    const interval = setInterval(() => {
      const s = practiceTimerService.getSnapshot(timerKey);
      if (s) {
        setTimerSnap(s);
        setElapsedSeconds(s.activeTimeSpentSeconds);
      } else {
        setElapsedSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isCompleted, loading, activeVideoModal, showTimerPrompt, timerKey, setElapsedSeconds]);

  const linkedVideoMatch = useMemo(() => {
    if (!template || !currentStep) return null;
    if (currentStep.linkedVideoId) {
      const explicit = videoService.getVideoById(currentStep.linkedVideoId);
      if (explicit) {
        return {
          video: explicit,
          startSeconds: currentStep.linkedVideoTimestamp ?? explicit.timestamps[0]?.seconds ?? 0,
        };
      }
    }
    return videoService.getVideoForProblemStep(
      template.id,
      currentStep.order,
      template.topic
    );
  }, [template, currentStep]);

  const formattedTime = formatSecondsToTimer(elapsedSeconds);

  // Available units for active step
  const availableUnits = useMemo(() => {
    if (!currentStep) return [];
    return currentStep.acceptableUnits && currentStep.acceptableUnits.length > 0
      ? currentStep.acceptableUnits
      : [currentStep.answerUnit];
  }, [currentStep]);

  const handleCycleUnit = () => {
    if (!currentStep || availableUnits.length <= 1) return;
    const idx = availableUnits.indexOf(selectedUnit);
    const nextIdx = (idx + 1) % availableUnits.length;
    setStepDraft(currentStep.order, undefined, availableUnits[nextIdx]);
    clearFeedback();
  };

  const handleCheck = async () => {
    if (!currentStep) return;
    if (currentStep.responseType === 'self-check') {
      if (!inputValue.trim()) {
        setInputError('Write your brief setup or reasoning first, then reveal to self-check.');
        return;
      }
      setInputError(null);
      revealCurrentStepSolution();
      return;
    }
    if (!inputValue.trim()) {
      setInputError('Please enter a numeric answer');
      return;
    }
    const parsed = parseNumericInput(inputValue);
    if (!Number.isFinite(parsed)) {
      setInputError('Could not parse number. Example: 9.95 or 16.34 or 3.27e7');
      return;
    }
    setInputError(null);
    await checkAnswer(parsed, selectedUnit);
  };

  const handleRestart = () => {
    setElapsedSeconds(0);
    setInputError(null);
    practiceTimerService.clearTimer(timerKey);
    setTimerSnap(null);
    setShowTimerPrompt(true);
    restart();
  };

  // Total hints used across completed steps
  const totalHintsUsed = useMemo(() => {
    return completedSteps.reduce((acc, curr) => acc + curr.hintsUsed, 0);
  }, [completedSteps]);

  // Loading state
  if (loading) {
    return (
      <View style={[styles.centerContainer, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={colors.rose} />
        <Text style={styles.loadingText}>Loading problem...</Text>
      </View>
    );
  }

  // Error state
  if (error && !template) {
    return (
      <View style={[styles.centerContainer, { paddingTop: insets.top }]}>
        <AlertCircleIcon size={36} color={colors.rose} />
        <Text style={styles.errorTitle}>Error loading problem</Text>
        <Text style={styles.errorSubtitle}>{error}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={handleRestart} activeOpacity={0.8}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
        {/* Top Bar with Close, Title, Timer */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.8}
            accessibilityLabel="Close"
          >
            <CloseIcon color={colors.muted} size={18} />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.problemTitle} numberOfLines={1}>
              {template?.title.split(':')[0] || 'Torsion · hollow shaft'}
            </Text>
            <Text style={styles.stepSubtitle}>
              {isCompleted
                ? `Completed in ${formattedTime}`
                : `Step ${currentStepOrder} of ${totalSteps} · hints ${
                    hintsRevealedCount > 0 ? `${hintsRevealedCount} used` : 'available'
                  }`}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.timerBadge}
            onPress={() => setShowTimerPrompt(true)}
            accessibilityLabel="Change practice timer"
          >
            <Text style={styles.timerText}>
              {timerSnap && !timerSnap.isUntimed
                ? practiceTimerService.formatDuration(timerSnap.remainingSeconds)
                : formattedTime}
            </Text>
          </TouchableOpacity>
        </View>

        {!isCompleted && (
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

        {/* Step Progress Segments */}
        <View style={styles.segmentsRow}>
          {Array.from({ length: totalSteps || 4 }).map((_, index) => {
            const stepNum = index + 1;
            const isStepDone = stepNum < currentStepOrder || isCompleted;
            const isStepActive = stepNum === currentStepOrder && !isCompleted;
            return (
              <View
                key={index}
                style={[
                  styles.segment,
                  isStepDone
                    ? { backgroundColor: colors.blue }
                    : isStepActive
                    ? { backgroundColor: colors.pinkAccent }
                    : { backgroundColor: colors.pinkTrack },
                ]}
              />
            );
          })}
        </View>

        {/* Scrollable Main Content */}
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 96 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Situation Card */}
          <View style={styles.situationCard}>
            <View style={styles.situationHeaderRow}>
              <Text style={styles.situationHeading}>SITUATION</Text>
              <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                {template?.boardSubject && (
                  <View style={styles.subjectTag}>
                    <Text style={styles.subjectTagText}>{template.boardSubject}</Text>
                  </View>
                )}
              </View>
            </View>
            {!!template?.sourceRef && (
              <Text style={styles.sourceRefText}>Source: {template.sourceRef}</Text>
            )}
            <Text style={styles.situationText}>
              {template?.scenario ||
                'A hollow steel shaft 2.4 m long transmits 250 kW at 4 Hz. Outer diameter 120 mm, inner 80 mm. G = 83 GPa. Find (a) the max shear stress and (b) the angle of twist.'}
            </Text>

            {(template?.givenText || template?.findText) && (
              <View style={styles.givenFindBox}>
                {template?.givenText ? (
                  <Text style={styles.givenFindLine}>
                    <Text style={styles.givenFindLabel}>Given: </Text>
                    {template.givenText}
                  </Text>
                ) : null}
                {template?.findText ? (
                  <Text style={styles.givenFindLine}>
                    <Text style={styles.givenFindLabel}>Find: </Text>
                    {template.findText}
                  </Text>
                ) : null}
              </View>
            )}

            {/* Zoomable Diagram (Beam, Image Asset, or Hollow Shaft) */}
            <View style={styles.diagramWrap}>
              <ZoomableDiagram
                title={template?.title || 'Problem Diagram'}
                caption={template?.givenText}
              >
                {template?.diagramType === 'beam_simply_supported' || templateId.startsWith('beam_') ? (
                  <BeamDiagram
                    distance={template?.parameters?.d?.value ?? 2}
                    load={template?.parameters?.P?.value ?? 12}
                    reactions={isCompleted}
                    showBy={completedSteps.some((s) => s.step.formulaId === 'by_moment_a')}
                    showAy={completedSteps.some((s) => s.step.formulaId === 'ay_vertical')}
                    showAx={completedSteps.some((s) => s.step.formulaId === 'ax_horizontal')}
                  />
                ) : template?.imageKey && imageAssets[template.imageKey as keyof typeof imageAssets] ? (
                  <Image
                    source={imageAssets[template.imageKey as keyof typeof imageAssets]}
                    resizeMode="contain"
                    style={styles.lessonDiagramImg}
                    accessibilityLabel={template.scenario}
                  />
                ) : (
                  <Svg viewBox="0 0 340 92" width="100%" height={92}>
                    <Rect
                      x="40"
                      y="26"
                      width="230"
                      height="40"
                      rx="3"
                      fill={colors.pinkTrack}
                      stroke={colors.roseText}
                      strokeWidth="1.5"
                    />
                    <Rect
                      x="40"
                      y="36"
                      width="230"
                      height="20"
                      fill="#FFFFFF"
                      stroke={colors.roseText}
                      strokeWidth="1"
                      strokeDasharray="4 3"
                    />
                    <Ellipse
                      cx="270"
                      cy="46"
                      rx="9"
                      ry="20"
                      fill={colors.pinkSoft}
                      stroke={colors.roseText}
                      strokeWidth="1.5"
                    />
                    <Ellipse
                      cx="270"
                      cy="46"
                      rx="4.5"
                      ry="10"
                      fill="#FFFFFF"
                      stroke={colors.roseText}
                      strokeWidth="1"
                    />
                    <Path
                      d="M296 30 A 18 18 0 0 1 296 62"
                      fill="none"
                      stroke={colors.blue}
                      strokeWidth="2"
                    />
                    <Path d="M290 60 L297 64 L299 56 Z" fill={colors.blue} />
                    <SvgText
                      x="304"
                      y="50"
                      fontSize="12"
                      fill={colors.blue}
                      fontFamily={typography.fontFamily.monoMedium}
                    >
                      T
                    </SvgText>
                    <Line x1="40" y1="80" x2="270" y2="80" stroke={colors.muted} strokeWidth="1" />
                    <SvgText
                      x="132"
                      y="78"
                      fontSize="11"
                      fill={colors.muted}
                      fontFamily={typography.fontFamily.monoRegular}
                    >
                      2.4 m
                    </SvgText>
                    <SvgText
                      x="4"
                      y="30"
                      fontSize="10"
                      fill={colors.muted}
                      fontFamily={typography.fontFamily.monoRegular}
                    >
                      D 120
                    </SvgText>
                    <SvgText
                      x="4"
                      y="50"
                      fontSize="10"
                      fill={colors.muted}
                      fontFamily={typography.fontFamily.monoRegular}
                    >
                      d 80
                    </SvgText>
                  </Svg>
                )}
              </ZoomableDiagram>
            </View>
          </View>

          {/* Completed Steps List */}
          {completedSteps.map((item) => (
            <View key={item.step.order} style={styles.completedStepCard}>
              <View style={styles.completedCheckBg}>
                <CheckIcon color="#FFFFFF" size={14} />
              </View>
              <View style={styles.completedStepTextContainer}>
                <Text style={styles.completedStepText}>
                  <Text style={styles.completedStepBold}>
                    Step {item.step.order}: {item.step.prompt.split(',')[0]}
                  </Text>
                  {'  '}
                  <Text style={styles.completedStepValue}>
                    = {item.value} {item.unit}
                  </Text>
                </Text>
              </View>
              <View style={styles.completedStepTagWrap}>
                <Text style={styles.completedStepTag}>
                  {item.hintsUsed === 0
                    ? 'no hints'
                    : `${item.hintsUsed} hint${item.hintsUsed > 1 ? 's' : ''}`}
                </Text>
              </View>
            </View>
          ))}

          {/* Active Step Card (When not completed) */}
          {!isCompleted && currentStep && (
            <View style={styles.activeStepCard}>
              <View style={styles.activeStepHeader}>
                <View style={styles.stepBadge}>
                  <Text style={styles.stepBadgeText}>
                    STEP {currentStep.order} OF {totalSteps}
                    {currentStep.responseType === 'self-check' ? ' · SELF-CHECK' : ' · NUMERIC CHECK'}
                  </Text>
                </View>
                {currentStep.skill && (
                  <Text style={styles.stepSkillText}>
                    {currentStep.skill.replace(/_/g, ' ')}
                  </Text>
                )}
              </View>

              <Text style={styles.activeStepTitle}>{currentStep.prompt}</Text>
              {currentStep.whyStep ? (
                <Text style={styles.whyText}>Purpose: {currentStep.whyStep}</Text>
              ) : null}

              {/* Pre-Calculation Conceptual & Diagram Prompts */}
              {currentStep.prePrompts && currentStep.prePrompts.length > 0 && (
                <View style={styles.prePromptsCard}>
                  <Text style={styles.prePromptsHeading}>
                    PLAN BEFORE CALCULATING
                  </Text>
                  {currentStep.prePrompts.map((pp) => {
                    const key = `${currentStep.order}-${pp.id}`;
                    return (
                      <View key={pp.id} style={styles.prePromptRow}>
                        <Text style={styles.prePromptQ}>{pp.question}</Text>
                        <TextInput
                          style={styles.prePromptInput}
                          value={prePromptAnswers[key] ?? ''}
                          onChangeText={(txt) =>
                            setPrePromptAnswer(currentStep.order, pp.id, txt)
                          }
                          placeholder={pp.placeholder}
                          placeholderTextColor={colors.muted}
                        />
                        {(isStepSolutionRevealed || hintsRevealedCount > 0) && (
                          <Text style={styles.prePromptCheck}>
                            Key check: {pp.expectedPoint}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              {currentStep.responseType === 'self-check' ? (
                <View style={{ gap: 8 }}>
                  <TextInput
                    style={[
                      styles.selfCheckInput,
                      inputError ? styles.numericInputError : undefined,
                    ]}
                    multiline
                    value={inputValue}
                    onChangeText={(val) => {
                      setStepDraft(currentStep.order, val);
                      if (inputError) setInputError(null);
                    }}
                    placeholder="Write your setup, reactions, equations, or check (saved automatically)..."
                    placeholderTextColor={colors.muted}
                  />
                </View>
              ) : (
                <View style={styles.inputRow}>
                  <TextInput
                    style={[
                      styles.numericInput,
                      inputError ? styles.numericInputError : undefined,
                    ]}
                    value={inputValue}
                    onChangeText={(val) => {
                      setStepDraft(currentStep.order, val);
                      if (inputError) setInputError(null);
                    }}
                    keyboardType="numeric"
                    placeholder={
                      currentStep.formulaId === 'j_hollow'
                        ? 'e.g. 16.34 or 1.63e7'
                        : 'Enter calculated value'
                    }
                    placeholderTextColor={colors.muted}
                    returnKeyType="done"
                    onSubmitEditing={handleCheck}
                  />
                  <TouchableOpacity
                    style={styles.unitSelector}
                    activeOpacity={availableUnits.length > 1 ? 0.7 : 1}
                    onPress={handleCycleUnit}
                    accessibilityLabel="Change unit"
                  >
                    <Text style={styles.unitSelectorText}>{selectedUnit}</Text>
                    {availableUnits.length > 1 && (
                      <Text style={styles.unitCycleHint}>⇄</Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              {/* Input Validation Error */}
              {inputError && (
                <View style={styles.inlineWarning}>
                  <AlertCircleIcon size={14} color={colors.roseText} />
                  <Text style={styles.inlineWarningText}>{inputError}</Text>
                </View>
              )}

              {/* Distinct Secondary Step Controls: Hidden on Independent problems until requested */}
              {template?.learningStage === 'independent' && !assistanceUnlocked ? (
                <TouchableOpacity
                  style={styles.requestAssistBtn}
                  onPress={unlockAssistance}
                >
                  <LightbulbIcon size={14} color={colors.roseText} />
                  <Text style={styles.requestAssistText}>
                    Independent mode · Tap here only if you want hints or help tools
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.stepUtilityRow}>
                  <TouchableOpacity
                    style={styles.stepUtilityBtn}
                    onPress={revealCurrentStepSolution}
                    disabled={isStepSolutionRevealed}
                  >
                    <Text style={styles.stepUtilityBtnText}>
                      {isStepSolutionRevealed ? 'Step revealed' : 'Reveal this step'}
                    </Text>
                  </TouchableOpacity>
                  {linkedVideoMatch && (
                    <TouchableOpacity
                      style={[styles.stepUtilityBtn, styles.videoUtilityBtn]}
                      onPress={() => {
                        markVideoAssisted(currentStep.order);
                        setActiveVideoModal(linkedVideoMatch);
                      }}
                    >
                      <PlayIcon size={13} color={colors.roseText} />
                      <Text style={styles.stepUtilityBtnText}>
                        {videoAssistedSteps[currentStep.order]
                          ? 'Rewatch step explained'
                          : 'Watch this step explained'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity style={styles.stepUtilityBtn} onPress={toggleFullSolution}>
                    <Text style={styles.stepUtilityBtnText}>
                      {showFullSolution ? 'Hide full solution' : 'Show full solution'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Revealed Step Explanation Box */}
              {isStepSolutionRevealed && (
                <View style={styles.revealedStepBox}>
                  <Text style={styles.hintsHeading}>REVEALED STEP SOLUTION</Text>
                  {currentStep.reasoning ? (
                    <Text selectable style={styles.hintBodyText}>
                      Reasoning: {currentStep.reasoning}
                    </Text>
                  ) : null}
                  <Text selectable style={styles.stepFormulaLine}>
                    Equation: {currentStep.formula}
                  </Text>
                  {currentStep.substitution ? (
                    <Text selectable style={styles.hintBodyText}>
                      Substitution: {currentStep.substitution}
                    </Text>
                  ) : null}
                  {currentStep.calculation ? (
                    <Text selectable style={styles.hintBodyText}>
                      Calculation: {currentStep.calculation}
                    </Text>
                  ) : null}
                  {currentStep.expectedExplanation ? (
                    <Text selectable style={styles.hintBodyText}>
                      {currentStep.expectedExplanation}
                    </Text>
                  ) : null}
                  <Text selectable style={styles.hintBodyText}>
                    Units: {currentStep.answerUnit}
                  </Text>
                  {currentStep.checkText ? (
                    <Text selectable style={styles.stepCheckText}>
                      Check: {currentStep.checkText}
                    </Text>
                  ) : null}

                  {currentStep.responseType === 'self-check' ? (
                    <View style={styles.selfCheckRow}>
                      <TouchableOpacity
                        style={[styles.selfCheckActionBtn, { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' }]}
                        onPress={() => submitSelfCheckStep(true)}
                      >
                        <Text style={[styles.selfCheckActionText, { color: '#15803D' }]}>
                          Got it right
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.selfCheckActionBtn, { backgroundColor: colors.pinkSoft, borderColor: colors.pinkAccent }]}
                        onPress={() => submitSelfCheckStep(false)}
                      >
                        <Text style={[styles.selfCheckActionText, { color: colors.roseText }]}>
                          Needs review
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[styles.checkButton, { minHeight: 42 }]}
                      onPress={continueAfterStepReveal}
                    >
                      <Text style={styles.checkButtonText}>Continue to next step</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Full Worked Solution Drawer (separate action) */}
              {showFullSolution && template?.workedSolution && (
                <View style={styles.workedSolutionCard}>
                  <Text style={styles.workedSolutionTitle}>Full Worked Solution</Text>
                  <Text selectable style={styles.workedSolutionBody}>
                    {template.workedSolution}
                  </Text>
                  {template.equilibriumCheck ? (
                    <Text selectable style={styles.stepCheckText}>
                      {template.equilibriumCheck}
                    </Text>
                  ) : null}
                </View>
              )}

              {/* Progressive Hints Section */}
              {activeHints.length > 0 && (
                <View style={styles.hintsContainer}>
                  <View style={styles.hintsHeaderRow}>
                    <LightbulbIcon size={15} color={colors.roseText} />
                    <Text style={styles.hintsHeading}>
                      Revealed Hints ({activeHints.length}/{currentStep.hints.length})
                    </Text>
                  </View>
                  {activeHints.map((hint, idx) => (
                    <View key={idx} style={styles.hintItem}>
                      <View style={styles.hintIndexBadge}>
                        <Text style={styles.hintIndexText}>{idx + 1}</Text>
                      </View>
                      <Text style={styles.hintBodyText}>{hint}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Mistake Feedback + Self-Reported Reason Selector */}
              {feedback && !feedback.isCorrect && (
                <View style={styles.feedbackCard}>
                  <View style={styles.feedbackHeaderRow}>
                    <AlertCircleIcon size={16} color={colors.roseText} />
                    <Text style={styles.feedbackMistakeLabel}>
                      Auto-detected check: {feedback.mistakeLabel || 'Check parameters or arithmetic'}
                    </Text>
                  </View>
                  <Text style={styles.feedbackText}>{feedback.explanation}</Text>

                  <View style={styles.reasonWrap}>
                    <Text style={styles.reasonPromptLabel}>
                      WHY DID THIS MISS? (SAVED TO REWORK SEPARATELY)
                    </Text>
                    <View style={styles.reasonChips}>
                      {ERROR_REASON_OPTIONS.map((reason) => {
                        const active = selectedReason === reason;
                        return (
                          <TouchableOpacity
                            key={reason}
                            style={[styles.reasonChip, active && styles.reasonChipActive]}
                            onPress={() => {
                              setSelectedReason(reason);
                              reportErrorReason(reason);
                            }}
                          >
                            <Text
                              style={[
                                styles.reasonChipText,
                                active && styles.reasonChipTextActive,
                              ]}
                            >
                              {reason}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* Completion Card (When all steps finished) */}
          {isCompleted && (
            <View style={styles.completionCard}>
              <View style={styles.awardCircle}>
                <AwardIcon color={colors.blue} size={36} />
              </View>
              <Text style={styles.completionTitle}>Problem Mastered!</Text>
              <Text style={styles.completionSubtitle}>
                You solved all {totalSteps} calculation steps accurately.
              </Text>

              <View style={styles.statsRow}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>TIME</Text>
                  <Text style={styles.statVal}>{formattedTime}</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>STEPS</Text>
                  <Text style={styles.statVal}>
                    {completedSteps.length} / {totalSteps}
                  </Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>HINTS USED</Text>
                  <Text style={styles.statVal}>{totalHintsUsed}</Text>
                </View>
              </View>

              {template?.workedSolution && (
                <View style={styles.workedSolutionCard}>
                  <Text style={styles.workedSolutionTitle}>Full Worked Solution</Text>
                  <Text style={styles.workedSolutionBody}>{template.workedSolution}</Text>
                </View>
              )}

              <View style={styles.completionActions}>
                <TouchableOpacity
                  style={styles.restartButton}
                  onPress={handleRestart}
                  activeOpacity={0.8}
                >
                  <RefreshIcon color={colors.roseText} size={18} />
                  <Text style={styles.restartButtonText}>Solve Again</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.finishButton}
                  onPress={() => navigation.goBack()}
                  activeOpacity={0.8}
                >
                  <Text style={styles.finishButtonText}>Back to Practice</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>

        {/* Pinned Bottom Actions */}
        {!isCompleted && currentStep && (
          <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            {!(template?.learningStage === 'independent' && !assistanceUnlocked) && (
              <TouchableOpacity
                style={[
                  styles.hintButton,
                  hintsRevealedCount >= currentStep.hints.length && styles.hintButtonDisabled,
                ]}
                activeOpacity={0.8}
                onPress={revealNextHint}
                disabled={hintsRevealedCount >= currentStep.hints.length}
              >
                <LightbulbIcon
                  size={18}
                  color={
                    hintsRevealedCount >= currentStep.hints.length
                      ? colors.muted
                      : colors.roseText
                  }
                />
                <Text
                  style={[
                    styles.hintButtonText,
                    hintsRevealedCount >= currentStep.hints.length &&
                      styles.hintButtonTextDisabled,
                  ]}
                >
                  {hintsRevealedCount >= currentStep.hints.length
                    ? `All hints (${hintsRevealedCount}/${currentStep.hints.length})`
                    : `Show hint (${hintsRevealedCount}/${currentStep.hints.length})`}
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.checkButton, checking && styles.checkButtonLoading]}
              activeOpacity={0.8}
              onPress={handleCheck}
              disabled={checking}
            >
              {checking ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.checkButtonText}>
                  {currentStep.responseType === 'self-check'
                    ? isStepSolutionRevealed
                      ? 'Self-check above'
                      : 'Check & Reveal Step'
                    : feedback && !feedback.isCorrect
                    ? 'Check again'
                    : 'Check answer'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        <YouTubePlayerModal
          visible={Boolean(activeVideoModal)}
          video={activeVideoModal?.video || null}
          initialStartSeconds={activeVideoModal?.startSeconds || 0}
          linkedProblemId={template?.id}
          linkedStepOrder={currentStep?.order}
          returnActionLabel="Return to problem"
          onClose={() => setActiveVideoModal(null)}
          onTryItYourself={() => setActiveVideoModal(null)}
        />

        <PracticeTimerPreStartModal
          visible={showTimerPrompt && !loading && Boolean(template)}
          setTitle={template?.title || 'Practice Set'}
          subtitle={`${totalSteps} steps · Timer applies to entire problem set`}
          onCancel={() => {
            setShowTimerPrompt(false);
            if (!timerSnap) {
              practiceTimerService.startTimer(timerKey, null);
              setTimerSnap(practiceTimerService.getSnapshot(timerKey));
            }
          }}
          onStart={(mins) => {
            practiceTimerService.startTimer(timerKey, mins);
            setTimerSnap(practiceTimerService.getSnapshot(timerKey));
            setShowTimerPrompt(false);
          }}
        />

        <PracticeTimerExpiredModal
          visible={Boolean(!isCompleted && timerSnap?.isExpired)}
          setTitle={template?.title || 'Problem Set'}
          activeTimeSpentSeconds={timerSnap?.activeTimeSpentSeconds || 0}
          onContinueUntimed={() => setTimerSnap(practiceTimerService.continueUntimed(timerKey))}
          onAddTime={(mins) => setTimerSnap(practiceTimerService.addExtraTime(timerKey, mins))}
          onFinishAndReview={() => {
            setTimerSnap(practiceTimerService.finishTimer(timerKey));
            toggleFullSolution();
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centerContainer: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.screenPaddingHorizontal,
    gap: 12,
  },
  loadingText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: typography.sizes.body,
    color: colors.muted,
  },
  errorTitle: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 18,
    color: colors.ink,
    marginTop: 8,
  },
  errorSubtitle: {
    fontFamily: typography.fontFamily.regular,
    fontSize: typography.sizes.body,
    color: colors.muted,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 12,
    backgroundColor: colors.rose,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radii.button,
  },
  retryButtonText: {
    color: colors.surface,
    fontFamily: typography.fontFamily.bold,
    fontSize: 14,
  },
  topBar: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingVertical: 10,
  },
  closeButton: {
    width: spacing.minTouchTarget,
    height: spacing.minTouchTarget,
    borderRadius: radii.round,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  problemTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  stepSubtitle: {
    fontSize: typography.sizes.caption,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
  },
  timerBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.chip,
  },
  timerText: {
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 13,
    color: colors.roseText,
  },
  segmentsRow: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    marginTop: 4,
    marginBottom: 8,
  },
  segment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    paddingHorizontal: spacing.screenPaddingHorizontal,
    gap: 12,
    paddingTop: 8,
  },
  situationCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 14,
    gap: 10,
  },
  situationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  situationHeading: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.8,
    color: colors.roseText,
  },
  subjectTag: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.chip,
  },
  subjectTagText: {
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 12,
    color: colors.roseText,
  },
  situationText: {
    fontSize: typography.sizes.body,
    lineHeight: 21,
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  sourceRefText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  givenFindBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 10,
    gap: 4,
  },
  givenFindLine: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  givenFindLabel: {
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  lessonDiagramImg: {
    width: '100%',
    height: 190,
  },
  whyText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: colors.muted,
    fontFamily: typography.fontFamily.regular,
  },
  selfCheckInput: {
    minHeight: 84,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: colors.pinkLine,
    borderRadius: 14,
    fontSize: 14,
    color: colors.ink,
    backgroundColor: colors.bg,
    fontFamily: typography.fontFamily.regular,
    textAlignVertical: 'top',
  },
  stepUtilityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  stepUtilityBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  stepUtilityBtnText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  revealedStepBox: {
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#C7D7F6',
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  stepFormulaLine: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.blue,
  },
  stepCheckText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: typography.fontFamily.medium,
    color: '#15803D',
  },
  selfCheckRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  selfCheckActionBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selfCheckActionText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  diagramWrap: {
    minHeight: 240,
    justifyContent: 'center',
    backgroundColor: colors.bg,
    borderRadius: radii.chip,
    paddingVertical: 4,
  },
  completedStepCard: {
    backgroundColor: colors.blueSoft,
    borderRadius: radii.button,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  completedCheckBg: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedStepTextContainer: {
    flex: 1,
    minWidth: 0,
  },
  completedStepText: {
    fontSize: 13,
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  completedStepBold: {
    fontFamily: typography.fontFamily.bold,
  },
  completedStepValue: {
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.blue,
  },
  completedStepTagWrap: {
    backgroundColor: '#D7E5FA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.chip,
  },
  completedStepTag: {
    fontSize: 13,
    color: colors.blue,
    fontFamily: typography.fontFamily.medium,
  },
  activeStepCard: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.pinkAccent,
    borderRadius: radii.card,
    padding: 16,
    gap: 12,
  },
  activeStepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.chip,
  },
  stepBadgeText: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.roseText,
  },
  stepSkillText: {
    fontFamily: typography.fontFamily.regular,
    fontSize: 14,
    color: colors.muted,
  },
  activeStepTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  numericInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: colors.pinkDot,
    borderRadius: 14,
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
  numericInputError: {
    borderColor: colors.rose,
  },
  unitSelector: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.pinkInput,
    borderRadius: 14,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 4,
    minWidth: 70,
  },
  unitSelectorText: {
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 14,
    color: colors.roseText,
  },
  unitCycleHint: {
    fontSize: 13,
    color: colors.roseText,
  },
  inlineWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  inlineWarningText: {
    fontFamily: typography.fontFamily.medium,
    fontSize: 14,
    color: colors.roseText,
  },
  hintsContainer: {
    backgroundColor: '#FFF9FB',
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 14,
    padding: 12,
    gap: 8,
  },
  hintsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hintsHeading: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 14,
    color: colors.roseText,
    letterSpacing: 0.5,
  },
  hintItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 2,
  },
  hintIndexBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.pinkAccent,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  hintIndexText: {
    color: colors.surface,
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
  },
  hintBodyText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 22,
    color: colors.ink,
    fontFamily: typography.fontFamily.regular,
  },
  feedbackCard: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkAccent,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  feedbackHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feedbackMistakeLabel: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 13,
    color: colors.roseText,
  },
  feedbackText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#4A2534',
    fontFamily: typography.fontFamily.regular,
  },
  completionCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.blue,
    borderRadius: radii.cardLarge,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  awardCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.blueSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  completionTitle: {
    fontFamily: typography.fontFamily.bold,
    fontSize: 20,
    color: colors.ink,
  },
  completionSubtitle: {
    fontFamily: typography.fontFamily.regular,
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    marginTop: -4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    paddingVertical: 14,
    paddingHorizontal: 16,
    width: '100%',
    marginVertical: 4,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.pinkLine,
  },
  statLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.6,
  },
  statVal: {
    fontSize: 15,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.ink,
  },
  completionActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  restartButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.surface,
  },
  restartButtonText: {
    color: colors.roseText,
    fontFamily: typography.fontFamily.bold,
    fontSize: 14,
  },
  finishButton: {
    flex: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: radii.button,
    backgroundColor: colors.blue,
  },
  finishButtonText: {
    color: colors.surface,
    fontFamily: typography.fontFamily.bold,
    fontSize: 14,
  },
  workedSolutionCard: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.cardSmall,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    gap: 8,
    marginVertical: 12,
  },
  workedSolutionTitle: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  workedSolutionBody: {
    fontSize: 13,
    fontFamily: typography.fontFamily.monoRegular,
    color: colors.ink,
    lineHeight: 20,
  },
  bottomBar: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingTop: 12,
    flexDirection: 'row',
    gap: 10,
  },
  hintButton: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.pinkInput,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  hintButtonDisabled: {
    opacity: 0.5,
    borderColor: colors.pinkLine,
  },
  hintButtonText: {
    color: colors.roseText,
    fontFamily: typography.fontFamily.bold,
    fontSize: 14,
  },
  hintButtonTextDisabled: {
    color: colors.muted,
  },
  checkButton: {
    flex: 1.5,
    paddingVertical: 14,
    borderRadius: radii.button,
    backgroundColor: colors.rose,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkButtonLoading: {
    opacity: 0.8,
  },
  checkButtonText: {
    color: colors.surface,
    fontFamily: typography.fontFamily.bold,
    fontSize: 15,
  },
  prePromptsCard: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  prePromptsHeading: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.7,
  },
  prePromptRow: {
    gap: 4,
  },
  prePromptQ: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  prePromptInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  prePromptCheck: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.blue,
  },
  requestAssistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    padding: 10,
  },
  requestAssistText: {
    flex: 1,
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  videoUtilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderColor: colors.rose,
  },
  reasonWrap: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    gap: 6,
  },
  reasonPromptLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.5,
  },
  reasonChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  reasonChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  reasonChipActive: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  reasonChipText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  reasonChipTextActive: {
    color: '#FFFFFF',
  },
});
