import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { colors, typography, radii, spacing } from '../theme';
import { BeamDiagram } from './BeamDiagram';
import { CloseIcon, ChevronRightIcon, RefreshIcon, CheckIcon } from './Icons';

interface BeamSupportReactionsModalProps {
  visible: boolean;
  onClose: () => void;
  onNavigateToSolve?: () => void;
}

const flashcards = [
  {
    q: 'What reactions can a pin at A provide?',
    a: 'Horizontal and vertical forces. A pin prevents translation but allows rotation.',
  },
  {
    q: 'What reaction does the roller on a horizontal surface provide?',
    a: 'A vertical force, perpendicular to the supporting horizontal surface.',
  },
  {
    q: 'When taking moments about A, which distance goes with the 12 kN force?',
    a: 'The 2 m horizontal distance from A to the vertical line of action of the load.',
  },
  {
    q: 'The free-body diagram is complete. Where could you take moments to eliminate both pin reactions?',
    a: 'Take moments about A. Both pin reactions (Ax and Ay) pass through A, giving them zero moment about that point.',
  },
];

type StudyMode = 'Read' | 'Worked example' | 'Flashcards';

export const BeamSupportReactionsModal: React.FC<BeamSupportReactionsModalProps> = ({
  visible,
  onClose,
  onNavigateToSolve,
}) => {
  const [mode, setMode] = useState<StudyMode>('Read');
  const [step, setStep] = useState(0);
  const [cardIndex, setCardIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  if (!visible) return null;

  const currentCard = flashcards[cardIndex];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={styles.sheetContainer}>
          <View style={styles.grabHandle} />

          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleWrap}>
              <View style={styles.clusterRow}>
                <View style={styles.clusterBadge}>
                  <Text style={styles.clusterBadgeText}>PSAD</Text>
                </View>
                <Text style={styles.metaSubject}>Statics / Beams</Text>
              </View>
              <Text style={styles.title}>Beam Support Reactions</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
              <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
            </TouchableOpacity>
          </View>

          {/* Mode Switcher Buttons */}
          <View style={styles.modeTabsRow}>
            {(['Read', 'Worked example', 'Flashcards'] as const).map((m) => {
              const isSelected = mode === m;
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.modeTab, isSelected && styles.modeTabSelected]}
                  onPress={() => setMode(m)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      isSelected && styles.modeTabTextSelected,
                    ]}
                  >
                    {m}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Interactive Beam SVG Diagram Card */}
            <View style={styles.diagramCard}>
              <BeamDiagram
                distance={2}
                load={12}
                reactions={mode === 'Read' || (mode === 'Worked example' && step > 0)}
              />
            </View>

            {/* Mode 1: Read */}
            {mode === 'Read' && (
              <View style={styles.contentCard}>
                <Text style={styles.heading}>Pins, rollers, and moments</Text>
                <Text style={styles.body}>
                  A <Text style={styles.bold}>pin support</Text> can exert both horizontal and vertical forces ($A_x$ and $A_y$). It prevents translation in any direction while allowing rotation.
                </Text>
                <Text style={styles.body}>
                  A <Text style={styles.bold}>roller support</Text> on a horizontal surface exerts only a vertical force ($B_y$), perpendicular to the supporting plane.
                </Text>
                <Text style={styles.body}>
                  A <Text style={styles.bold}>moment</Text> equals the force times the perpendicular distance from the pivot to the force’s line of action ($M = F \cdot d$). In static equilibrium, the net force and net moment are zero:
                </Text>

                <View style={styles.equationPillBox}>
                  <Text style={styles.equationFormula}>Σ M_A = 0   |   Σ F_y = 0   |   Σ F_x = 0</Text>
                </View>
              </View>
            )}

            {/* Mode 2: Worked example */}
            {mode === 'Worked example' && (
              <View style={styles.contentCard}>
                <Text style={styles.heading}>Find the support reactions</Text>
                <Text style={styles.scenarioSummary}>
                  Given: 6 m simple span beam with a 12 kN point load acting at 2 m from pin A. Find reactions $A_x, A_y$, and $B_y$.
                </Text>

                {step === 0 && (
                  <View style={styles.stepPromptBox}>
                    <Text style={styles.body}>
                      Step 0: Sketch the reaction arrows before revealing the free-body diagram. Note that A is a pin and B is a roller.
                    </Text>
                  </View>
                )}

                {step >= 1 && (
                  <View style={styles.stepBox}>
                    <Text style={styles.stepTitle}>1. Draw Free-Body Diagram (FBD)</Text>
                    <Text style={styles.body}>
                      Include reactions $A_x$ (horizontal), $A_y$ (vertical upward), and $B_y$ (vertical upward).
                    </Text>
                    <View style={styles.qnaBox}>
                      <Text style={styles.qText}>Which pivot eliminates both pin reactions? Why?</Text>
                      <Text style={styles.aText}>
                        Take moments about A. Both $A_x$ and $A_y$ pass directly through point A, giving them zero moment arm ($d = 0$).
                      </Text>
                    </View>
                  </View>
                )}

                {step >= 2 && (
                  <View style={styles.stepBox}>
                    <Text style={styles.stepTitle}>2. Take Moments About A (Σ M_A = 0)</Text>
                    <Text style={styles.body}>
                      Taking counterclockwise moments as positive:
                    </Text>
                    <View style={styles.mathBlock}>
                      <Text style={styles.mathLine}>Σ M_A = 0</Text>
                      <Text style={styles.mathLine}>(B_y × 6 m) − (12 kN × 2 m) = 0</Text>
                      <Text style={styles.mathLine}>6 B_y = 24 kN·m</Text>
                      <Text style={[styles.mathLine, styles.mathResult]}>B_y = 4.0 kN (upward)</Text>
                    </View>
                    <View style={styles.qnaBox}>
                      <Text style={styles.qText}>Now that you know By, which equilibrium equations give Ay and Ax?</Text>
                      <Text style={styles.aText}>
                        Vertical equilibrium ($\Sigma F_y = 0$) gives $A_y$. Horizontal equilibrium ($\Sigma F_x = 0$) gives $A_x$.
                      </Text>
                    </View>
                  </View>
                )}

                {step >= 3 && (
                  <View style={styles.stepBox}>
                    <Text style={styles.stepTitle}>3. Balance Forces (Σ F_y = 0 & Σ F_x = 0)</Text>
                    <View style={styles.mathBlock}>
                      <Text style={styles.mathLine}>Σ F_y = 0:  A_y + B_y − 12 kN = 0</Text>
                      <Text style={styles.mathLine}>A_y + 4 kN − 12 kN = 0</Text>
                      <Text style={[styles.mathLine, styles.mathResult]}>A_y = 8.0 kN (upward)</Text>
                      <Text style={[styles.mathLine, styles.mathResult, { marginTop: 6 }]}>Σ F_x = 0 ⟹ A_x = 0 kN</Text>
                    </View>
                  </View>
                )}

                <TouchableOpacity
                  style={styles.stepActionButton}
                  onPress={() => setStep(step === 3 ? 0 : step + 1)}
                  activeOpacity={0.85}
                >
                  <Text style={styles.stepActionText}>
                    {step === 3 ? 'Start Example Again' : `Reveal Step ${step + 1}`}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Mode 3: Flashcards */}
            {mode === 'Flashcards' && (
              <View style={styles.contentCard}>
                <View style={styles.cardProgressRow}>
                  <Text style={styles.cardCounter}>
                    Card {cardIndex + 1} of {flashcards.length}
                  </Text>
                </View>

                <View style={styles.flashcardBox}>
                  <Text style={styles.flashcardPrompt}>{currentCard.q}</Text>
                  {revealed && (
                    <View style={styles.flashcardAnswerWrap}>
                      <Text style={styles.flashcardAnswerText}>{currentCard.a}</Text>
                    </View>
                  )}
                </View>

                <View style={styles.flashcardActionsRow}>
                  <TouchableOpacity
                    style={styles.flashcardActionBtn}
                    activeOpacity={0.85}
                    onPress={() => {
                      if (revealed) {
                        setCardIndex((cardIndex + 1) % flashcards.length);
                        setRevealed(false);
                      } else {
                        setRevealed(true);
                      }
                    }}
                  >
                    <Text style={styles.flashcardActionText}>
                      {revealed ? 'Next Card' : 'Reveal Answer'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Bottom Primary CTA to Practice & Solve */}
            {onNavigateToSolve && (
              <TouchableOpacity
                style={styles.practiceCtaBtn}
                activeOpacity={0.85}
                onPress={() => {
                  onClose();
                  onNavigateToSolve();
                }}
              >
                <Text style={styles.practiceCtaText}>
                  Practice Reaction Problems in Solver
                </Text>
                <ChevronRightIcon color="#FFFFFF" size={16} />
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(58, 37, 48, 0.45)',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheetContainer: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingTop: 10,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 36 : 24,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  grabHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.pinkLine,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerTitleWrap: {
    flex: 1,
  },
  clusterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  clusterBadge: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radii.badge,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  clusterBadgeText: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  metaSubject: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  title: {
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: colors.bg,
  },
  modeTabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radii.buttonSmall,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabSelected: {
    backgroundColor: colors.rose,
    borderColor: colors.rose,
  },
  modeTabText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  modeTabTextSelected: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  scrollContent: {
    gap: 12,
    paddingBottom: 24,
  },
  diagramCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.card,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
  },
  contentCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    gap: 10,
  },
  heading: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  body: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    lineHeight: 19,
  },
  bold: {
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  equationPillBox: {
    backgroundColor: colors.pinkSoft,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radii.cardSmall,
    alignItems: 'center',
    marginTop: 4,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  equationFormula: {
    fontSize: 13,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.roseText,
  },
  scenarioSummary: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 17,
  },
  stepPromptBox: {
    backgroundColor: colors.bg,
    padding: 12,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  stepBox: {
    backgroundColor: colors.bg,
    padding: 12,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    gap: 8,
  },
  stepTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  qnaBox: {
    backgroundColor: colors.surface,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    gap: 4,
  },
  qText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  aText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 17,
  },
  mathBlock: {
    backgroundColor: colors.surface,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    gap: 4,
  },
  mathLine: {
    fontSize: 12,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.ink,
  },
  mathResult: {
    color: colors.roseText,
    fontFamily: typography.fontFamily.monoBold,
  },
  stepActionButton: {
    backgroundColor: colors.rose,
    borderRadius: radii.buttonSmall,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  stepActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  cardProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardCounter: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  flashcardBox: {
    minHeight: 110,
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    justifyContent: 'center',
    gap: 10,
  },
  flashcardPrompt: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    lineHeight: 20,
  },
  flashcardAnswerWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    paddingTop: 8,
  },
  flashcardAnswerText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.roseText,
    lineHeight: 19,
  },
  flashcardActionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  flashcardActionBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.buttonSmall,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  flashcardActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
  },
  practiceCtaBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.cardSmall,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  practiceCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
});
