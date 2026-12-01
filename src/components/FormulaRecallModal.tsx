import React, { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Ellipse, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors, radii, spacing, typography } from '../theme';
import { RecallItem } from '../types';
import { practiceService } from '../services/practiceService';
import { imageAssets } from '../content/imageAssets';
import { BeamDiagram } from './BeamDiagram';
import { ZoomableDiagram } from './ZoomableDiagram';
import { CheckIcon, CloseIcon, LightbulbIcon, PracticeIcon } from './Icons';

interface FormulaRecallModalProps {
  visible: boolean;
  items: RecallItem[];
  initialItemId?: string;
  onClose: () => void;
  onOpenGuidedSolve?: (templateId: string, title?: string) => void;
  onOpenLessonPractice?: (lessonId: string) => void;
}

export const FormulaRecallModal: React.FC<FormulaRecallModalProps> = ({
  visible,
  items,
  initialItemId,
  onClose,
  onOpenGuidedSolve,
  onOpenLessonPractice,
}) => {
  const [index, setIndex] = useState(0);
  const [userResponse, setUserResponse] = useState('');
  const [hintShown, setHintShown] = useState(false);
  const [revealedStage, setRevealedStage] = useState(0); // 0 = before attempt; 1..5 progressive stages
  const [selfCheckOutcome, setSelfCheckOutcome] = useState<'right' | 'review' | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (visible) {
      const targetIdx = initialItemId
        ? items.findIndex((entry) => entry.id === initialItemId)
        : -1;
      setIndex(targetIdx >= 0 ? targetIdx : 0);
      setUserResponse('');
      setHintShown(false);
      setRevealedStage(0);
      setSelfCheckOutcome(null);
      setValidationError(null);
      setFinished(false);
    }
  }, [visible, initialItemId, items]);

  if (!visible) return null;
  const item = items[index];

  const handleSubmitAttempt = () => {
    if (!userResponse.trim()) {
      setValidationError('Write your chosen equation and brief reason first, or request a principle hint.');
      return;
    }
    setValidationError(null);
    setRevealedStage(2); // Stage 2 (equation & why it fits)
  };

  const handleSelfCheck = async (outcome: 'right' | 'review') => {
    if (!item || selfCheckOutcome !== null) return;
    setSelfCheckOutcome(outcome);
    const passed = outcome === 'right';

    practiceService.recordPracticeActivity({
      source: 'recall',
      itemId: item.id,
      title: `Equation Recall: ${item.situation.slice(0, 44)}`,
      cluster: item.cluster || (item.boardSubject === 'HGE' ? 'HGE' : item.boardSubject === 'MATH' ? 'MSTE' : 'PSAD'),
      courseId: item.courseId,
      responseType: 'self-check',
      isCorrect: passed,
      isAssisted: hintShown,
      hintsUsed: hintShown ? 1 : 0,
      mistakeLabel: passed ? undefined : 'Formula selection needs review',
    });

    await practiceService.recordAttemptOutcome(
      item.id,
      'situation',
      item.cluster || (item.boardSubject === 'HGE' ? 'HGE' : item.boardSubject === 'MATH' ? 'MSTE' : 'PSAD'),
      `${item.formulaName}: equation selection`,
      passed,
      hintShown,
      passed ? undefined : 'Formula selection needs review',
      {
        activityType: 'formula_recall',
        assessmentMode: 'self_assessed',
        linkedTargetId: item.id,
      }
    );
  };

  const handleNext = () => {
    if (index + 1 >= items.length) {
      setFinished(true);
      return;
    }
    setIndex(index + 1);
    setUserResponse('');
    setHintShown(false);
    setRevealedStage(0);
    setSelfCheckOutcome(null);
    setValidationError(null);
  };

  const renderProblemDiagram = (current: RecallItem) => {
    if (current.diagramType === 'beam_simply_supported') {
      return (
        <View style={styles.diagramCard}>
          <ZoomableDiagram title="Beam Loading Diagram" caption={current.diagramAlt}>
            <BeamDiagram distance={2} load={12} />
          </ZoomableDiagram>
        </View>
      );
    }

    if (current.diagramType === 'hollow_shaft') {
      return (
        <View style={styles.diagramCard}>
          <ZoomableDiagram title="Hollow Shaft Torsion Diagram" caption={current.diagramAlt}>
            <Svg viewBox="0 0 340 92" width="100%" height={92}>
              <Rect x="40" y="26" width="230" height="40" rx="3" fill={colors.pinkTrack} stroke={colors.roseText} strokeWidth="1.5" />
              <Rect x="40" y="36" width="230" height="20" fill="#FFFFFF" stroke={colors.roseText} strokeWidth="1" strokeDasharray="4 3" />
              <Ellipse cx="270" cy="46" rx="9" ry="20" fill={colors.pinkSoft} stroke={colors.roseText} strokeWidth="1.5" />
              <Ellipse cx="270" cy="46" rx="4.5" ry="10" fill="#FFFFFF" stroke={colors.roseText} strokeWidth="1" />
              <Path d="M296 30 A 18 18 0 0 1 296 62" fill="none" stroke={colors.blue} strokeWidth="2" />
              <Path d="M290 60 L297 64 L299 56 Z" fill={colors.blue} />
              <SvgText x="304" y="50" fontSize="12" fill={colors.blue}>T</SvgText>
              <Line x1="40" y1="80" x2="270" y2="80" stroke={colors.muted} strokeWidth="1" />
              <SvgText x="132" y="78" fontSize="11" fill={colors.muted}>2.4 m</SvgText>
            </Svg>
          </ZoomableDiagram>
        </View>
      );
    }

    if (current.diagramKey && imageAssets[current.diagramKey as keyof typeof imageAssets]) {
      return (
        <View style={styles.diagramCard}>
          <ZoomableDiagram title="Problem Setup Diagram" caption={current.diagramAlt}>
            <Image
              source={imageAssets[current.diagramKey as keyof typeof imageAssets]}
              resizeMode="contain"
              style={styles.diagramImg}
              accessibilityLabel={current.diagramAlt || current.situation}
            />
          </ZoomableDiagram>
        </View>
      );
    }

    return null;
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        <View style={styles.navbar}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close Formula Recall">
            <CloseIcon color={colors.ink} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.navTitle} numberOfLines={1}>
              {finished
                ? 'Formula Recall Complete'
                : `Problem Equation Recall (${index + 1}/${items.length})`}
            </Text>
          </View>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{item?.boardSubject || 'SELF-CHECK'}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {finished || !item ? (
            <View style={styles.finishCard}>
              <View style={styles.finishCircle}>
                <CheckIcon color="#FFFFFF" size={28} strokeWidth={3} />
              </View>
              <Text style={styles.title}>Recall Session Complete</Text>
              <Text style={styles.meta}>
                Self-check assessments have been logged separately from numeric accuracy in Progress.
              </Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={onClose}>
                <Text style={styles.primaryBtnText}>Back to Practice</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.stack}>
              {/* 1. Problem Context Card — NEVER exposes formulaName before attempt */}
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.eyebrow}>ENGINEERING SITUATION</Text>
                  <View style={styles.selfCheckTag}>
                    <Text style={styles.selfCheckTagText}>Self-check</Text>
                  </View>
                </View>

                <Text style={styles.situationText}>{item.situation}</Text>

                <View style={styles.givenBox}>
                  <Text style={styles.subLabel}>GIVEN QUANTITIES &amp; UNITS</Text>
                  {item.givens.map((g, idx) => (
                    <Text key={idx} style={styles.givenLine}>
                      • {g}
                    </Text>
                  ))}
                  <Text style={[styles.subLabel, { marginTop: 6 }]}>FIND</Text>
                  <Text style={styles.findLine}>{item.findTarget}</Text>
                </View>

                {renderProblemDiagram(item)}

                <Text style={styles.prompt}>{item.prompt}</Text>
              </View>

              {/* 2. Attempt Input & Hint Controls */}
              <View style={styles.card}>
                <Text style={styles.subLabel}>YOUR EQUATION CHOICE &amp; REASONING</Text>
                <TextInput
                  style={styles.textArea}
                  multiline
                  placeholder="Write the governing equation(s) and explain why they fit this situation..."
                  placeholderTextColor={colors.muted}
                  value={userResponse}
                  onChangeText={(txt) => {
                    setUserResponse(txt);
                    if (validationError) setValidationError(null);
                  }}
                />
                {!!validationError && <Text style={styles.errorText}>{validationError}</Text>}

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={() => {
                      setHintShown(true);
                      if (revealedStage < 1) setRevealedStage(1);
                    }}
                  >
                    <LightbulbIcon color={colors.roseText} size={15} />
                    <Text style={styles.secondaryBtnText}>
                      {hintShown ? 'Principle hint shown' : 'Principle hint'}
                    </Text>
                  </TouchableOpacity>

                  {revealedStage < 2 ? (
                    <TouchableOpacity
                      style={[styles.primaryBtn, { flex: 1 }]}
                      onPress={handleSubmitAttempt}
                    >
                      <Text style={styles.primaryBtnText}>Check &amp; Reveal</Text>
                    </TouchableOpacity>
                  ) : revealedStage < 5 ? (
                    <TouchableOpacity
                      style={[styles.primaryBtn, { flex: 1 }]}
                      onPress={() => setRevealedStage((s) => Math.min(5, s + 1))}
                    >
                      <Text style={styles.primaryBtnText}>
                        Reveal Stage {revealedStage + 1}/5
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {revealedStage >= 1 && revealedStage < 5 && (
                  <TouchableOpacity
                    style={styles.linkBtn}
                    onPress={() => {
                      setHintShown(true);
                      setRevealedStage(5);
                    }}
                  >
                    <Text style={styles.linkBtnText}>Reveal all 5 solution stages</Text>
                  </TouchableOpacity>
                )}
              </View>

              {/* 3. Progressive 5-Stage Reveal */}
              {revealedStage >= 1 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    {revealedStage >= 2 ? item.formulaName : 'Stage 1 · Governing Principle Hint'}
                  </Text>

                  {/* Stage 1: Hint about governing principle */}
                  <View style={styles.stageBox}>
                    <Text style={styles.stageBadge}>1. GOVERNING PRINCIPLE HINT</Text>
                    <Text selectable style={styles.stageBody}>
                      {item.principleHint}
                    </Text>
                  </View>

                  {/* Stage 2: Applicable equation & why */}
                  {revealedStage >= 2 && (
                    <View style={styles.stageBox}>
                      <Text style={styles.stageBadge}>2. APPLICABLE EQUATION &amp; WHY IT FITS</Text>
                      <Text selectable style={styles.answerMono}>
                        {item.applicableEquation}
                      </Text>
                      <Text selectable style={styles.stageBody}>
                        {item.whyEquationFits}
                      </Text>
                    </View>
                  )}

                  {/* Stage 3: Symbol definitions, units & assumptions */}
                  {revealedStage >= 3 && (
                    <View style={styles.stageBox}>
                      <Text style={styles.stageBadge}>3. SYMBOLS, UNITS &amp; ASSUMPTIONS</Text>
                      {item.symbolsAndAssumptions.map((sym, idx) => (
                        <Text key={idx} selectable style={styles.stageBody}>
                          • {sym}
                        </Text>
                      ))}
                    </View>
                  )}

                  {/* Stage 4: Substitution */}
                  {revealedStage >= 4 && (
                    <View style={styles.stageBox}>
                      <Text style={styles.stageBadge}>4. SUBSTITUTION WITH GIVEN VALUES</Text>
                      <Text selectable style={styles.answerMono}>
                        {item.substitution}
                      </Text>
                    </View>
                  )}

                  {/* Stage 5: Calculation & Final Check + Self-Check + Progression */}
                  {revealedStage >= 5 && (
                    <View style={{ gap: 12 }}>
                      <View style={styles.stageBox}>
                        <Text style={styles.stageBadge}>5. CALCULATION &amp; FINAL CHECK</Text>
                        <Text selectable style={styles.stageBody}>
                          {item.calculationAndCheck}
                        </Text>
                        <Text selectable style={styles.finalAnswerMono}>
                          Answer: {item.answer}
                        </Text>
                      </View>

                      {/* Self-check rating (strictly separated from numeric accuracy) */}
                      <View style={styles.selfCheckPanel}>
                        <Text style={styles.subLabel}>
                          SELF-CHECK (TRACKED SEPARATELY FROM NUMERIC ACCURACY)
                        </Text>
                        <View style={styles.rowGap}>
                          <TouchableOpacity
                            style={[
                              styles.selfCheckBtn,
                              selfCheckOutcome === 'right' && styles.selfCheckRightActive,
                            ]}
                            onPress={() => handleSelfCheck('right')}
                          >
                            <Text style={styles.selfCheckBtnText}>Got it right</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[
                              styles.selfCheckBtn,
                              selfCheckOutcome === 'review' && styles.selfCheckReviewActive,
                            ]}
                            onPress={() => handleSelfCheck('review')}
                          >
                            <Text style={styles.selfCheckBtnText}>Needs review</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      {/* Direct Progression Links to Guided / Independent Solving */}
                      {(item.linkedTemplateId || item.linkedLessonId) && (
                        <View style={styles.progressionPanel}>
                          <Text style={styles.subLabel}>CONTINUE TO SOLVING THIS SOURCE PROBLEM</Text>
                          <View style={styles.rowGap}>
                            {item.linkedTemplateId && onOpenGuidedSolve && (
                              <TouchableOpacity
                                style={[styles.secondaryBtn, { flex: 1 }]}
                                onPress={() => {
                                  onClose();
                                  onOpenGuidedSolve(item.linkedTemplateId!, item.formulaName);
                                }}
                              >
                                <PracticeIcon color={colors.roseText} size={14} />
                                <Text style={styles.secondaryBtnText}>Guided Solve</Text>
                              </TouchableOpacity>
                            )}
                            {item.linkedLessonId && onOpenLessonPractice && (
                              <TouchableOpacity
                                style={[styles.secondaryBtn, { flex: 1 }]}
                                onPress={() => {
                                  onClose();
                                  onOpenLessonPractice(item.linkedLessonId!);
                                }}
                              >
                                <Text style={styles.secondaryBtnText}>Independent Practice</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      )}

                      <TouchableOpacity style={styles.primaryBtn} onPress={handleNext}>
                        <Text style={styles.primaryBtnText}>
                          {index + 1 >= items.length ? 'Finish Recall Session' : 'Next Problem'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: spacing.screenPaddingHorizontal,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  badge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.badge,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  scrollContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    padding: spacing.screenPaddingHorizontal,
    paddingBottom: 36,
  },
  stack: { gap: 14 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 16,
    gap: 12,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
  },
  eyebrow: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.5,
  },
  selfCheckTag: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  selfCheckTagText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  situationText: {
    fontSize: 15,
    lineHeight: 22,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
  },
  givenBox: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
    gap: 4,
  },
  subLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.4,
  },
  givenLine: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  findLine: {
    fontSize: 13.5,
    lineHeight: 19,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  diagramCard: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 10,
  },
  diagramImg: {
    width: '100%',
    height: 175,
  },
  prompt: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    lineHeight: 23,
  },
  textArea: {
    minHeight: 88,
    borderWidth: 1.5,
    borderColor: colors.pinkLine,
    borderRadius: 14,
    padding: 12,
    backgroundColor: colors.bg,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  errorText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  primaryBtn: {
    backgroundColor: colors.blue,
    minHeight: 46,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  secondaryBtn: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    minHeight: 46,
    borderRadius: radii.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  linkBtn: {
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  linkBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  stageBox: {
    backgroundColor: '#FFF9FB',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
    gap: 6,
  },
  stageBadge: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.4,
  },
  stageBody: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  answerMono: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.blue,
  },
  finalAnswerMono: {
    fontSize: 14,
    fontFamily: typography.fontFamily.monoMedium,
    color: '#15803D',
    marginTop: 2,
  },
  selfCheckPanel: {
    gap: 8,
    paddingTop: 4,
  },
  selfCheckBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selfCheckRightActive: {
    backgroundColor: '#DCFCE7',
    borderColor: '#15803D',
  },
  selfCheckReviewActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  selfCheckBtnText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  progressionPanel: {
    gap: 8,
    paddingTop: 4,
  },
  finishCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardLarge,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
  },
  finishCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.blue,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  meta: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
});
