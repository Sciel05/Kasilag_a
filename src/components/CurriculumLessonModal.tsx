import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  SafeAreaView,
  Image,
  TextInput,
  Platform,
} from 'react-native';
import { colors, typography, radii, spacing } from '../theme';
import {
  Cluster,
  CurriculumCourse,
  CurriculumLesson,
  Flashcard,
} from '../types';
import { imageAssets } from '../content/imageAssets';
import { curriculumService } from '../services/curriculumService';
import { practiceService } from '../services/practiceService';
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
import { AnimatedFlipCard } from './AnimatedFlipCard';
import { ZoomableDiagram } from './ZoomableDiagram';
import { CloseIcon, CheckIcon, LightbulbIcon, CardsIcon, PlusIcon, ClockIcon } from './Icons';
import { formatSecondsToTimer } from '../utils/date';
import { exportStudyHtml, exportStudyPdf } from '../utils/exportStudy';

interface CurriculumLessonModalProps {
  visible: boolean;
  course: CurriculumCourse | null;
  lesson: CurriculumLesson | null;
  initialMode?: 'study' | 'practice';
  onClose: () => void;
  onOpenCourseFlashcards?: (cards: Flashcard[]) => void;
}

export const CurriculumLessonModal: React.FC<CurriculumLessonModalProps> = ({
  visible,
  course,
  lesson,
  initialMode = 'study',
  onClose,
}) => {
  const [mode, setMode] = useState<'study' | 'practice'>(initialMode);
  const [studyTab, setStudyTab] = useState<'read' | 'example' | 'cards' | 'worksheet'>('read');
  const [exampleStepsRevealed, setExampleStepsRevealed] = useState(1);

  // Recall cards state
  const [cardIndex, setCardIndex] = useState(0);
  const [cardFlipped, setCardFlipped] = useState(false);

  // Worksheet state (for CE03L & CE05L)
  const [worksheetRows, setWorksheetRows] = useState<Record<string, string>[]>([]);

  // Practice session state
  const [qIndex, setQIndex] = useState(0);
  const [revealedStages, setRevealedStages] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');
  const [selfChecked, setSelfChecked] = useState<'right' | 'review' | null>(null);
  const [practiceFinished, setPracticeFinished] = useState(false);
  const [showTimerPrompt, setShowTimerPrompt] = useState(false);
  const [timerSnap, setTimerSnap] = useState<PracticeTimerSnapshot | null>(null);

  const timerKey = lesson ? `lesson_${lesson.id}` : 'lesson_none';

  useEffect(() => {
    if (visible && lesson) {
      setMode(initialMode);
      setStudyTab('read');
      setExampleStepsRevealed(1);
      setCardIndex(0);
      setCardFlipped(false);
      setQIndex(0);
      setRevealedStages(0);
      setShowHint(false);
      setResponseText('');
      setFieldValues({});
      setFeedback('');
      setSelfChecked(null);
      setPracticeFinished(false);
      setWorksheetRows(curriculumService.getWorksheetRows(lesson.id, lesson.worksheet));

      const existing = practiceTimerService.getSnapshot(`lesson_${lesson.id}`);
      if (existing && !existing.finished) {
        setTimerSnap(existing);
        setShowTimerPrompt(false);
      } else {
        setTimerSnap(null);
        setShowTimerPrompt(initialMode === 'practice');
      }
    }
  }, [visible, lesson?.id, initialMode]);

  useEffect(() => {
    if (!visible || mode !== 'practice' || practiceFinished || showTimerPrompt || !lesson) return;
    setTimerSnap(practiceTimerService.getSnapshot(timerKey));
    const id = setInterval(() => {
      setTimerSnap(practiceTimerService.getSnapshot(timerKey));
    }, 500);
    return () => clearInterval(id);
  }, [visible, mode, practiceFinished, showTimerPrompt, lesson?.id, timerKey]);

  if (!visible || !course || !lesson) return null;

  const renderDiagram = (
    image?: { path: string; alt: string },
    diagram?: CurriculumLesson['practiceSet']['questions'][number]['diagram']
  ) => {
    const imgSource = image ? imageAssets[image.path as keyof typeof imageAssets] : undefined;
    return (
      <View style={{ gap: 8 }}>
        {diagram?.type === 'pin-roller-beam' && diagram.loads?.[0] && (
          <View style={styles.diagramCard}>
            <ZoomableDiagram title={lesson.title} caption={image?.alt}>
              <BeamDiagram
                distance={diagram.loads[0].xM}
                load={diagram.loads[0].magnitudeKN}
              />
            </ZoomableDiagram>
          </View>
        )}
        {imgSource ? (
          <View style={styles.diagramCard}>
            <ZoomableDiagram title={lesson.title} caption={image?.alt}>
              <Image
                source={imgSource}
                accessibilityLabel={image?.alt}
                resizeMode="contain"
                style={styles.diagramImg}
              />
            </ZoomableDiagram>
          </View>
        ) : image?.alt ? (
          <Text style={styles.diagramAlt}>{image.alt}</Text>
        ) : null}
      </View>
    );
  };

  const questions = lesson.practiceSet?.questions || [];
  const currentQuestion = questions[qIndex];
  const stages = currentQuestion
    ? currentQuestion.solutionStages && currentQuestion.solutionStages.length > 0
      ? currentQuestion.solutionStages
      : (currentQuestion.solutionSteps || []).map((explanation, i) => ({
          title: `Step ${i + 1}`,
          explanation,
        }))
    : [];

  const handleCheckPractice = async () => {
    if (!currentQuestion) return;
    if (currentQuestion.fields && currentQuestion.fields.length > 0) {
      const complete = currentQuestion.fields.every((field) => {
        const raw = fieldValues[field.id]?.trim();
        return Boolean(raw) && Number.isFinite(Number(raw));
      });
      if (!complete) {
        setFeedback('Enter a finite numeric value for every field.');
        return;
      }
      const correct = currentQuestion.fields.every(
        (field) => Math.abs(Number(fieldValues[field.id]) - field.value) <= field.absoluteTolerance
      );
      setFeedback(
        correct
          ? 'Correct within tolerance! Review the worked steps below or continue.'
          : 'Not quite. Check moment arms, units, and force equilibrium.'
      );
      if (correct) {
        setRevealedStages(stages.length);
      }
      practiceService.recordPracticeActivity({
        source: 'content',
        itemId: currentQuestion.id,
        title: `${lesson.title} · ${currentQuestion.prompt.slice(0, 48)}`,
        cluster: course.cluster,
        courseId: course.mappedCourseId,
        responseType: 'numeric',
        isCorrect: correct,
        isAssisted: showHint,
        hintsUsed: showHint ? 1 : 0,
        mistakeLabel: correct ? undefined : 'Numeric equilibrium check',
      });
      await practiceService.recordAttemptOutcome(
        currentQuestion.id,
        'template',
        course.cluster,
        `${lesson.title}: ${currentQuestion.prompt.slice(0, 44)}`,
        correct,
        showHint,
        correct ? undefined : 'Numeric check mismatch',
        {
          activityType: 'problem_set',
          assessmentMode: 'checked',
          linkedTargetId: lesson.id,
        }
      );
    } else {
      if (!responseText.trim()) {
        setFeedback('Write your setup or answer first, then reveal and compare.');
        return;
      }
      setRevealedStages(Math.max(1, revealedStages));
      setFeedback('Compare your written reasoning with the worked solution, then mark your self-check.');
    }
  };

  const handleSelfCheck = async (outcome: 'right' | 'review') => {
    if (!currentQuestion) return;
    setSelfChecked(outcome);
    const isCorrect = outcome === 'right';
    practiceService.recordPracticeActivity({
      source: 'content',
      itemId: currentQuestion.id,
      title: `${lesson.title} · ${currentQuestion.prompt.slice(0, 48)}`,
      cluster: course.cluster,
      courseId: course.mappedCourseId,
      responseType: 'self-check',
      isCorrect,
      isAssisted: showHint,
      hintsUsed: showHint ? 1 : 0,
      mistakeLabel: isCorrect ? undefined : 'Self-check needs review',
    });
    await practiceService.recordAttemptOutcome(
      currentQuestion.id,
      'template',
      course.cluster,
      `${lesson.title}: ${currentQuestion.prompt.slice(0, 44)}`,
      isCorrect,
      showHint,
      isCorrect ? undefined : 'Marked for review',
      {
        activityType: 'problem_set',
        assessmentMode: 'self_assessed',
        linkedTargetId: lesson.id,
      }
    );
  };

  const handleNextQuestion = () => {
    if (qIndex + 1 >= questions.length) {
      const doneSnap = practiceTimerService.finishTimer(timerKey);
      setTimerSnap(doneSnap);
      setPracticeFinished(true);
      return;
    }
    setQIndex(qIndex + 1);
    setRevealedStages(0);
    setShowHint(false);
    setResponseText('');
    setFieldValues({});
    setFeedback('');
    setSelfChecked(null);
  };

  const handleAddWorksheetRow = () => {
    if (!lesson.worksheet) return;
    const emptyRow: Record<string, string> = {};
    lesson.worksheet.columns.forEach((col) => {
      emptyRow[col] = '';
    });
    const updated = [...worksheetRows, emptyRow];
    setWorksheetRows(updated);
    curriculumService.saveWorksheetRows(lesson.id, updated);
  };

  const handleUpdateWorksheetCell = (rowIdx: number, col: string, val: string) => {
    const updated = worksheetRows.map((row, idx) =>
      idx === rowIdx ? { ...row, [col]: val } : row
    );
    setWorksheetRows(updated);
    curriculumService.saveWorksheetRows(lesson.id, updated);
  };

  const recallCards = lesson.recallCards || [];
  const activeCard = recallCards[cardIndex];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safe}>
        {/* Top Bar */}
        <View style={styles.navbar}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityLabel="Close">
            <CloseIcon color={colors.ink} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
          <View style={styles.navCenter}>
            <Text style={styles.navEyebrow}>
              {course.id} · {course.cluster}
            </Text>
            <Text style={styles.navTitle} numberOfLines={1}>
              {lesson.title}
            </Text>
          </View>
          <View style={styles.modeSwitch}>
            <TouchableOpacity
              style={[styles.modePill, mode === 'study' && styles.modePillActive]}
              onPress={() => setMode('study')}
            >
              <Text style={[styles.modePillText, mode === 'study' && styles.modePillTextActive]}>
                Study
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modePill, mode === 'practice' && styles.modePillActive]}
              onPress={() => {
                setMode('practice');
                if (!practiceTimerService.getSnapshot(timerKey)) {
                  setShowTimerPrompt(true);
                }
              }}
            >
              <Text
                style={[styles.modePillText, mode === 'practice' && styles.modePillTextActive]}
              >
                Practice
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {mode === 'study' ? (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {/* Study Sub-tabs */}
            <View style={styles.subTabs}>
              {(
                [
                  { id: 'read', label: 'Read' },
                  { id: 'example', label: 'Worked example' },
                  { id: 'cards', label: `Cards (${recallCards.length})` },
                  ...(lesson.worksheet ? [{ id: 'worksheet', label: 'Worksheet' }] : []),
                ] as Array<{ id: typeof studyTab; label: string }>
              ).map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.subTab, studyTab === t.id && styles.subTabActive]}
                  onPress={() => setStudyTab(t.id)}
                >
                  <Text style={[styles.subTabText, studyTab === t.id && styles.subTabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {studyTab === 'read' && (
              <View style={styles.stack}>
                <View style={styles.highlightBox}>
                  <Text style={styles.eyebrow}>WHAT THIS SOLVES</Text>
                  <Text style={styles.lead}>{lesson.whatItSolves}</Text>
                </View>

                {renderDiagram(lesson.workedExample?.image)}

                <View style={styles.card}>
                  <Text style={styles.sectionHeading}>Concept Explanation</Text>
                  <Text selectable style={styles.body}>
                    {lesson.whatItIs}
                  </Text>
                </View>

                {lesson.formulas?.length > 0 && (
                  <View style={styles.card}>
                    <Text style={styles.sectionHeading}>Key Relationships</Text>
                    {lesson.formulas.map((f, i) => (
                      <View key={i} style={styles.formulaBox}>
                        <Text selectable style={styles.formulaText}>
                          {f.expression}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}

                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={() => setStudyTab('example')}
                >
                  <Text style={styles.primaryBtnText}>Walk through worked example</Text>
                </TouchableOpacity>

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={() =>
                      exportStudyPdf({
                        title: lesson.title,
                        courseName: course.title,
                        subtitle: lesson.whatItSolves,
                        equations: lesson.formulas.map((f) => f.expression),
                        bodyText: `${lesson.whatItIs}\n\nWorked Example:\n${lesson.workedExample.prompt}\n\n${lesson.workedExample.solutionStages
                          .map((s, i) => `${i + 1}. ${s.title}: ${s.explanation}`)
                          .join('\n')}\n\nAnswer: ${lesson.workedExample.answer}`,
                      })
                    }
                  >
                    <Text style={styles.secondaryBtnText}>Export PDF</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={() =>
                      exportStudyHtml({
                        title: lesson.title,
                        courseName: course.title,
                        subtitle: lesson.whatItSolves,
                        equations: lesson.formulas.map((f) => f.expression),
                        bodyText: `## Concept\n${lesson.whatItIs}\n\n## Worked Example\n${lesson.workedExample.prompt}\n\n${lesson.workedExample.solutionStages
                          .map((s, i) => `${i + 1}. ${s.title}: ${s.explanation}`)
                          .join('\n')}\n\nAnswer: ${lesson.workedExample.answer}`,
                      })
                    }
                  >
                    <Text style={styles.secondaryBtnText}>Export HTML</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {studyTab === 'example' && (
              <View style={styles.stack}>
                <View style={styles.card}>
                  <Text style={styles.eyebrow}>WORKED EXAMPLE</Text>
                  <Text style={styles.lead}>{lesson.workedExample.prompt}</Text>
                  {renderDiagram(lesson.workedExample.image)}
                </View>

                <View style={styles.card}>
                  <Text style={styles.sectionHeading}>
                    Solution Steps ({Math.min(exampleStepsRevealed, lesson.workedExample.solutionStages.length)}/
                    {lesson.workedExample.solutionStages.length})
                  </Text>
                  {lesson.workedExample.solutionStages
                    .slice(0, exampleStepsRevealed)
                    .map((st, idx) => (
                      <View key={idx} style={styles.stepRow}>
                        <View style={styles.stepBadge}>
                          <Text style={styles.stepBadgeText}>{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.stepTitle}>{st.title}</Text>
                          <Text selectable style={styles.body}>
                            {st.explanation}
                          </Text>
                        </View>
                      </View>
                    ))}

                  {exampleStepsRevealed >= lesson.workedExample.solutionStages.length && (
                    <View style={styles.formulaBox}>
                      <Text style={styles.eyebrow}>ANSWER</Text>
                      <Text selectable style={styles.formulaText}>
                        {lesson.workedExample.answer}
                      </Text>
                    </View>
                  )}
                </View>

                {exampleStepsRevealed < lesson.workedExample.solutionStages.length ? (
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => setExampleStepsRevealed((p) => p + 1)}
                  >
                    <Text style={styles.primaryBtnText}>Reveal next step</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={() => setMode('practice')}
                  >
                    <Text style={styles.primaryBtnText}>
                      Try practice set ({questions.length} activities)
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {studyTab === 'cards' && activeCard && (
              <View style={styles.stack}>
                <AnimatedFlipCard
                  cardKey={activeCard.id}
                  flipped={cardFlipped}
                  onFlipChange={(next) => setCardFlipped(next)}
                  typeLabel={`CARD ${cardIndex + 1} OF ${recallCards.length}`}
                  clusterLabel={course.cluster}
                  prompt={activeCard.front}
                  answer={activeCard.back}
                  height={320}
                />

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[
                      styles.secondaryBtn,
                      { flex: 1, opacity: cardIndex === 0 ? 0.45 : 1 },
                    ]}
                    disabled={cardIndex === 0}
                    onPress={() => {
                      setCardFlipped(false);
                      setCardIndex((prev) => Math.max(0, prev - 1));
                    }}
                  >
                    <Text style={styles.secondaryBtnText}>← Previous</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={() => {
                      setCardFlipped(false);
                      setCardIndex((cardIndex + 1) % recallCards.length);
                    }}
                  >
                    <Text style={styles.secondaryBtnText}>Next →</Text>
                  </TouchableOpacity>
                </View>

                {cardFlipped && (
                  <View style={styles.ratingRow}>
                    {(['Again', 'Hard', 'Good', 'Easy'] as const).map((rating) => (
                      <TouchableOpacity
                        key={rating}
                        style={styles.ratingBtn}
                        onPress={async () => {
                          await practiceService.rateFlashcard(activeCard.id, rating).catch(() => {});
                          setCardFlipped(false);
                          setCardIndex((cardIndex + 1) % recallCards.length);
                        }}
                      >
                        <Text style={styles.ratingBtnText}>{rating}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            )}

            {studyTab === 'worksheet' && lesson.worksheet && (
              <View style={styles.stack}>
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionHeading}>Lab / Field Worksheet</Text>
                      <Text style={styles.meta}>
                        Record your measurements locally for {lesson.title}.
                      </Text>
                    </View>
                    <TouchableOpacity style={styles.smallRoseBtn} onPress={handleAddWorksheetRow}>
                      <PlusIcon color="#FFFFFF" size={14} />
                      <Text style={styles.smallRoseBtnText}>Add row</Text>
                    </TouchableOpacity>
                  </View>

                  {worksheetRows.length === 0 ? (
                    <View style={styles.emptyWorksheet}>
                      <Text style={styles.meta}>
                        Columns: {lesson.worksheet.columns.join(', ')}
                      </Text>
                      <Text style={styles.meta}>Tap "+ Add row" to start entering lab data.</Text>
                    </View>
                  ) : (
                    worksheetRows.map((row, rIdx) => (
                      <View key={rIdx} style={styles.worksheetRowCard}>
                        <Text style={styles.eyebrow}>ROW {rIdx + 1}</Text>
                        {lesson.worksheet!.columns.map((col) => (
                          <View key={col} style={styles.wsField}>
                            <Text style={styles.wsColLabel}>{col}</Text>
                            <TextInput
                              style={styles.wsInput}
                              placeholder={`Enter ${col}`}
                              placeholderTextColor={colors.muted}
                              value={row[col] || ''}
                              onChangeText={(val) => handleUpdateWorksheetCell(rIdx, col, val)}
                            />
                          </View>
                        ))}
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}
          </ScrollView>
        ) : (
          /* ================= PRACTICE MODE ================= */
          <View style={{ flex: 1 }}>
            <PracticeTimerBar
              snapshot={timerSnap}
              allowPauseResume={!practiceFinished}
              onPauseToggle={() => {
                if (!timerSnap) return;
                setTimerSnap(
                  timerSnap.isPaused
                    ? practiceTimerService.resumeTimer(timerKey)
                    : practiceTimerService.pauseTimer(timerKey)
                );
              }}
            />

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {practiceFinished ? (
                <View style={styles.finishCard}>
                  <View style={styles.finishCircle}>
                    <CheckIcon color="#FFFFFF" size={28} strokeWidth={3} />
                  </View>
                  <Text style={styles.navTitle}>Practice Set Complete</Text>
                  <Text style={styles.meta}>
                    You completed all {questions.length} activities in {lesson.title}.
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
                  <TouchableOpacity style={styles.primaryBtn} onPress={onClose}>
                    <Text style={styles.primaryBtnText}>Back to course</Text>
                  </TouchableOpacity>
                </View>
              ) : currentQuestion ? (
                <View style={styles.stack}>
                  {/* Progress + Change Timer button */}
                  <View style={styles.rowBetween}>
                    <Text style={styles.eyebrow}>
                      ACTIVITY {qIndex + 1} OF {questions.length} ·{' '}
                      {currentQuestion.mode === 'guided'
                        ? 'GUIDED'
                        : currentQuestion.mode === 'independent'
                        ? 'INDEPENDENT'
                        : 'HINTS AVAILABLE'}
                    </Text>
                    <TouchableOpacity
                      style={styles.timerChip}
                      onPress={() => setShowTimerPrompt(true)}
                    >
                      <ClockIcon color={colors.roseText} size={13} />
                      <Text style={styles.timerChipText}>Change timer</Text>
                    </TouchableOpacity>
                  </View>

                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${((qIndex + 1) / questions.length) * 100}%` },
                    ]}
                  />
                </View>

                {/* Question card */}
                <View style={styles.card}>
                  <Text style={styles.sectionHeading}>Problem</Text>
                  <Text style={styles.body}>{currentQuestion.prompt}</Text>
                  {renderDiagram(currentQuestion.image, currentQuestion.diagram)}
                </View>

                {/* Response panel */}
                <View style={styles.card}>
                  <Text style={styles.sectionHeading}>Your Solution</Text>
                  {currentQuestion.fields && currentQuestion.fields.length > 0 ? (
                    currentQuestion.fields.map((f) => (
                      <View key={f.id} style={styles.fieldRow}>
                        <Text style={styles.fieldLabel}>
                          {f.id} ({f.unit})
                        </Text>
                        <TextInput
                          style={styles.input}
                          keyboardType="decimal-pad"
                          placeholder={`Enter ${f.id} in ${f.unit}`}
                          placeholderTextColor={colors.muted}
                          value={fieldValues[f.id] ?? ''}
                          onChangeText={(val) => setFieldValues({ ...fieldValues, [f.id]: val })}
                        />
                      </View>
                    ))
                  ) : (
                    <>
                      <Text style={styles.meta}>
                        Write your setup or numeric answer, then reveal the worked solution to self-check.
                      </Text>
                      <TextInput
                        style={[styles.input, styles.textArea]}
                        multiline
                        placeholder="Start with given values and governing relationship..."
                        placeholderTextColor={colors.muted}
                        value={responseText}
                        onChangeText={setResponseText}
                      />
                    </>
                  )}

                  {!!feedback && <Text style={styles.feedbackText}>{feedback}</Text>}

                  <View style={styles.actionsStack}>
                    <TouchableOpacity style={styles.primaryBtn} onPress={handleCheckPractice}>
                      <Text style={styles.primaryBtnText}>
                        {currentQuestion.fields?.length ? 'Check numeric answers' : 'Compare with solution'}
                      </Text>
                    </TouchableOpacity>

                    <View style={styles.rowGap}>
                      {currentQuestion.hint && (
                        <TouchableOpacity
                          style={[styles.secondaryBtn, { flex: 1 }]}
                          onPress={() => setShowHint(!showHint)}
                        >
                          <LightbulbIcon color={colors.roseText} size={15} />
                          <Text style={styles.secondaryBtnText}>
                            {showHint ? 'Hide hint' : 'Hint'}
                          </Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { flex: 1 }]}
                        onPress={() => setRevealedStages(Math.min(revealedStages + 1, stages.length))}
                      >
                        <Text style={styles.secondaryBtnText}>
                          {revealedStages === 0
                            ? 'Show step 1'
                            : revealedStages < stages.length
                            ? `Next step (${revealedStages}/${stages.length})`
                            : 'All steps shown'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {showHint && currentQuestion.hint && (
                    <View style={styles.hintBox}>
                      <Text style={styles.eyebrow}>HINT</Text>
                      <Text style={styles.body}>{currentQuestion.hint}</Text>
                    </View>
                  )}
                </View>

                {/* Revealed solution stages */}
                {revealedStages > 0 && (
                  <View style={styles.card}>
                    <Text style={styles.sectionHeading}>Worked Solution</Text>
                    {stages.slice(0, revealedStages).map((st, idx) => (
                      <View key={idx} style={styles.stepRow}>
                        <View style={styles.stepBadge}>
                          <Text style={styles.stepBadgeText}>{idx + 1}</Text>
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.stepTitle}>{st.title}</Text>
                          <Text selectable style={styles.body}>
                            {st.explanation}
                          </Text>
                        </View>
                      </View>
                    ))}

                    {revealedStages >= stages.length && (
                      <View style={styles.stackSmall}>
                        <View style={styles.formulaBox}>
                          <Text style={styles.eyebrow}>FINAL ANSWER</Text>
                          <Text selectable style={styles.formulaText}>
                            {currentQuestion.answer}
                          </Text>
                        </View>

                        {!currentQuestion.fields?.length && (
                          <View style={styles.rowGap}>
                            <TouchableOpacity
                              style={[
                                styles.selfCheckBtn,
                                selfChecked === 'right' && styles.selfCheckBtnActiveGreen,
                              ]}
                              onPress={() => handleSelfCheck('right')}
                            >
                              <Text style={styles.selfCheckText}>Got it right</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.selfCheckBtn,
                                selfChecked === 'review' && styles.selfCheckBtnActiveRose,
                              ]}
                              onPress={() => handleSelfCheck('review')}
                            >
                              <Text style={styles.selfCheckText}>Needs review</Text>
                            </TouchableOpacity>
                          </View>
                        )}

                        <TouchableOpacity style={styles.primaryBtn} onPress={handleNextQuestion}>
                          <Text style={styles.primaryBtnText}>
                            {qIndex + 1 >= questions.length ? 'Finish set' : 'Next activity'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                )}
              </View>
            ) : null}
          </ScrollView>
          </View>
        )}

        <PracticeTimerPreStartModal
          visible={visible && mode === 'practice' && showTimerPrompt}
          setTitle={lesson.title}
          subtitle={`${course.title} · ${questions.length} questions`}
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
          visible={Boolean(mode === 'practice' && !practiceFinished && timerSnap?.isExpired)}
          setTitle={lesson.title}
          activeTimeSpentSeconds={timerSnap?.activeTimeSpentSeconds || 0}
          onContinueUntimed={() => setTimerSnap(practiceTimerService.continueUntimed(timerKey))}
          onAddTime={(mins) => setTimerSnap(practiceTimerService.addExtraTime(timerKey, mins))}
          onFinishAndReview={() => {
            setTimerSnap(practiceTimerService.finishTimer(timerKey));
            setPracticeFinished(true);
          }}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  navbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.screenPaddingHorizontal,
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
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCenter: { flex: 1, minWidth: 0 },
  navEyebrow: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  navTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 3,
  },
  modePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  modePillActive: {
    backgroundColor: colors.rose,
  },
  modePillText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
  },
  modePillTextActive: {
    color: '#FFFFFF',
  },
  scrollContent: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    padding: spacing.screenPaddingHorizontal,
    paddingBottom: 40,
    gap: 14,
  },
  subTabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  subTab: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.chip,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  subTabActive: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  subTabText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  subTabTextActive: {
    color: colors.roseText,
    fontFamily: typography.fontFamily.bold,
  },
  stack: { gap: 14 },
  stackSmall: { gap: 10 },
  highlightBox: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 14,
    gap: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.card,
    padding: 16,
    gap: 10,
  },
  eyebrow: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.7,
  },
  sectionHeading: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  lead: {
    fontSize: 15,
    fontFamily: typography.fontFamily.medium,
    color: colors.ink,
    lineHeight: 22,
  },
  body: {
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
    lineHeight: 21,
  },
  meta: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
    lineHeight: 18,
  },
  formulaBox: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    padding: 12,
    gap: 4,
  },
  formulaText: {
    fontFamily: typography.fontFamily.monoMedium,
    fontSize: 14,
    color: colors.ink,
  },
  diagramCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 10,
    gap: 6,
  },
  diagramImg: {
    width: '100%',
    aspectRatio: 1.65,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
  },
  diagramAlt: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.bg,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.pinkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  stepTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  primaryBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.button,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
  },
  secondaryBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.button,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: {
    color: colors.roseText,
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  flashcard: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardLarge,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 20,
    minHeight: 220,
    justifyContent: 'center',
    gap: 14,
  },
  flashFront: {
    fontSize: 18,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
    lineHeight: 26,
  },
  flashBackWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    paddingTop: 12,
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
  },
  ratingRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ratingBtn: {
    flex: 1,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingVertical: 10,
    alignItems: 'center',
  },
  ratingBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.pinkTrack,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.rose,
    borderRadius: 3,
  },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
  },
  timerChipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.roseText,
  },
  fieldRow: { gap: 4 },
  fieldLabel: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.pinkInput,
    borderRadius: radii.input,
    backgroundColor: colors.bg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  feedbackText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.roseText,
  },
  actionsStack: { gap: 8 },
  hintBox: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.chip,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  selfCheckBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
    borderRadius: radii.chip,
    paddingVertical: 11,
    alignItems: 'center',
  },
  selfCheckBtnActiveGreen: {
    backgroundColor: '#E6F8EF',
    borderColor: '#10B981',
  },
  selfCheckBtnActiveRose: {
    backgroundColor: colors.pinkSoft,
    borderColor: colors.rose,
  },
  selfCheckText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  finishCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.cardLarge,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 28,
    alignItems: 'center',
    gap: 12,
    marginTop: 24,
  },
  finishCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallRoseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.rose,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.chip,
  },
  smallRoseBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
  },
  emptyWorksheet: {
    backgroundColor: colors.bg,
    borderRadius: radii.chip,
    padding: 12,
    gap: 4,
  },
  worksheetRowCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 12,
    gap: 8,
  },
  wsField: { gap: 3 },
  wsColLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.monoMedium,
    color: colors.muted,
  },
  wsInput: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkInput,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: colors.ink,
  },
});
