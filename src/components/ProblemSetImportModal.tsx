import React, { useEffect, useState } from 'react';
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
  ProblemSetOrigin,
  ProblemSetQuestion,
  Source,
} from '../types';
import { courseService } from '../services/courseService';
import { problemSetService } from '../services/problemSetService';
import {
  EXAMPLE_PROBLEM_SET_HTML,
  extractFromPlainTextDraft,
  getSupportedModesForSet,
  parseHtmlToDraftSet,
  parsePdfToDraftSet,
  parseZipProblemSet,
  PROBLEM_SET_FORMAT,
  PROBLEM_SET_SCHEMA_DOC,
  PROBLEM_SET_SCHEMA_VERSION,
  validateAndParseProblemSetJson,
} from '../utils/problemSetImport';
import { CloseIcon } from './Icons';

interface ProblemSetImportModalProps {
  visible: boolean;
  courses: Course[];
  onClose: () => void;
  onImported?: (savedSet: CustomProblemSet) => void;
  onOpenOriginalInStudy?: (source: Source) => void;
}

export const ProblemSetImportModal: React.FC<ProblemSetImportModalProps> = ({
  visible,
  courses,
  onClose,
  onImported,
  onOpenOriginalInStudy,
}) => {
  const [step, setStep] = useState<'select' | 'review'>('select');
  const [origin, setOrigin] = useState<ProblemSetOrigin>('json');
  const [rawPaste, setRawPaste] = useState('');
  const [pasteMode, setPasteMode] = useState<'json' | 'text'>('json');

  const [setIdDraft, setSetIdDraft] = useState('');
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || 'structural');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterId, setChapterId] = useState<string | undefined>(undefined);
  const [topic, setTopic] = useState('');
  const [questions, setQuestions] = useState<ProblemSetQuestion[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [duplicateStrategy, setDuplicateStrategy] = useState<'replace' | 'new_id'>('new_id');

  // Original attached PDF/HTML source kept separately in Study
  const [attachedFileMeta, setAttachedFileMeta] = useState<{
    fileName: string;
    fileExt: string;
    mimeType?: string;
    fileDataUrl?: string;
    rawHtml?: string;
    noteBody?: string;
  } | null>(null);
  const [canOpenInStudyViewer, setCanOpenInStudyViewer] = useState(false);

  useEffect(() => {
    if (visible) {
      setStep('select');
      setRawPaste('');
      setSetIdDraft('');
      setTitle('');
      setCourseId(courses[0]?.id || 'structural');
      setChapterId(undefined);
      setTopic('');
      setQuestions([]);
      setWarnings([]);
      setErrors([]);
      setAttachedFileMeta(null);
      setCanOpenInStudyViewer(false);
    }
  }, [visible, courses]);

  useEffect(() => {
    if (!visible || !courseId) return;
    courseService.getChaptersByCourse(courseId).then((chs) => {
      setChapters(chs);
      if (chs.length > 0 && !chs.some((c) => c.id === chapterId)) {
        setChapterId(chs[0].id);
      }
    });
  }, [visible, courseId]);

  if (!visible) return null;

  const downloadTemplate = (filename: string, content: string, mime: string) => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else {
      Share.share({ title: filename, message: content }).catch(() => {});
    }
  };

  const handleSelectFile = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setErrors(['On native devices without document picker installed, paste JSON or extracted problem text below.']);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.zip,.pdf,.html,.htm,.txt';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setErrors([]);
      setWarnings([]);
      const lower = file.name.toLowerCase();

      const dataUrl = await new Promise<string | undefined>((res) => {
        const r = new FileReader();
        r.onload = () => res(typeof r.result === 'string' ? r.result : undefined);
        r.onerror = () => res(undefined);
        r.readAsDataURL(file);
      });

      if (lower.endsWith('.json')) {
        const text = await file.text();
        const res = validateAndParseProblemSetJson(text);
        if (!res.ok || !res.set) {
          setErrors(res.errors);
          return;
        }
        setOrigin('json');
        setSetIdDraft(res.set.id);
        setTitle(res.set.title);
        setTopic(res.set.topic);
        setQuestions(res.set.questions);
        setAttachedFileMeta({ fileName: file.name, fileExt: 'JSON', mimeType: file.type, noteBody: text });
        setStep('review');
        return;
      }

      if (lower.endsWith('.zip')) {
        const buf = await file.arrayBuffer();
        const res = await parseZipProblemSet(buf);
        if (!res.ok || !res.set) {
          setErrors(res.errors);
          return;
        }
        setOrigin('zip');
        setSetIdDraft(res.set.id);
        setTitle(res.set.title);
        setTopic(res.set.topic);
        setQuestions(res.set.questions);
        setAttachedFileMeta({ fileName: file.name, fileExt: 'ZIP', mimeType: file.type, fileDataUrl: dataUrl });
        setStep('review');
        return;
      }

      if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        const rawHtml = await file.text();
        const res = parseHtmlToDraftSet(rawHtml);
        setOrigin('html');
        setTitle(res.title);
        setTopic(res.title);
        setSetIdDraft(`html-${Date.now()}`);
        setAttachedFileMeta({
          fileName: file.name,
          fileExt: 'HTML',
          mimeType: file.type || 'text/html',
          fileDataUrl: dataUrl,
          rawHtml,
        });
        setCanOpenInStudyViewer(true);
        setWarnings(res.warnings);
        if (!res.ok || res.questions.length === 0) {
          setErrors(['Could not extract structured questions from this HTML file. Open it in the isolated Study viewer or transcribe questions manually below.']);
          setQuestions([
            {
              id: `html-manual-${Date.now()}`,
              statement: '',
              answerType: 'self_check',
              hints: [],
              solutionSteps: [],
            },
          ]);
        } else {
          setQuestions(res.questions);
        }
        setStep('review');
        return;
      }

      if (lower.endsWith('.pdf')) {
        const buf = await file.arrayBuffer();
        const res = await parsePdfToDraftSet(buf, file.name);
        setOrigin('pdf');
        setTitle(res.title || file.name.replace(/\.pdf$/i, ''));
        setTopic(res.title || 'Imported PDF Topic');
        setSetIdDraft(`pdf-${Date.now()}`);
        setAttachedFileMeta({
          fileName: file.name,
          fileExt: 'PDF',
          mimeType: file.type || 'application/pdf',
          fileDataUrl: dataUrl,
          noteBody: res.extractedRawText,
        });
        setWarnings(res.warnings);
        if (res.isScannedPdf || res.questions.length === 0) {
          setQuestions([
            {
              id: `pdf-manual-${Date.now()}`,
              statement: res.extractedRawText || '',
              answerType: 'self_check',
              hints: [],
              solutionSteps: [],
            },
          ]);
        } else {
          setQuestions(res.questions);
        }
        setStep('review');
        return;
      }

      // Fallback plain text file
      const txt = await file.text();
      const res = extractFromPlainTextDraft(txt);
      setOrigin('pdf');
      setTitle(res.title);
      setTopic(res.title);
      setSetIdDraft(`txt-${Date.now()}`);
      setQuestions(
        res.questions.length > 0
          ? res.questions
          : [{ id: `q-${Date.now()}`, statement: txt, answerType: 'self_check', hints: [], solutionSteps: [] }]
      );
      setWarnings(res.warnings);
      setStep('review');
    };
    input.click();
  };

  const handleParsePaste = () => {
    setErrors([]);
    setWarnings([]);
    if (!rawPaste.trim()) {
      setErrors(['Paste JSON or plain problem text first.']);
      return;
    }
    if (pasteMode === 'json') {
      const res = validateAndParseProblemSetJson(rawPaste);
      if (!res.ok || !res.set) {
        setErrors(res.errors);
        return;
      }
      setOrigin('json');
      setSetIdDraft(res.set.id);
      setTitle(res.set.title);
      setTopic(res.set.topic);
      setQuestions(res.set.questions);
      setStep('review');
    } else {
      const res = extractFromPlainTextDraft(rawPaste);
      setOrigin('pdf');
      setSetIdDraft(`text-${Date.now()}`);
      setTitle(res.title);
      setTopic(res.title);
      setQuestions(
        res.questions.length > 0
          ? res.questions
          : [{ id: `q-${Date.now()}`, statement: rawPaste.trim(), answerType: 'self_check', hints: [], solutionSteps: [] }]
      );
      setWarnings(res.warnings);
      setStep('review');
    }
  };

  const handleSplitQuestion = (idx: number) => {
    const target = questions[idx];
    if (!target) return;
    const parts = target.statement.split(/\n{2,}|\n(?=\d+[\.\)]\s)/).map((s) => s.trim()).filter(Boolean);
    if (parts.length < 2) {
      setWarnings(['Insert a blank line where you want to split this question statement first.']);
      return;
    }
    const splitItems: ProblemSetQuestion[] = parts.map((part, i) =>
      i === 0
        ? { ...target, statement: part }
        : {
            id: `${target.id}-split-${i}`,
            statement: part,
            answerType: 'self_check',
            hints: [],
            solutionSteps: [],
          }
    );
    const updated = [...questions.slice(0, idx), ...splitItems, ...questions.slice(idx + 1)];
    setQuestions(updated);
  };

  const handleMergeWithNext = (idx: number) => {
    if (idx + 1 >= questions.length) return;
    const cur = questions[idx];
    const nxt = questions[idx + 1];
    const merged: ProblemSetQuestion = {
      ...cur,
      statement: `${cur.statement}\n\n${nxt.statement}`,
      hints: [...cur.hints, ...nxt.hints],
      solutionSteps: [...cur.solutionSteps, ...nxt.solutionSteps],
    };
    setQuestions([...questions.slice(0, idx), merged, ...questions.slice(idx + 2)]);
  };

  const handleAttachImageToQuestion = (idx: number) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/svg+xml';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        if (typeof r.result === 'string') {
          setQuestions((prev) =>
            prev.map((q, i) => (i === idx ? { ...q, diagramDataUrl: r.result as string } : q))
          );
        }
      };
      r.readAsDataURL(f);
    };
    input.click();
  };

  const linkOriginalSourceToStudy = async (): Promise<string | undefined> => {
    if (!attachedFileMeta) return undefined;
    const created = await courseService.addSourceToCourse(
      courseId,
      chapterId,
      {
        title: attachedFileMeta.fileName,
        kind: attachedFileMeta.fileExt === 'HTML' || attachedFileMeta.fileExt === 'PDF' ? 'file' : 'note',
        fileExt: attachedFileMeta.fileExt,
        mimeType: attachedFileMeta.mimeType,
        fileDataUrl: attachedFileMeta.fileDataUrl,
        rawHtml: attachedFileMeta.rawHtml,
        noteBody: attachedFileMeta.noteBody,
        tags: ['imported-problem-set', topic.trim() || 'practice'],
      }
    );
    return created?.id;
  };

  const handleOpenOriginalInStudy = async () => {
    if (!attachedFileMeta || !onOpenOriginalInStudy) return;
    const created = await courseService.addSourceToCourse(
      courseId,
      chapterId,
      {
        title: attachedFileMeta.fileName,
        kind: 'file',
        fileExt: attachedFileMeta.fileExt,
        mimeType: attachedFileMeta.mimeType,
        fileDataUrl: attachedFileMeta.fileDataUrl,
        rawHtml: attachedFileMeta.rawHtml,
      }
    );
    onClose();
    if (created) onOpenOriginalInStudy(created);
  };

  const handleSaveImportedSet = async () => {
    const validQs = questions.filter((q) => q.statement.trim().length > 0);
    if (!title.trim() || validQs.length === 0) {
      setErrors(['Enter a title and at least one non-empty question before saving.']);
      return;
    }

    const linkedSourceId = await linkOriginalSourceToStudy();
    const course = courses.find((c) => c.id === courseId);
    const now = new Date().toISOString();
    const saved = problemSetService.saveUserSet(
      {
        id: setIdDraft || `import-${Date.now()}`,
        schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
        format: PROBLEM_SET_FORMAT,
        title: title.trim(),
        courseId,
        chapterId,
        topic: topic.trim() || title.trim(),
        cluster: course?.cluster || 'PSAD',
        sourceMaterialTitle: attachedFileMeta?.fileName,
        linkedSourceId,
        origin,
        status: 'published',
        questions: validQs,
        createdAt: now,
        updatedAt: now,
      },
      duplicateStrategy
    );

    onImported?.(saved);
    onClose();
  };

  const isDuplicateId = Boolean(setIdDraft && problemSetService.hasUserSetId(setIdDraft));
  const supported = getSupportedModesForSet(questions);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Import Problem Set</Text>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <CloseIcon color={colors.muted} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          {errors.length > 0 && (
            <View style={styles.errBox}>
              {errors.map((e, i) => (
                <Text key={i} style={styles.errText}>
                  • {e}
                </Text>
              ))}
            </View>
          )}
          {warnings.length > 0 && (
            <View style={styles.warnBox}>
              {warnings.map((w, i) => (
                <Text key={i} style={styles.warnText}>
                  • {w}
                </Text>
              ))}
            </View>
          )}

          {step === 'select' ? (
            <>
              <View style={styles.card}>
                <Text style={styles.sectionLabel}>1. SELECT FILE OR PASTE</Text>
                <Text style={styles.bodyText}>
                  Supports versioned JSON (.json), ZIP packages (.zip containing JSON + image diagrams), text-based PDFs (.pdf), and HTML sets (.html). Scripts inside HTML are never executed during extraction.
                </Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={handleSelectFile}>
                  <Text style={styles.primaryBtnText}>Choose .json / .zip / .pdf / .html file</Text>
                </TouchableOpacity>

                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={() =>
                      downloadTemplate(
                        'kasilag-problem-set-template.json',
                        problemSetService.getTemplateJson(),
                        'application/json;charset=utf-8'
                      )
                    }
                  >
                    <Text style={styles.secondaryBtnText}>Download JSON Template</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.secondaryBtn, { flex: 1 }]}
                    onPress={() =>
                      downloadTemplate(
                        'kasilag-problem-set-template.html',
                        EXAMPLE_PROBLEM_SET_HTML,
                        'text/html;charset=utf-8'
                      )
                    }
                  >
                    <Text style={styles.secondaryBtnText}>Download HTML Template</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>OR PASTE JSON / TRANSCRIBED PDF TEXT</Text>
                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={[styles.chip, pasteMode === 'json' && styles.chipActive]}
                    onPress={() => setPasteMode('json')}
                  >
                    <Text style={[styles.chipText, pasteMode === 'json' && styles.chipTextActive]}>
                      Versioned JSON
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.chip, pasteMode === 'text' && styles.chipActive]}
                    onPress={() => setPasteMode('text')}
                  >
                    <Text style={[styles.chipText, pasteMode === 'text' && styles.chipTextActive]}>
                      Pasted Text / OCR Fallback
                    </Text>
                  </TouchableOpacity>
                </View>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  multiline
                  value={rawPaste}
                  onChangeText={setRawPaste}
                  placeholder={
                    pasteMode === 'json'
                      ? 'Paste versioned JSON payload here...'
                      : 'Paste problem text (e.g. 1. A 6 m beam carries 12 kN...)'
                  }
                  placeholderTextColor={colors.muted}
                />
                <TouchableOpacity style={styles.primaryBtn} onPress={handleParsePaste}>
                  <Text style={styles.primaryBtnText}>Extract &amp; Preview Draft</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>VERSIONED JSON SCHEMA REFERENCE</Text>
                <Text style={styles.schemaDocText}>{PROBLEM_SET_SCHEMA_DOC}</Text>
              </View>
            </>
          ) : (
            <>
              {/* Step 2: Review Extracted Draft, Class Assignment & Original Link */}
              {canOpenInStudyViewer && attachedFileMeta && onOpenOriginalInStudy && (
                <TouchableOpacity style={styles.studyFallbackBtn} onPress={handleOpenOriginalInStudy}>
                  <Text style={styles.studyFallbackText}>
                    Open original HTML in isolated Study viewer instead
                  </Text>
                </TouchableOpacity>
              )}

              {isDuplicateId && (
                <View style={styles.warnBox}>
                  <Text style={styles.warnText}>
                    Duplicate stable ID detected (&ldquo;{setIdDraft}&rdquo; already exists in saved sets).
                  </Text>
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={[styles.chip, duplicateStrategy === 'new_id' && styles.chipActive]}
                      onPress={() => setDuplicateStrategy('new_id')}
                    >
                      <Text style={[styles.chipText, duplicateStrategy === 'new_id' && styles.chipTextActive]}>
                        Import as new ID
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.chip, duplicateStrategy === 'replace' && styles.chipActive]}
                      onPress={() => setDuplicateStrategy('replace')}
                    >
                      <Text style={[styles.chipText, duplicateStrategy === 'replace' && styles.chipTextActive]}>
                        Replace existing
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>CLASS, CHAPTER &amp; SOURCE ASSIGNMENT</Text>
                <TextInput
                  style={styles.input}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Problem set title"
                  placeholderTextColor={colors.muted}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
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
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowGap}>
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
                )}
                <TextInput
                  style={styles.input}
                  value={topic}
                  onChangeText={setTopic}
                  placeholder="Topic"
                  placeholderTextColor={colors.muted}
                />
                {attachedFileMeta && (
                  <Text style={styles.helperText}>
                    Original file &ldquo;{attachedFileMeta.fileName}&rdquo; will be saved separately inside Study and linked to this set.
                  </Text>
                )}
                <Text style={styles.modesPreview}>
                  Supported modes: {supported.modes.join(' · ')}
                </Text>
              </View>

              {questions.map((q, idx) => (
                <View key={q.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.sectionLabel}>QUESTION {idx + 1}</Text>
                    <View style={styles.rowGap}>
                      <TouchableOpacity
                        style={styles.miniActionPill}
                        onPress={() => handleSplitQuestion(idx)}
                      >
                        <Text style={styles.miniActionText}>Split</Text>
                      </TouchableOpacity>
                      {idx + 1 < questions.length && (
                        <TouchableOpacity
                          style={styles.miniActionPill}
                          onPress={() => handleMergeWithNext(idx)}
                        >
                          <Text style={styles.miniActionText}>Merge next</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={styles.miniActionPill}
                        onPress={() => handleAttachImageToQuestion(idx)}
                      >
                        <Text style={styles.miniActionText}>
                          {q.diagramDataUrl ? 'Replace diagram' : 'Attach diagram'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  <TextInput
                    style={[styles.input, styles.textArea]}
                    multiline
                    value={q.statement}
                    onChangeText={(txt) =>
                      setQuestions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, statement: txt } : item))
                      )
                    }
                    placeholder="Edit extracted problem statement / equations (insert blank line then tap Split to separate questions)..."
                    placeholderTextColor={colors.muted}
                  />

                  {q.diagramDataUrl && (
                    <Image
                      source={{ uri: q.diagramDataUrl }}
                      resizeMode="contain"
                      style={styles.previewImg}
                    />
                  )}

                  <View style={styles.rowGap}>
                    {(
                      [
                        { id: 'self_check', label: 'Self-check' },
                        { id: 'numeric', label: 'Numeric' },
                        { id: 'multiple_choice', label: 'MCQ' },
                      ] as Array<{ id: ProblemSetAnswerType; label: string }>
                    ).map((t) => {
                      const active = q.answerType === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() =>
                            setQuestions((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, answerType: t.id } : item))
                            )
                          }
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>{t.label}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {q.answerType === 'numeric' ? (
                    <View style={styles.rowGap}>
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        keyboardType="numeric"
                        value={typeof q.correctNumeric === 'number' ? String(q.correctNumeric) : ''}
                        onChangeText={(txt) => {
                          const num = Number(txt.trim());
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    correctNumeric:
                                      txt.trim() !== '' && Number.isFinite(num) ? num : undefined,
                                  }
                                : item
                            )
                          );
                        }}
                        placeholder="Validated numeric answer"
                        placeholderTextColor={colors.muted}
                      />
                      <TextInput
                        style={[styles.input, { width: 85 }]}
                        value={q.unit || ''}
                        onChangeText={(txt) =>
                          setQuestions((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, unit: txt } : item))
                          )
                        }
                        placeholder="Unit"
                        placeholderTextColor={colors.muted}
                      />
                    </View>
                  ) : (
                    <TextInput
                      style={styles.input}
                      value={q.expectedSelfCheckAnswer || ''}
                      onChangeText={(txt) =>
                        setQuestions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, expectedSelfCheckAnswer: txt } : item
                          )
                        )
                      }
                      placeholder="Reference answer (optional)"
                      placeholderTextColor={colors.muted}
                    />
                  )}
                </View>
              ))}

              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.secondaryBtn, { flex: 1 }]}
                  onPress={() => setStep('select')}
                >
                  <Text style={styles.secondaryBtnText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1.5 }]}
                  onPress={handleSaveImportedSet}
                >
                  <Text style={styles.primaryBtnText}>Save Problem Set</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>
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
  scrollContent: { padding: 16, gap: 12, paddingBottom: 36 },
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
  bodyText: { fontSize: 13, fontFamily: typography.fontFamily.regular, color: colors.ink, lineHeight: 19 },
  errBox: {
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  errText: { fontSize: 12.5, fontFamily: typography.fontFamily.medium, color: '#B91C1C' },
  warnBox: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 12,
    padding: 10,
    gap: 6,
  },
  warnText: { fontSize: 12.5, fontFamily: typography.fontFamily.medium, color: '#92400E' },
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
  textArea: { minHeight: 100, textAlignVertical: 'top' },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' },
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
  primaryBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  primaryBtnText: { fontSize: 13.5, fontFamily: typography.fontFamily.bold, color: '#FFFFFF' },
  secondaryBtn: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    borderRadius: radii.chip,
    paddingVertical: 10,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  secondaryBtnText: { fontSize: 12, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  schemaDocText: { fontSize: 11.5, fontFamily: typography.fontFamily.monoRegular, color: colors.ink, lineHeight: 17 },
  studyFallbackBtn: {
    backgroundColor: colors.pinkSoft,
    borderWidth: 1,
    borderColor: colors.rose,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
  },
  studyFallbackText: { fontSize: 12.5, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  miniActionPill: {
    backgroundColor: colors.pinkSoft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  miniActionText: { fontSize: 11, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  previewImg: { width: '100%', height: 150, borderRadius: 10, backgroundColor: '#FFFFFF' },
  helperText: { fontSize: 11.5, fontFamily: typography.fontFamily.regular, color: colors.muted },
  modesPreview: { fontSize: 12, fontFamily: typography.fontFamily.bold, color: colors.blue },
});
