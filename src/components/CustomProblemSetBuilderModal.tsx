import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, radii, typography } from '../theme';
import {
  Chapter,
  Course,
  CustomProblemSet,
  ProblemSetAnswerType,
  ProblemSetQuestion,
  ProblemSetSolutionStep,
} from '../types';
import { courseService } from '../services/courseService';
import { problemSetService } from '../services/problemSetService';
import { getSupportedModesForSet, PROBLEM_SET_FORMAT, PROBLEM_SET_SCHEMA_VERSION } from '../utils/problemSetImport';
import { ProblemSetPlayerModal } from './ProblemSetPlayerModal';
import { CloseIcon, PlusIcon, TrashIcon } from './Icons';

interface CustomProblemSetBuilderModalProps {
  visible: boolean;
  courses: Course[];
  editingSet?: CustomProblemSet | null;
  onClose: () => void;
  onSaved?: (savedSet: CustomProblemSet) => void;
}

function makeBlankQuestion(index: number): ProblemSetQuestion {
  return {
    id: `q-${Date.now()}-${index}`,
    statement: '',
    givenValues: '',
    diagramDescription: '',
    answerType: 'numeric',
    unit: 'kN',
    tolerance: 0.05,
    choices: [
      { label: 'A', text: '' },
      { label: 'B', text: '' },
      { label: 'C', text: '' },
      { label: 'D', text: '' },
    ],
    correctChoiceLabel: 'A',
    hints: [],
    solutionSteps: [],
  };
}

export const CustomProblemSetBuilderModal: React.FC<CustomProblemSetBuilderModalProps> = ({
  visible,
  courses,
  editingSet,
  onClose,
  onSaved,
}) => {
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || 'structural');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterId, setChapterId] = useState<string | undefined>(undefined);
  const [topic, setTopic] = useState('');
  const [sourceMaterialTitle, setSourceMaterialTitle] = useState('');
  const [questions, setQuestions] = useState<ProblemSetQuestion[]>([makeBlankQuestion(1)]);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // Sub-builders for active question
  const [hintDraft, setHintDraft] = useState('');
  const [stepTitleDraft, setStepTitleDraft] = useState('');
  const [stepEqDraft, setStepEqDraft] = useState('');
  const [stepExpDraft, setStepExpDraft] = useState('');
  const [numericDraft, setNumericDraft] = useState('');
  const [tolDraft, setTolDraft] = useState('0.05');

  useEffect(() => {
    if (!visible) return;
    if (editingSet) {
      setTitle(editingSet.title);
      setCourseId(editingSet.courseId || courses[0]?.id || 'structural');
      setChapterId(editingSet.chapterId);
      setTopic(editingSet.topic);
      setSourceMaterialTitle(editingSet.sourceMaterialTitle || '');
      setQuestions(
        editingSet.questions.length > 0 ? editingSet.questions : [makeBlankQuestion(1)]
      );
      setActiveQIndex(0);
    } else {
      setTitle('');
      setCourseId(courses[0]?.id || 'structural');
      setChapterId(undefined);
      setTopic('');
      setSourceMaterialTitle('');
      setQuestions([makeBlankQuestion(1)]);
      setActiveQIndex(0);
    }
    setErrorMsg(null);
    setStatusNotice(null);
    setHintDraft('');
    setStepTitleDraft('');
    setStepEqDraft('');
    setStepExpDraft('');
  }, [visible, editingSet?.id, courses]);

  useEffect(() => {
    if (!visible || !courseId) return;
    courseService.getChaptersByCourse(courseId).then((chs) => {
      setChapters(chs);
      if (chs.length > 0 && !chs.some((c) => c.id === chapterId)) {
        setChapterId(chs[0].id);
      }
    });
  }, [visible, courseId]);

  const activeQ = questions[activeQIndex] || questions[0];

  useEffect(() => {
    if (activeQ) {
      setNumericDraft(
        typeof activeQ.correctNumeric === 'number' ? String(activeQ.correctNumeric) : ''
      );
      setTolDraft(typeof activeQ.tolerance === 'number' ? String(activeQ.tolerance) : '0.05');
    }
  }, [activeQIndex, activeQ?.id]);

  const supported = useMemo(() => getSupportedModesForSet(questions), [questions]);

  if (!visible) return null;

  const updateActiveQ = (patch: Partial<ProblemSetQuestion>) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === activeQIndex ? { ...q, ...patch } : q))
    );
  };

  const handlePickDiagramImage = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setStatusNotice('Diagram file upload uses web image picker; describe diagrams in text on native.');
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          updateActiveQ({ diagramDataUrl: reader.result });
        }
      };
      reader.readAsDataURL(f);
    };
    input.click();
  };

  const handleAddHint = () => {
    if (!hintDraft.trim() || !activeQ) return;
    updateActiveQ({ hints: [...activeQ.hints, hintDraft.trim()] });
    setHintDraft('');
  };

  const handleAddStep = () => {
    if (!activeQ || (!stepExpDraft.trim() && !stepEqDraft.trim())) return;
    const newStep: ProblemSetSolutionStep = {
      id: `step-${Date.now()}-${activeQ.solutionSteps.length + 1}`,
      title: stepTitleDraft.trim() || `Step ${activeQ.solutionSteps.length + 1}`,
      equation: stepEqDraft.trim() || undefined,
      explanation: stepExpDraft.trim(),
    };
    updateActiveQ({ solutionSteps: [...activeQ.solutionSteps, newStep] });
    setStepTitleDraft('');
    setStepEqDraft('');
    setStepExpDraft('');
  };

  const buildSetPayload = (status: 'draft' | 'published'): CustomProblemSet => {
    const course = courses.find((c) => c.id === courseId);
    const now = new Date().toISOString();
    return {
      id: editingSet?.id || `pset-${Date.now()}`,
      schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
      format: PROBLEM_SET_FORMAT,
      title: title.trim() || 'Untitled Problem Set',
      courseId,
      chapterId,
      topic: topic.trim() || title.trim() || 'General',
      cluster: course?.cluster || 'PSAD',
      sourceMaterialTitle: sourceMaterialTitle.trim() || undefined,
      linkedSourceId: editingSet?.linkedSourceId,
      origin: editingSet?.origin || 'manual',
      status,
      questions,
      createdAt: editingSet?.createdAt || now,
      updatedAt: now,
    };
  };

  const validateForPublish = (): string | null => {
    if (!title.trim()) return 'Enter a set title before publishing.';
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.statement.trim()) return `Question ${i + 1}: enter a problem statement.`;
      if (q.answerType === 'numeric' && !Number.isFinite(q.correctNumeric)) {
        return `Question ${i + 1}: numeric questions require a valid correct numeric value.`;
      }
      if (q.answerType === 'multiple_choice') {
        const validChoices = (q.choices || []).filter((c) => c.text.trim());
        if (validChoices.length < 2) {
          return `Question ${i + 1}: add at least 2 answer choices.`;
        }
        if (!q.correctChoiceLabel || !validChoices.some((c) => c.label === q.correctChoiceLabel)) {
          return `Question ${i + 1}: select a valid correct choice letter.`;
        }
      }
    }
    return null;
  };

  const handleSave = (status: 'draft' | 'published') => {
    if (status === 'published') {
      const err = validateForPublish();
      if (err) {
        setErrorMsg(err);
        return;
      }
    } else if (!title.trim()) {
      setErrorMsg('Enter at least a working title to save a draft.');
      return;
    }

    const saved = problemSetService.saveUserSet(buildSetPayload(status), 'replace');
    setErrorMsg(null);
    onSaved?.(saved);
    onClose();
  };

  const handleExport = () => {
    const json = problemSetService.exportSetAsJson(buildSetPayload('published'));
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(title.trim() || 'problem-set').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusNotice('Exported versioned JSON backup.');
    } else {
      Share.share({ title: title || 'Problem Set JSON', message: json }).catch(() => {});
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {editingSet ? 'Edit Problem Set' : 'Create Problem Set'}
          </Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {!!errorMsg && (
            <View style={styles.errBox}>
              <Text style={styles.errText}>{errorMsg}</Text>
            </View>
          )}
          {!!statusNotice && (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>{statusNotice}</Text>
            </View>
          )}

          {/* Set Details */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>SET METADATA</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Problem set title (e.g. Overhanging Beam Reactions)"
              placeholderTextColor={colors.muted}
            />

            <Text style={styles.subLabel}>CLASS</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {courses.map((c) => {
                const active = c.id === courseId;
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setCourseId(c.id)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {chapters.length > 0 && (
              <>
                <Text style={styles.subLabel}>CHAPTER</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                  {chapters.map((ch) => {
                    const active = ch.id === chapterId;
                    return (
                      <TouchableOpacity
                        key={ch.id}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setChapterId(ch.id)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{ch.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <TextInput
              style={styles.input}
              value={topic}
              onChangeText={setTopic}
              placeholder="Topic (e.g. Beam Support Reactions)"
              placeholderTextColor={colors.muted}
            />
            <TextInput
              style={styles.input}
              value={sourceMaterialTitle}
              onChangeText={setSourceMaterialTitle}
              placeholder="Optional source material reference (PDF stays linked separately)"
              placeholderTextColor={colors.muted}
            />

            <View style={styles.supportedBox}>
              <Text style={styles.supportedTitle}>
                Supported modes (based on current questions):
              </Text>
              <Text style={styles.supportedList}>{supported.modes.join(' · ')}</Text>
            </View>
          </View>

          {/* Question Selector Strip */}
          <View style={styles.qTabsRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {questions.map((q, idx) => (
                <TouchableOpacity
                  key={q.id}
                  style={[styles.chip, idx === activeQIndex && styles.chipActive]}
                  onPress={() => setActiveQIndex(idx)}
                >
                  <Text style={[styles.chipText, idx === activeQIndex && styles.chipTextActive]}>
                    Q{idx + 1}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                style={styles.addQChip}
                onPress={() => {
                  const next = [...questions, makeBlankQuestion(questions.length + 1)];
                  setQuestions(next);
                  setActiveQIndex(next.length - 1);
                }}
              >
                <PlusIcon color={colors.roseText} size={13} />
                <Text style={styles.addQChipText}>Add question</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          {/* Active Question Editor */}
          {activeQ && (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionLabel}>QUESTION {activeQIndex + 1}</Text>
                {questions.length > 1 && (
                  <TouchableOpacity
                    onPress={() => {
                      const next = questions.filter((_, idx) => idx !== activeQIndex);
                      setQuestions(next);
                      setActiveQIndex(Math.max(0, activeQIndex - 1));
                    }}
                  >
                    <TrashIcon color={colors.roseText} size={16} />
                  </TouchableOpacity>
                )}
              </View>

              <TextInput
                style={[styles.input, styles.textArea]}
                multiline
                value={activeQ.statement}
                onChangeText={(txt) => updateActiveQ({ statement: txt })}
                placeholder="Problem statement..."
                placeholderTextColor={colors.muted}
              />

              <TextInput
                style={styles.input}
                value={activeQ.givenValues || ''}
                onChangeText={(txt) => updateActiveQ({ givenValues: txt })}
                placeholder="Given values & units (e.g. L = 8 m, w = 4 kN/m)"
                placeholderTextColor={colors.muted}
              />

              {/* Optional Diagram */}
              <Text style={styles.subLabel}>DIAGRAM (OPTIONAL)</Text>
              <View style={styles.rowGap}>
                <TouchableOpacity style={styles.secondaryChipBtn} onPress={handlePickDiagramImage}>
                  <Text style={styles.secondaryChipBtnText}>
                    {activeQ.diagramDataUrl ? 'Replace diagram image' : 'Attach diagram image'}
                  </Text>
                </TouchableOpacity>
                {activeQ.diagramDataUrl && (
                  <TouchableOpacity
                    style={styles.secondaryChipBtn}
                    onPress={() => updateActiveQ({ diagramDataUrl: undefined })}
                  >
                    <Text style={styles.secondaryChipBtnText}>Remove image</Text>
                  </TouchableOpacity>
                )}
              </View>
              {activeQ.diagramDataUrl && (
                <Image
                  source={{ uri: activeQ.diagramDataUrl }}
                  resizeMode="contain"
                  style={styles.previewImg}
                />
              )}
              <TextInput
                style={styles.input}
                value={activeQ.diagramDescription || ''}
                onChangeText={(txt) => updateActiveQ({ diagramDescription: txt })}
                placeholder="Diagram text description / alt text"
                placeholderTextColor={colors.muted}
              />

              {/* Answer Type */}
              <Text style={styles.subLabel}>ANSWER TYPE</Text>
              <View style={styles.chipsRow}>
                {(
                  [
                    { id: 'numeric', label: 'Numeric' },
                    { id: 'multiple_choice', label: 'Multiple choice' },
                    { id: 'self_check', label: 'Self-check' },
                  ] as Array<{ id: ProblemSetAnswerType; label: string }>
                ).map((at) => {
                  const active = activeQ.answerType === at.id;
                  return (
                    <TouchableOpacity
                      key={at.id}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => updateActiveQ({ answerType: at.id })}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>{at.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {activeQ.answerType === 'numeric' && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    keyboardType="numeric"
                    value={numericDraft}
                    onChangeText={(txt) => {
                      setNumericDraft(txt);
                      const num = Number(txt.trim());
                      updateActiveQ({
                        correctNumeric: txt.trim() !== '' && Number.isFinite(num) ? num : undefined,
                      });
                    }}
                    placeholder="Correct value"
                    placeholderTextColor={colors.muted}
                  />
                  <TextInput
                    style={[styles.input, { width: 82 }]}
                    value={activeQ.unit || ''}
                    onChangeText={(txt) => updateActiveQ({ unit: txt })}
                    placeholder="Unit (kN)"
                    placeholderTextColor={colors.muted}
                  />
                  <TextInput
                    style={[styles.input, { width: 82 }]}
                    keyboardType="numeric"
                    value={tolDraft}
                    onChangeText={(txt) => {
                      setTolDraft(txt);
                      const num = Number(txt.trim());
                      if (Number.isFinite(num) && num >= 0) updateActiveQ({ tolerance: num });
                    }}
                    placeholder="±Tol"
                    placeholderTextColor={colors.muted}
                  />
                </View>
              )}

              {activeQ.answerType === 'multiple_choice' && (
                <View style={{ gap: 6 }}>
                  {(activeQ.choices || []).map((c, idx) => {
                    const isCorr = activeQ.correctChoiceLabel === c.label;
                    return (
                      <View key={c.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <TouchableOpacity
                          style={[styles.choiceCorrBtn, isCorr && styles.choiceCorrBtnActive]}
                          onPress={() => updateActiveQ({ correctChoiceLabel: c.label })}
                        >
                          <Text style={[styles.chipText, isCorr && styles.chipTextActive]}>
                            {c.label}
                          </Text>
                        </TouchableOpacity>
                        <TextInput
                          style={[styles.input, { flex: 1 }]}
                          value={c.text}
                          onChangeText={(txt) => {
                            const updated = (activeQ.choices || []).map((item, ci) =>
                              ci === idx ? { ...item, text: txt } : item
                            );
                            updateActiveQ({ choices: updated });
                          }}
                          placeholder={`Option ${c.label}`}
                          placeholderTextColor={colors.muted}
                        />
                      </View>
                    );
                  })}
                  <Text style={styles.helperText}>Tap letter pill to mark the correct choice.</Text>
                </View>
              )}

              {activeQ.answerType === 'self_check' && (
                <TextInput
                  style={[styles.input, styles.textArea]}
                  multiline
                  value={activeQ.expectedSelfCheckAnswer || ''}
                  onChangeText={(txt) => updateActiveQ({ expectedSelfCheckAnswer: txt })}
                  placeholder="Optional reference answer shown after self-check reveal..."
                  placeholderTextColor={colors.muted}
                />
              )}

              {/* Progressive Hints */}
              <Text style={styles.subLabel}>PROGRESSIVE HINTS ({activeQ.hints.length})</Text>
              {activeQ.hints.map((h, i) => (
                <View key={i} style={styles.listRow}>
                  <Text style={styles.listRowText}>
                    {i + 1}. {h}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      updateActiveQ({ hints: activeQ.hints.filter((_, idx) => idx !== i) })
                    }
                  >
                    <TrashIcon color={colors.roseText} size={14} />
                  </TouchableOpacity>
                </View>
              ))}
              <View style={styles.rowGap}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={hintDraft}
                  onChangeText={setHintDraft}
                  placeholder="Add a progressive hint..."
                  placeholderTextColor={colors.muted}
                />
                <TouchableOpacity style={styles.miniAddBtn} onPress={handleAddHint}>
                  <Text style={styles.miniAddBtnText}>Add</Text>
                </TouchableOpacity>
              </View>

              {/* Ordered Solution Steps */}
              <Text style={styles.subLabel}>
                ORDERED SOLUTION STEPS ({activeQ.solutionSteps.length}) — ENABLES GUIDED MODE
              </Text>
              {activeQ.solutionSteps.map((st, i) => (
                <View key={st.id} style={styles.listRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepTitleText}>
                      {i + 1}. {st.title} {st.equation ? `· ${st.equation}` : ''}
                    </Text>
                    {!!st.explanation && <Text style={styles.helperText}>{st.explanation}</Text>}
                  </View>
                  <TouchableOpacity
                    onPress={() =>
                      updateActiveQ({
                        solutionSteps: activeQ.solutionSteps.filter((_, idx) => idx !== i),
                      })
                    }
                  >
                    <TrashIcon color={colors.roseText} size={14} />
                  </TouchableOpacity>
                </View>
              ))}

              <View style={styles.stepBuilder}>
                <TextInput
                  style={styles.input}
                  value={stepTitleDraft}
                  onChangeText={setStepTitleDraft}
                  placeholder="Step title (e.g. Sum moments about A)"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={stepEqDraft}
                  onChangeText={setStepEqDraft}
                  placeholder="Equation (optional, e.g. By(6) - 12(2) = 0)"
                  placeholderTextColor={colors.muted}
                />
                <TextInput
                  style={styles.input}
                  value={stepExpDraft}
                  onChangeText={setStepExpDraft}
                  placeholder="Step explanation"
                  placeholderTextColor={colors.muted}
                />
                <TouchableOpacity style={styles.secondaryChipBtn} onPress={handleAddStep}>
                  <PlusIcon color={colors.roseText} size={13} />
                  <Text style={styles.secondaryChipBtnText}>Add solution step</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionsStack}>
            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => handleSave('draft')}
              >
                <Text style={styles.secondaryBtnText}>Save Draft</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => setShowPreview(true)}
              >
                <Text style={styles.secondaryBtnText}>Preview Student View</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.rowGap}>
              <TouchableOpacity
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={handleExport}
              >
                <Text style={styles.secondaryBtnText}>Export JSON</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryBtn, { flex: 1.4 }]}
                onPress={() => handleSave('published')}
              >
                <Text style={styles.primaryBtnText}>Save to Practice</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>

        <ProblemSetPlayerModal
          visible={showPreview}
          problemSet={buildSetPayload('draft')}
          previewMode
          onClose={() => setShowPreview(false)}
        />
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  headerTitle: { fontSize: 17, fontFamily: typography.fontFamily.bold, color: colors.ink },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { padding: 16, gap: 12, paddingBottom: 40 },
  errBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 10,
  },
  errText: { fontSize: 12.5, fontFamily: typography.fontFamily.medium, color: '#B91C1C' },
  noticeBox: {
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#86EFAC',
    borderRadius: 12,
    padding: 10,
  },
  noticeText: { fontSize: 12.5, fontFamily: typography.fontFamily.medium, color: '#15803D' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  subLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.bold,
    color: colors.muted,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  chipsRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  chip: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colors.rose, borderColor: colors.rose },
  chipText: { fontSize: 12, fontFamily: typography.fontFamily.medium, color: colors.ink },
  chipTextActive: { color: '#FFFFFF', fontFamily: typography.fontFamily.bold },
  supportedBox: {
    backgroundColor: colors.pinkSoft,
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  supportedTitle: { fontSize: 11, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  supportedList: { fontSize: 12.5, fontFamily: typography.fontFamily.medium, color: colors.ink },
  qTabsRow: { flexDirection: 'row', alignItems: 'center' },
  addQChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addQChipText: { fontSize: 12, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  secondaryChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  secondaryChipBtnText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  previewImg: { width: '100%', height: 150, borderRadius: 10, backgroundColor: '#FFFFFF' },
  choiceCorrBtn: {
    width: 34,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceCorrBtnActive: { backgroundColor: colors.rose, borderColor: colors.rose },
  helperText: { fontSize: 11.5, fontFamily: typography.fontFamily.regular, color: colors.muted },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 9,
  },
  listRowText: { flex: 1, fontSize: 12.5, fontFamily: typography.fontFamily.regular, color: colors.ink },
  stepTitleText: { fontSize: 12.5, fontFamily: typography.fontFamily.bold, color: colors.ink },
  miniAddBtn: {
    backgroundColor: colors.rose,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  miniAddBtnText: { fontSize: 12.5, fontFamily: typography.fontFamily.bold, color: '#FFFFFF' },
  stepBuilder: {
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  actionsStack: { gap: 8, marginTop: 4 },
  secondaryBtn: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 13.5, fontFamily: typography.fontFamily.bold, color: colors.ink },
  primaryBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 14, fontFamily: typography.fontFamily.bold, color: '#FFFFFF' },
});
