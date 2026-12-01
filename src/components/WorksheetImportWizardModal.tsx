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
  Source,
  WorksheetFileAttachment,
  WorksheetImportDraft,
  WorksheetProposedEntry,
} from '../types';
import { courseService } from '../services/courseService';
import { problemSetService } from '../services/problemSetService';
import {
  applyProposedAnswerBankToQuestions,
  EXAMPLE_PROBLEM_SET_HTML,
  extractAnswerKeyFromFile,
  extractFromPlainTextDraft,
  getSupportedModesForSet,
  parseAnswerKeyAndSolutions,
  parseHtmlToDraftSet,
  parsePdfToDraftSet,
  PROBLEM_SET_FORMAT,
  PROBLEM_SET_SCHEMA_VERSION,
} from '../utils/problemSetImport';
import { WorksheetGuideModal } from './WorksheetGuideModal';
import { DiagramCropperModal } from './DiagramCropperModal';
import { ProblemSetPlayerModal } from './ProblemSetPlayerModal';
import { CloseIcon } from './Icons';

interface WorksheetImportWizardModalProps {
  visible: boolean;
  courses: Course[];
  initialDraft?: WorksheetImportDraft | null;
  onClose: () => void;
  onSaved?: (savedSet: CustomProblemSet) => void;
  onOpenOriginalInStudy?: (source: Source) => void;
}

const STEP_LABELS = ['1. Files', '2. Extract', '3. Review', '4. Answers', '5. Save'] as const;

export const WorksheetImportWizardModal: React.FC<WorksheetImportWizardModalProps> = ({
  visible,
  courses,
  initialDraft,
  onClose,
  onSaved,
  onOpenOriginalInStudy,
}) => {
  const [draftId, setDraftId] = useState(`ws-draft-${Date.now()}`);
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [origin, setOrigin] = useState<'pdf' | 'html'>('pdf');
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState(courses[0]?.id || 'structural');
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterId, setChapterId] = useState<string | undefined>(undefined);
  const [topic, setTopic] = useState('');

  const [worksheetFile, setWorksheetFile] = useState<WorksheetFileAttachment | null>(null);
  const [answerKeyFile, setAnswerKeyFile] = useState<WorksheetFileAttachment | null>(null);
  const [rawTextInput, setRawTextInput] = useState('');
  const [answerKeyRawText, setAnswerKeyRawText] = useState('');

  const [questions, setQuestions] = useState<ProblemSetQuestion[]>([]);
  const [proposedBank, setProposedBank] = useState<WorksheetProposedEntry[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [isScannedPdf, setIsScannedPdf] = useState(false);
  const [isUnsupportedHtml, setIsUnsupportedHtml] = useState(false);

  const [showOriginalBeside, setShowOriginalBeside] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [cropTargetIdx, setCropTargetIdx] = useState<number | null>(null);
  const [showStudentPreview, setShowStudentPreview] = useState(false);
  const [duplicateStrategy, setDuplicateStrategy] = useState<'replace' | 'new_id'>('new_id');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Saved drafts to resume inside Step 1
  const [existingDrafts, setExistingDrafts] = useState<WorksheetImportDraft[]>([]);

  useEffect(() => {
    if (!visible) return;
    setExistingDrafts(problemSetService.getWorksheetDrafts());
    setSavedNotice(null);

    if (initialDraft) {
      loadFromDraft(initialDraft);
    } else {
      setDraftId(`ws-draft-${Date.now()}`);
      setStep(1);
      setOrigin('pdf');
      setTitle('');
      setCourseId(courses[0]?.id || 'structural');
      setChapterId(undefined);
      setTopic('');
      setWorksheetFile(null);
      setAnswerKeyFile(null);
      setRawTextInput('');
      setAnswerKeyRawText('');
      setQuestions([]);
      setProposedBank([]);
      setWarnings([]);
      setErrors([]);
      setIsScannedPdf(false);
      setIsUnsupportedHtml(false);
      if (problemSetService.shouldShowWorksheetGuide()) {
        setShowGuide(true);
      }
    }
  }, [visible, initialDraft]);

  useEffect(() => {
    if (!visible || !courseId) return;
    courseService.getChaptersByCourse(courseId).then((chs) => {
      setChapters(chs);
      if (chs.length > 0 && !chs.some((c) => c.id === chapterId)) {
        setChapterId(chs[0].id);
      }
    });
  }, [visible, courseId]);

  const loadFromDraft = (d: WorksheetImportDraft) => {
    setDraftId(d.id);
    setStep(d.step);
    setOrigin(d.origin);
    setTitle(d.title);
    setCourseId(d.courseId || courses[0]?.id || 'structural');
    setChapterId(d.chapterId);
    setTopic(d.topic);
    setWorksheetFile(d.worksheetFile || null);
    setAnswerKeyFile(d.answerKeyFile || null);
    setRawTextInput(d.rawTextInput || '');
    setAnswerKeyRawText(d.answerKeyRawText || '');
    setQuestions(d.questions || []);
    setProposedBank(d.proposedAnswerBank || []);
    setWarnings(d.warnings || []);
    setErrors(d.errors || []);
    setIsScannedPdf(Boolean(d.isScannedPdf));
    setIsUnsupportedHtml(Boolean(d.isUnsupportedHtml));
  };

  const stableSetId = useMemo(() => {
    const clean = (title || worksheetFile?.fileName || 'worksheet')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    return `ws-${clean || 'reviewer'}`;
  }, [title, worksheetFile?.fileName]);

  const isDuplicateSet = problemSetService.hasUserSetId(stableSetId);

  const summaryStats = useMemo(() => {
    const autoCheckedCount = questions.filter(
      (q) =>
        (q.answerType === 'numeric' && typeof q.correctNumeric === 'number') ||
        (q.answerType === 'multiple_choice' && Boolean(q.correctChoiceLabel))
    ).length;
    const selfCheckCount = questions.filter((q) => q.answerType === 'self_check').length;
    const withDiagrams = questions.filter(
      (q) => Boolean(q.diagramDataUrl || q.diagramAssetKey || q.diagramSpec)
    ).length;
    const withHints = questions.filter((q) => q.hints.length > 0).length;
    const withSteps = questions.filter((q) => q.solutionSteps.length > 0).length;

    const unresolved: string[] = [];
    questions.forEach((q, i) => {
      const label = `Q${q.questionNumberLabel || i + 1}`;
      if (!q.statement.trim() && !q.diagramDataUrl) {
        unresolved.push(`${label}: Missing question statement and diagram image.`);
      }
      if (q.proposedMatch && !q.proposedMatch.confirmed) {
        unresolved.push(`${label}: Proposed answer match not yet confirmed in Step 4.`);
      }
      if (q.answerType === 'numeric' && typeof q.correctNumeric !== 'number') {
        unresolved.push(`${label}: Numeric mode selected without a valid numeric answer.`);
      }
      if (
        q.answerType === 'multiple_choice' &&
        (!q.choices || q.choices.length < 2 || !q.correctChoiceLabel)
      ) {
        unresolved.push(`${label}: MCQ requires at least 2 options and a selected answer.`);
      }
    });

    return {
      total: questions.length,
      autoCheckedCount,
      selfCheckCount,
      withDiagrams,
      withHints,
      withSteps,
      unresolved,
    };
  }, [questions]);

  const previewSetObject: CustomProblemSet = useMemo(() => {
    const course = courses.find((c) => c.id === courseId);
    const now = new Date().toISOString();
    return {
      id: stableSetId,
      schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
      format: PROBLEM_SET_FORMAT,
      title: title.trim() || 'Worksheet Reviewer Preview',
      courseId,
      chapterId,
      topic: topic.trim() || title.trim() || 'Worksheet Topic',
      cluster: course?.cluster || 'PSAD',
      sourceMaterialTitle: worksheetFile?.fileName,
      answerKeyMaterialTitle: answerKeyFile?.fileName,
      origin,
      status: 'draft',
      questions,
      createdAt: now,
      updatedAt: now,
    };
  }, [stableSetId, title, courseId, chapterId, topic, courses, worksheetFile, answerKeyFile, origin, questions]);

  if (!visible) return null;

  const downloadHtmlTemplate = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const blob = new Blob([EXAMPLE_PROBLEM_SET_HTML], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'kasilag-worksheet-template.html';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } else {
      Share.share({
        title: 'kasilag-worksheet-template.html',
        message: EXAMPLE_PROBLEM_SET_HTML,
      }).catch(() => {});
    }
  };

  const handleSaveDraftNow = (explicitStep?: 1 | 2 | 3 | 4 | 5) => {
    const saved = problemSetService.saveWorksheetDraft({
      id: draftId,
      step: explicitStep || step,
      origin,
      title: title.trim() || worksheetFile?.fileName || 'Untitled Worksheet Draft',
      courseId,
      chapterId,
      topic: topic.trim(),
      worksheetFile,
      answerKeyFile,
      rawTextInput,
      answerKeyRawText,
      questions,
      proposedAnswerBank: proposedBank,
      warnings,
      errors,
      isScannedPdf,
      isUnsupportedHtml,
      updatedAt: new Date().toISOString(),
    });
    setExistingDrafts(problemSetService.getWorksheetDrafts());
    setSavedNotice(`Saved draft "${saved.title}" at Step ${saved.step}.`);
  };

  const handlePickPrimaryWorksheet = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setErrors([
        'On native devices without document picker installed, paste worksheet text or HTML below.',
      ]);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.html,.htm,.txt';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setErrors([]);
      setWarnings([]);
      setIsScannedPdf(false);
      setIsUnsupportedHtml(false);
      const lower = file.name.toLowerCase();

      const dataUrl = await new Promise<string | undefined>((res) => {
        const r = new FileReader();
        r.onload = () => res(typeof r.result === 'string' ? r.result : undefined);
        r.onerror = () => res(undefined);
        r.readAsDataURL(file);
      });

      if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        const rawHtml = await file.text();
        setOrigin('html');
        setWorksheetFile({
          fileName: file.name,
          fileExt: 'HTML',
          mimeType: file.type || 'text/html',
          fileDataUrl: dataUrl,
          rawHtml,
        });
        setRawTextInput(rawHtml);
        if (!title.trim()) setTitle(file.name.replace(/\.(html?|HTML?)$/, ''));
        return;
      }

      if (lower.endsWith('.pdf')) {
        const buf = await file.arrayBuffer();
        const res = await parsePdfToDraftSet(buf, file.name, true);
        setOrigin('pdf');
        setWorksheetFile({
          fileName: file.name,
          fileExt: 'PDF',
          mimeType: file.type || 'application/pdf',
          fileDataUrl: dataUrl,
          noteBody: res.extractedRawText,
        });
        if (!title.trim()) setTitle(res.title || file.name.replace(/\.pdf$/i, ''));
        if (!topic.trim()) setTopic(res.title || 'Imported PDF Topic');
        setRawTextInput(res.extractedRawText || '');
        setIsScannedPdf(Boolean(res.isScannedPdf));
        setQuestions(
          res.questions.length > 0
            ? res.questions
            : []
        );
        if (res.proposedAnswerBank) setProposedBank(res.proposedAnswerBank);
        setWarnings(res.warnings);
        return;
      }

      const txt = await file.text();
      setOrigin('pdf');
      setWorksheetFile({
        fileName: file.name,
        fileExt: 'TXT',
        mimeType: file.type || 'text/plain',
        fileDataUrl: dataUrl,
        noteBody: txt,
      });
      setRawTextInput(txt);
      if (!title.trim()) setTitle(file.name.replace(/\.txt$/i, ''));
    };
    input.click();
  };

  const handlePickAnswerKeyFile = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      setErrors([
        'On native devices without document picker installed, paste answer key entries below.',
      ]);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.pdf,.html,.htm,.txt';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const lower = file.name.toLowerCase();
      const dataUrl = await new Promise<string | undefined>((res) => {
        const r = new FileReader();
        r.onload = () => res(typeof r.result === 'string' ? r.result : undefined);
        r.onerror = () => res(undefined);
        r.readAsDataURL(file);
      });

      const payload: string | ArrayBuffer = lower.endsWith('.pdf')
        ? await file.arrayBuffer()
        : await file.text();
      const extractedKey = await extractAnswerKeyFromFile(file.name, payload);

      setAnswerKeyFile({
        fileName: file.name,
        fileExt: lower.endsWith('.pdf') ? 'PDF' : lower.endsWith('.html') ? 'HTML' : 'TXT',
        mimeType: file.type || undefined,
        fileDataUrl: dataUrl,
        rawHtml: typeof payload === 'string' && lower.includes('htm') ? payload : undefined,
        noteBody: extractedKey.rawText,
      });
      setAnswerKeyRawText(extractedKey.rawText);
      if (extractedKey.entries.length > 0) {
        setProposedBank((prev) => [...prev, ...extractedKey.entries]);
      }
      if (extractedKey.warning) {
        setWarnings((prev) => [...prev, extractedKey.warning!]);
      }
    };
    input.click();
  };

  const runExtractionStep = () => {
    setErrors([]);
    const nextWarnings: string[] = [];
    let nextQuestions: ProblemSetQuestion[] = questions;
    let nextBank: WorksheetProposedEntry[] = [];
    let scanned = isScannedPdf;
    let unsupportedHtml = false;

    if (worksheetFile?.rawHtml || (origin === 'html' && rawTextInput.trim().startsWith('<'))) {
      const htmlContent = worksheetFile?.rawHtml || rawTextInput;
      const res = parseHtmlToDraftSet(htmlContent, true);
      if (!title.trim()) setTitle(res.title);
      if (!topic.trim()) setTopic(res.title);
      nextQuestions = res.questions;
      nextBank = res.proposedAnswerBank || [];
      unsupportedHtml = Boolean(res.isUnsupportedHtml);
      nextWarnings.push(...res.warnings);
    } else if (rawTextInput.trim()) {
      const res = extractFromPlainTextDraft(rawTextInput, true);
      if (!title.trim()) setTitle(res.title);
      if (!topic.trim()) setTopic(res.title);
      nextQuestions = res.questions;
      nextBank = res.proposedAnswerBank || [];
      nextWarnings.push(...res.warnings);
    } else if (questions.length === 0) {
      scanned = true;
      nextWarnings.push(
        'No readable text was detected in this file. Use page images or enter questions manually.'
      );
    }

    if (answerKeyRawText.trim()) {
      const sepBank = parseAnswerKeyAndSolutions(
        answerKeyRawText,
        answerKeyFile?.fileName || 'Separate Answer Key'
      );
      nextBank = [...nextBank, ...sepBank];
    }

    if (nextBank.length > 0 && nextQuestions.length > 0) {
      nextQuestions = applyProposedAnswerBankToQuestions(nextQuestions, nextBank, false);
    }

    setQuestions(nextQuestions);
    setProposedBank(nextBank);
    setIsScannedPdf(scanned);
    setIsUnsupportedHtml(unsupportedHtml);
    setWarnings(nextWarnings);
    setStep(2);
  };

  const handleOpenOriginalViewer = async () => {
    if (!worksheetFile || !onOpenOriginalInStudy) return;
    const created = await courseService.addSourceToCourse(courseId, chapterId, {
      title: worksheetFile.fileName,
      kind: 'file',
      fileExt: worksheetFile.fileExt,
      mimeType: worksheetFile.mimeType,
      fileDataUrl: worksheetFile.fileDataUrl,
      rawHtml: worksheetFile.rawHtml,
      noteBody: worksheetFile.noteBody,
      tags: ['worksheet-original'],
    });
    if (created) {
      onClose();
      onOpenOriginalInStudy(created);
    }
  };

  const handleAddStarterQuestion = (initialDesc?: string) => {
    const num = String(questions.length + 1);
    const createdIdx = questions.length;
    setQuestions((prev) => [
      ...prev,
      {
        id: `ws-q-${Date.now()}-${prev.length + 1}`,
        questionNumberLabel: num,
        statement: initialDesc || '',
        answerType: 'self_check',
        diagramDescription: initialDesc ? 'Page region / question image' : undefined,
        hints: [],
        solutionSteps: [],
      },
    ]);
    return createdIdx;
  };

  const handleSplitQuestion = (idx: number) => {
    const target = questions[idx];
    if (!target) return;
    const parts = target.statement
      .split(/\n{2,}|\n(?=\d+[\.\)]\s)/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length < 2) {
      setWarnings([
        'Insert a blank line where you want to split this question statement first.',
      ]);
      return;
    }
    const baseNum = parseInt(target.questionNumberLabel || String(idx + 1), 10) || idx + 1;
    const splitItems: ProblemSetQuestion[] = parts.map((part, i) =>
      i === 0
        ? { ...target, statement: part }
        : {
            id: `${target.id}-split-${i}`,
            questionNumberLabel: `${baseNum}${String.fromCharCode(97 + i)}`,
            situationGroupId: target.situationGroupId,
            situationTitle: target.situationTitle,
            situationPrompt: target.situationPrompt,
            statement: part,
            answerType: 'self_check',
            hints: [],
            solutionSteps: [],
          }
    );
    setQuestions([...questions.slice(0, idx), ...splitItems, ...questions.slice(idx + 1)]);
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

  const handleGroupWithPreviousSituation = (idx: number) => {
    if (idx === 0) {
      const grpId = questions[0].situationGroupId || `sit-${Date.now()}`;
      setQuestions((prev) =>
        prev.map((q, i) =>
          i === 0
            ? {
                ...q,
                situationGroupId: grpId,
                situationTitle: q.situationTitle || 'Shared Situation 1',
                situationPrompt:
                  q.situationPrompt || 'Refer to the shared statement and diagram above.',
              }
            : q
        )
      );
      return;
    }
    const prevQ = questions[idx - 1];
    const grpId = prevQ.situationGroupId || `sit-${Date.now()}`;
    const sitTitle = prevQ.situationTitle || 'Shared Situation 1';
    const sitPrompt =
      prevQ.situationPrompt || 'Refer to the shared statement and diagram above.';
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === idx || i === idx - 1
          ? {
              ...q,
              situationGroupId: grpId,
              situationTitle: sitTitle,
              situationPrompt: sitPrompt,
              diagramDataUrl: q.diagramDataUrl || prevQ.diagramDataUrl,
            }
          : q
      )
    );
  };

  const handleConfirmProposal = (idx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== idx || !q.proposedMatch) return q;
        const m = q.proposedMatch;
        let nextType: ProblemSetAnswerType = q.answerType;
        let nextNum = q.correctNumeric;
        let nextUnit = q.unit;
        let nextChoice = q.correctChoiceLabel;
        let nextSelf = q.expectedSelfCheckAnswer;

        if (q.choices && q.choices.length >= 2 && m.choiceLabel) {
          nextType = 'multiple_choice';
          nextChoice = m.choiceLabel;
        } else if (typeof m.numericValue === 'number' && Number.isFinite(m.numericValue)) {
          nextType = 'numeric';
          nextNum = m.numericValue;
          nextUnit = m.unit || q.unit;
        } else if (m.expectedText) {
          nextSelf = m.expectedText;
        }

        return {
          ...q,
          answerType: nextType,
          correctNumeric: nextNum,
          unit: nextUnit,
          tolerance: nextType === 'numeric' ? q.tolerance ?? 0.05 : q.tolerance,
          correctChoiceLabel: nextChoice,
          expectedSelfCheckAnswer: nextSelf,
          hints: m.hints && m.hints.length > 0 ? m.hints : q.hints,
          solutionSteps:
            m.solutionSteps && m.solutionSteps.length > 0 ? m.solutionSteps : q.solutionSteps,
          proposedMatch: { ...m, confirmed: true },
          importNeedsReview: false,
        };
      })
    );
  };

  const handleDiscardProposal = (idx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === idx
          ? {
              ...q,
              answerType: 'self_check',
              correctNumeric: undefined,
              correctChoiceLabel: undefined,
              proposedMatch: undefined,
              importNeedsReview: false,
            }
          : q
      )
    );
  };

  const handleRematchByNumbers = () => {
    if (proposedBank.length === 0) return;
    setQuestions((prev) => applyProposedAnswerBankToQuestions(prev, proposedBank, false));
  };

  const handleSaveFinal = async (status: 'draft' | 'published') => {
    const validQs = questions.filter((q) => q.statement.trim() || q.diagramDataUrl);
    if (!title.trim() || validQs.length === 0) {
      setErrors(['Enter a set title and at least one question or question image before saving.']);
      return;
    }

    let linkedSourceId: string | undefined;
    if (worksheetFile) {
      const src = await courseService.addSourceToCourse(courseId, chapterId, {
        title: worksheetFile.fileName,
        kind: worksheetFile.fileExt === 'PDF' ? 'pdf' : 'file',
        fileExt: worksheetFile.fileExt,
        mimeType: worksheetFile.mimeType,
        fileDataUrl: worksheetFile.fileDataUrl,
        rawHtml: worksheetFile.rawHtml,
        noteBody: worksheetFile.noteBody,
        tags: ['worksheet-source', topic.trim() || 'practice'],
      });
      linkedSourceId = src?.id;
    }

    let linkedAnswerKeySourceId: string | undefined;
    if (answerKeyFile) {
      const akSrc = await courseService.addSourceToCourse(courseId, chapterId, {
        title: answerKeyFile.fileName,
        kind: answerKeyFile.fileExt === 'PDF' ? 'pdf' : 'file',
        fileExt: answerKeyFile.fileExt,
        mimeType: answerKeyFile.mimeType,
        fileDataUrl: answerKeyFile.fileDataUrl,
        rawHtml: answerKeyFile.rawHtml,
        noteBody: answerKeyFile.noteBody,
        tags: ['worksheet-answer-key', topic.trim() || 'practice'],
      });
      linkedAnswerKeySourceId = akSrc?.id;
    }

    const course = courses.find((c) => c.id === courseId);
    const now = new Date().toISOString();
    const saved = problemSetService.saveUserSet(
      {
        id: stableSetId,
        schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
        format: PROBLEM_SET_FORMAT,
        title: title.trim(),
        courseId,
        chapterId,
        topic: topic.trim() || title.trim(),
        cluster: course?.cluster || 'PSAD',
        sourceMaterialTitle: worksheetFile?.fileName,
        linkedSourceId,
        answerKeyMaterialTitle: answerKeyFile?.fileName,
        linkedAnswerKeySourceId,
        origin,
        status,
        questions: validQs,
        createdAt: now,
        updatedAt: now,
      },
      duplicateStrategy
    );

    problemSetService.deleteWorksheetDraft(draftId);
    onSaved?.(saved);
    onClose();
  };

  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Top Header with persistent Guide & Save Draft */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityLabel="Close worksheet wizard"
          >
            <CloseIcon color={colors.ink} size={18} strokeWidth={2.5} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Import Worksheet → Reviewer
            </Text>
          </View>
          <TouchableOpacity
            style={styles.headerHelpPill}
            onPress={() => setShowGuide(true)}
            accessibilityLabel="How to import a worksheet"
          >
            <Text style={styles.headerHelpText}>How to import</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerDraftPill}
            onPress={() => handleSaveDraftNow(step)}
          >
            <Text style={styles.headerDraftText}>Save draft</Text>
          </TouchableOpacity>
        </View>

        {/* Visible 5-Step Progress Strip */}
        <View style={styles.stepsStrip}>
          {STEP_LABELS.map((lbl, idx) => {
            const sNum = (idx + 1) as 1 | 2 | 3 | 4 | 5;
            const active = step === sNum;
            const done = step > sNum;
            return (
              <TouchableOpacity
                key={lbl}
                style={[
                  styles.stepChip,
                  active && styles.stepChipActive,
                  done && styles.stepChipDone,
                ]}
                onPress={() => {
                  if (sNum <= step || questions.length > 0) setStep(sNum);
                }}
              >
                <Text
                  style={[
                    styles.stepChipText,
                    active && styles.stepChipTextActive,
                    done && styles.stepChipTextDone,
                  ]}
                  numberOfLines={1}
                >
                  {lbl}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {savedNotice && (
            <View style={styles.infoBox}>
              <Text style={styles.infoText}>{savedNotice}</Text>
            </View>
          )}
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

          {/* STEP 1 — CHOOSE FILES & CLASS/TOPIC */}
          {step === 1 && (
            <>
              <View style={styles.inlineGuideBox}>
                <Text style={styles.inlineGuideText}>
                  An answer key is optional. Without one, you can still practice using Self-check.
                </Text>
              </View>

              {existingDrafts.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionLabel}>RESUME SAVED WORKSHEET DRAFTS</Text>
                  {existingDrafts.map((d) => (
                    <View key={d.id} style={styles.draftRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.draftRowTitle}>{d.title}</Text>
                        <Text style={styles.draftRowMeta}>
                          Step {d.step} of 5 · {d.questions.length} Qs
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.miniBtn}
                        onPress={() => loadFromDraft(d)}
                      >
                        <Text style={styles.miniBtnText}>Resume</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.miniBtnGhost}
                        onPress={() => {
                          problemSetService.deleteWorksheetDraft(d.id);
                          setExistingDrafts(problemSetService.getWorksheetDrafts());
                        }}
                      >
                        <Text style={styles.miniBtnGhostText}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>WORKSHEET FILE (PDF OR HTML)</Text>
                <TouchableOpacity style={styles.primaryBtn} onPress={handlePickPrimaryWorksheet}>
                  <Text style={styles.primaryBtnText}>
                    {worksheetFile
                      ? `Selected: ${worksheetFile.fileName}`
                      : 'Choose PDF or HTML worksheet'}
                  </Text>
                </TouchableOpacity>

                <Text style={styles.helperText}>
                  Or paste worksheet text / HTML directly (useful on mobile/offline fallback):
                </Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  multiline
                  value={rawTextInput}
                  onChangeText={setRawTextInput}
                  placeholder="Paste worksheet text (1. Problem..., Situation 1: ...) or HTML..."
                  placeholderTextColor={colors.muted}
                />
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>OPTIONAL ANSWER KEY / WORKED SOLUTIONS FILE</Text>
                <TouchableOpacity style={styles.secondaryBtn} onPress={handlePickAnswerKeyFile}>
                  <Text style={styles.secondaryBtnText}>
                    {answerKeyFile
                      ? `Attached key: ${answerKeyFile.fileName}`
                      : 'Attach answer key / worked solutions (Optional)'}
                  </Text>
                </TouchableOpacity>
                <TextInput
                  style={[styles.input, styles.textAreaSmall]}
                  multiline
                  value={answerKeyRawText}
                  onChangeText={setAnswerKeyRawText}
                  placeholder="Or paste answer key / solutions (e.g. 1. 4.0 kN, 2. B, Step 1: ...)"
                  placeholderTextColor={colors.muted}
                />
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>CLASS, CHAPTER, TOPIC &amp; SET TITLE</Text>
                <TextInput
                  style={styles.input}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Problem set title (e.g. CE04 Quiz 2 Reviewer)"
                  placeholderTextColor={colors.muted}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.rowGap}
                >
                  {courses.map((c) => {
                    const active = c.id === courseId;
                    return (
                      <TouchableOpacity
                        key={c.id}
                        style={[styles.chip, active && styles.chipActive]}
                        onPress={() => setCourseId(c.id)}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                          {c.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {chapters.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.rowGap}
                  >
                    {chapters.map((ch) => {
                      const active = ch.id === chapterId;
                      return (
                        <TouchableOpacity
                          key={ch.id}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() => setChapterId(ch.id)}
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {ch.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
                <TextInput
                  style={styles.input}
                  value={topic}
                  onChangeText={setTopic}
                  placeholder="Topic (e.g. Beam Support Reactions)"
                  placeholderTextColor={colors.muted}
                />
              </View>
            </>
          )}

          {/* STEP 2 — EXTRACT QUESTIONS */}
          {step === 2 && (
            <>
              <View style={styles.inlineGuideBox}>
                <Text style={styles.inlineGuideText}>
                  Check equations, units, and question boundaries before continuing.
                </Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>DETERMINISTIC EXTRACTION SUMMARY</Text>
                <Text style={styles.bodyText}>
                  • Detected questions: {questions.length}
                  {'\n'}• Shared situation groups:{' '}
                  {new Set(questions.map((q) => q.situationGroupId).filter(Boolean)).size}
                  {'\n'}• Multiple-choice options detected:{' '}
                  {questions.filter((q) => (q.choices || []).length >= 2).length}
                  {'\n'}• Proposed answer matches: {questions.filter((q) => Boolean(q.proposedMatch)).length}
                  {'\n'}• Extracted solution steps:{' '}
                  {questions.reduce((acc, q) => acc + q.solutionSteps.length, 0)}
                </Text>

                <TouchableOpacity style={styles.secondaryBtn} onPress={runExtractionStep}>
                  <Text style={styles.secondaryBtnText}>Re-run Local Extraction</Text>
                </TouchableOpacity>
              </View>

              {isScannedPdf && (
                <View style={styles.recoveryCard}>
                  <Text style={styles.recoveryTitle}>No readable text found in PDF</Text>
                  <Text style={styles.recoveryBody}>
                    Use page images or enter the question manually.
                  </Text>
                  <View style={styles.rowGapWrap}>
                    <TouchableOpacity
                      style={styles.primaryBtnSmall}
                      onPress={() => {
                        const newIdx = handleAddStarterQuestion(
                          'Refer to the attached page/question diagram image.'
                        );
                        setCropTargetIdx(newIdx);
                        setStep(3);
                      }}
                    >
                      <Text style={styles.primaryBtnText}>Use page image / crop</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.secondaryBtnSmall}
                      onPress={() => {
                        if (questions.length === 0) handleAddStarterQuestion('');
                        setStep(3);
                      }}
                    >
                      <Text style={styles.secondaryBtnText}>Enter manually in Step 3</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              {isUnsupportedHtml && (
                <View style={styles.recoveryCard}>
                  <Text style={styles.recoveryTitle}>Unsupported HTML layout</Text>
                  <Text style={styles.recoveryBody}>
                    Import a supported template, enter questions manually, or open the original in
                    the isolated viewer.
                  </Text>
                  <View style={styles.rowGapWrap}>
                    <TouchableOpacity style={styles.secondaryBtnSmall} onPress={downloadHtmlTemplate}>
                      <Text style={styles.secondaryBtnText}>Download template</Text>
                    </TouchableOpacity>
                    {worksheetFile && onOpenOriginalInStudy && (
                      <TouchableOpacity style={styles.secondaryBtnSmall} onPress={handleOpenOriginalViewer}>
                        <Text style={styles.secondaryBtnText}>Open original in Study viewer</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.primaryBtnSmall}
                      onPress={() => {
                        if (questions.length === 0) handleAddStarterQuestion('');
                        setStep(3);
                      }}
                    >
                      <Text style={styles.primaryBtnText}>Enter manually</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </>
          )}

          {/* STEP 3 — REVIEW QUESTIONS, SPLIT/MERGE, SITUATIONS, CROPS */}
          {step === 3 && (
            <>
              <View style={styles.inlineGuideBox}>
                <Text style={styles.inlineGuideText}>
                  Check equations, units, and question boundaries before continuing.{'\n'}
                  Equation looks incorrect? Edit the text or use the original question image.
                </Text>
              </View>

              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.sectionLabel}>ORIGINAL SOURCE PREVIEW</Text>
                  <TouchableOpacity
                    style={styles.miniBtn}
                    onPress={() => setShowOriginalBeside((p) => !p)}
                  >
                    <Text style={styles.miniBtnText}>
                      {showOriginalBeside ? 'Hide original' : 'Show original beside'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {showOriginalBeside && (
                  <View style={styles.originalPreviewBox}>
                    {Platform.OS === 'web' &&
                    worksheetFile?.fileExt === 'PDF' &&
                    worksheetFile.fileDataUrl ? (
                      <View style={{ height: 220, width: '100%' }}>
                        {React.createElement('iframe', {
                          src: worksheetFile.fileDataUrl,
                          title: worksheetFile.fileName,
                          style: { width: '100%', height: '220px', border: 'none', borderRadius: 8 },
                        })}
                      </View>
                    ) : (
                      <Text style={styles.originalTextSnippet} numberOfLines={12}>
                        {rawTextInput.trim() ||
                          worksheetFile?.noteBody ||
                          'No text snippet captured — attach diagram crops below or open original PDF/HTML in Study.'}
                      </Text>
                    )}
                  </View>
                )}
              </View>

              {questions.map((q, idx) => (
                <View key={q.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={styles.rowGap}>
                      <Text style={styles.sectionLabel}>Q#</Text>
                      <TextInput
                        style={[styles.input, { width: 58, paddingVertical: 5, textAlign: 'center' }]}
                        value={q.questionNumberLabel || String(idx + 1)}
                        onChangeText={(txt) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, questionNumberLabel: txt } : item
                            )
                          )
                        }
                      />
                    </View>
                    <View style={styles.rowGapWrap}>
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
                        onPress={() => handleGroupWithPreviousSituation(idx)}
                      >
                        <Text style={styles.miniActionText}>
                          {q.situationGroupId ? 'Grouped' : 'Group situation'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.miniActionPill}
                        onPress={() => setCropTargetIdx(idx)}
                      >
                        <Text style={styles.miniActionText}>
                          {q.diagramDataUrl ? 'Crop / Replace img' : 'Crop / Attach img'}
                        </Text>
                      </TouchableOpacity>
                      {questions.length > 1 && (
                        <TouchableOpacity
                          style={styles.miniActionPill}
                          onPress={() =>
                            setQuestions((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Text style={[styles.miniActionText, { color: '#B91C1C' }]}>
                            Remove
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {q.situationGroupId && (
                    <View style={styles.sitBox}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.sitBadge}>
                          {q.situationTitle || 'Shared Situation'}
                        </Text>
                        <TouchableOpacity
                          onPress={() =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      situationGroupId: undefined,
                                      situationTitle: undefined,
                                      situationPrompt: undefined,
                                    }
                                  : item
                              )
                            )
                          }
                        >
                          <Text style={styles.ungroupText}>Ungroup</Text>
                        </TouchableOpacity>
                      </View>
                      <TextInput
                        style={[styles.input, { marginTop: 6 }]}
                        value={q.situationPrompt || ''}
                        onChangeText={(txt) =>
                          setQuestions((prev) =>
                            prev.map((item) =>
                              item.situationGroupId === q.situationGroupId
                                ? { ...item, situationPrompt: txt }
                                : item
                            )
                          )
                        }
                        placeholder="Shared situation statement for grouped subquestions..."
                        placeholderTextColor={colors.muted}
                      />
                    </View>
                  )}

                  <TextInput
                    style={[styles.input, styles.textArea]}
                    multiline
                    value={q.statement}
                    onChangeText={(txt) =>
                      setQuestions((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, statement: txt } : item))
                      )
                    }
                    placeholder="Question statement / fixed equations (insert blank line then tap Split)..."
                    placeholderTextColor={colors.muted}
                  />

                  <TextInput
                    style={styles.input}
                    value={q.givenValues || ''}
                    onChangeText={(txt) =>
                      setQuestions((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, givenValues: txt } : item
                        )
                      )
                    }
                    placeholder="Given values & units (optional)"
                    placeholderTextColor={colors.muted}
                  />

                  {q.diagramDataUrl && (
                    <Image
                      source={{ uri: q.diagramDataUrl }}
                      resizeMode="contain"
                      style={styles.previewImg}
                    />
                  )}
                </View>
              ))}

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => handleAddStarterQuestion('')}
              >
                <Text style={styles.secondaryBtnText}>+ Add another question</Text>
              </TouchableOpacity>
            </>
          )}

          {/* STEP 4 — CONFIRM ANSWERS, NUMERIC TOLERANCE & SOLUTION STEPS */}
          {step === 4 && (
            <>
              <View style={styles.inlineGuideBox}>
                <Text style={styles.inlineGuideText}>
                  Confirm that this answer belongs to this question. Without an answer key,
                  continue with Self-check or add answers yourself.
                </Text>
              </View>

              {proposedBank.length > 0 && (
                <TouchableOpacity style={styles.secondaryBtn} onPress={handleRematchByNumbers}>
                  <Text style={styles.secondaryBtnText}>
                    Re-check answer key matches by question number
                  </Text>
                </TouchableOpacity>
              )}

              {questions.map((q, idx) => (
                <View key={q.id} style={styles.card}>
                  <Text style={styles.sectionLabel}>
                    QUESTION #{q.questionNumberLabel || idx + 1} · CONFIRM ANSWER
                  </Text>
                  <Text style={styles.qPreviewLine} numberOfLines={2}>
                    {q.statement || 'Image-only question'}
                  </Text>

                  {q.proposedMatch && !q.proposedMatch.confirmed && (
                    <View style={styles.proposalBox}>
                      <Text style={styles.proposalTitle}>
                        Proposed match for #{q.proposedMatch.questionNumber} (
                        {q.proposedMatch.sourceLabel || 'Answer key'}):
                      </Text>
                      <Text style={styles.proposalValue}>
                        {q.proposedMatch.numericValue !== undefined
                          ? `${q.proposedMatch.numericValue} ${q.proposedMatch.unit || ''}`
                          : q.proposedMatch.choiceLabel
                          ? `Choice ${q.proposedMatch.choiceLabel}`
                          : q.proposedMatch.expectedText || 'Worked solution steps'}
                      </Text>
                      <Text style={styles.helperText}>
                        Confirm that this answer belongs to this question.
                      </Text>
                      <View style={styles.rowGap}>
                        <TouchableOpacity
                          style={[styles.miniBtn, { backgroundColor: '#16A34A' }]}
                          onPress={() => handleConfirmProposal(idx)}
                        >
                          <Text style={styles.miniBtnText}>Confirm match</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.miniBtnGhost}
                          onPress={() => handleDiscardProposal(idx)}
                        >
                          <Text style={styles.miniBtnGhostText}>
                            Reject · keep Self-check
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}

                  <View style={styles.rowGap}>
                    {(
                      [
                        { id: 'self_check', label: 'Self-check' },
                        { id: 'numeric', label: 'Numeric' },
                        { id: 'multiple_choice', label: 'Multiple choice' },
                      ] as Array<{ id: ProblemSetAnswerType; label: string }>
                    ).map((t) => {
                      const active = q.answerType === t.id;
                      return (
                        <TouchableOpacity
                          key={t.id}
                          style={[styles.chip, active && styles.chipActive]}
                          onPress={() =>
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, answerType: t.id } : item
                              )
                            )
                          }
                        >
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {t.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {q.answerType === 'numeric' && (
                    <View style={{ gap: 6 }}>
                      <Text style={styles.helperText}>
                        Tolerance is the allowed difference from the reference answer, in the selected unit.
                      </Text>
                      <View style={styles.rowGap}>
                        <TextInput
                          style={[styles.input, { flex: 1 }]}
                          keyboardType="numeric"
                          value={
                            typeof q.correctNumeric === 'number' ? String(q.correctNumeric) : ''
                          }
                          onChangeText={(txt) => {
                            const num = Number(txt.trim());
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      correctNumeric:
                                        txt.trim() !== '' && Number.isFinite(num)
                                          ? num
                                          : undefined,
                                    }
                                  : item
                              )
                            );
                          }}
                          placeholder="Answer value"
                          placeholderTextColor={colors.muted}
                        />
                        <TextInput
                          style={[styles.input, { width: 78 }]}
                          value={q.unit || ''}
                          onChangeText={(txt) =>
                            setQuestions((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, unit: txt } : item))
                            )
                          }
                          placeholder="Unit"
                          placeholderTextColor={colors.muted}
                        />
                        <TextInput
                          style={[styles.input, { width: 84 }]}
                          keyboardType="numeric"
                          value={typeof q.tolerance === 'number' ? String(q.tolerance) : '0.05'}
                          onChangeText={(txt) => {
                            const tol = Number(txt.trim());
                            setQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      tolerance:
                                        Number.isFinite(tol) && tol >= 0 ? tol : item.tolerance,
                                    }
                                  : item
                              )
                            );
                          }}
                          placeholder="±Tol"
                          placeholderTextColor={colors.muted}
                        />
                      </View>
                    </View>
                  )}

                  {q.answerType === 'multiple_choice' && (
                    <View style={{ gap: 6 }}>
                      {(q.choices || []).map((c, ci) => (
                        <View key={c.label} style={styles.rowGap}>
                          <TouchableOpacity
                            style={[
                              styles.chip,
                              q.correctChoiceLabel === c.label && styles.chipActive,
                            ]}
                            onPress={() =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, correctChoiceLabel: c.label } : item
                                )
                              )
                            }
                          >
                            <Text
                              style={[
                                styles.chipText,
                                q.correctChoiceLabel === c.label && styles.chipTextActive,
                              ]}
                            >
                              {c.label}
                            </Text>
                          </TouchableOpacity>
                          <TextInput
                            style={[styles.input, { flex: 1 }]}
                            value={c.text}
                            onChangeText={(txt) =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === idx
                                    ? {
                                        ...item,
                                        choices: (item.choices || []).map((ch, k) =>
                                          k === ci ? { ...ch, text: txt } : ch
                                        ),
                                      }
                                    : item
                                )
                              )
                            }
                          />
                        </View>
                      ))}
                      <TouchableOpacity
                        style={styles.miniActionPill}
                        onPress={() =>
                          setQuestions((prev) =>
                            prev.map((item, i) => {
                              if (i !== idx) return item;
                              const existing = item.choices || [];
                              const nextLabel = String.fromCharCode(65 + existing.length);
                              return {
                                ...item,
                                choices: [
                                  ...existing,
                                  { label: nextLabel, text: `Option ${nextLabel}` },
                                ],
                              };
                            })
                          )
                        }
                      >
                        <Text style={styles.miniActionText}>+ Add choice</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  {q.answerType === 'self_check' && (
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
                      placeholder="Reference answer for Self-check only (optional — no auto grade)"
                      placeholderTextColor={colors.muted}
                    />
                  )}

                  {/* Hints & Guided Solution Steps */}
                  <Text style={styles.helperText}>
                    Add reviewed solution steps to enable guided solving.
                  </Text>
                  <TextInput
                    style={styles.input}
                    value={q.hints.join(' | ')}
                    onChangeText={(txt) =>
                      setQuestions((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                hints: txt
                                  .split('|')
                                  .map((h) => h.trim())
                                  .filter(Boolean),
                              }
                            : item
                        )
                      )
                    }
                    placeholder="Progressive hints (separate multiple hints with |)"
                    placeholderTextColor={colors.muted}
                  />

                  {q.solutionSteps.map((st, si) => (
                    <View key={st.id} style={styles.stepMiniCard}>
                      <Text style={styles.stepMiniTitle}>
                        Step {si + 1}: {st.title}
                      </Text>
                      <TextInput
                        style={styles.input}
                        value={st.equation || ''}
                        onChangeText={(txt) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    solutionSteps: item.solutionSteps.map((s, k) =>
                                      k === si ? { ...s, equation: txt } : s
                                    ),
                                  }
                                : item
                            )
                          )
                        }
                        placeholder="Step equation (optional)"
                        placeholderTextColor={colors.muted}
                      />
                      <TextInput
                        style={styles.input}
                        value={st.explanation}
                        onChangeText={(txt) =>
                          setQuestions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    solutionSteps: item.solutionSteps.map((s, k) =>
                                      k === si ? { ...s, explanation: txt } : s
                                    ),
                                  }
                                : item
                            )
                          )
                        }
                        placeholder="Step explanation"
                        placeholderTextColor={colors.muted}
                      />
                    </View>
                  ))}

                  <TouchableOpacity
                    style={styles.miniActionPill}
                    onPress={() =>
                      setQuestions((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                solutionSteps: [
                                  ...item.solutionSteps,
                                  {
                                    id: `ws-step-${Date.now()}-${item.solutionSteps.length + 1}`,
                                    title: `Step ${item.solutionSteps.length + 1}`,
                                    explanation: '',
                                  },
                                ],
                              }
                            : item
                        )
                      )
                    }
                  >
                    <Text style={styles.miniActionText}>+ Add reviewed solution step</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </>
          )}

          {/* STEP 5 — PREVIEW & SAVE */}
          {step === 5 && (
            <>
              <View style={styles.inlineGuideBox}>
                <Text style={styles.inlineGuideText}>
                  Your reviewer will appear under the selected class in Practice.
                </Text>
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionLabel}>WORKSHEET REVIEWER SUMMARY</Text>
                <Text style={styles.summaryTitle}>{title || 'Untitled Worksheet Reviewer'}</Text>
                <Text style={styles.bodyText}>
                  • Total questions: {summaryStats.total}
                  {'\n'}• Ready for automatic checking: {summaryStats.autoCheckedCount}
                  {'\n'}• Self-check questions: {summaryStats.selfCheckCount}
                  {'\n'}• With diagrams: {summaryStats.withDiagrams} · With hints: {summaryStats.withHints} · With worked solutions: {summaryStats.withSteps}
                  {'\n'}• Modes unlocked:{' '}
                  {getSupportedModesForSet(questions).modes.join(' · ')}
                </Text>
              </View>

              {summaryStats.unresolved.length > 0 && (
                <View style={styles.warnBox}>
                  <Text style={styles.warnTitle}>
                    Unresolved import issues ({summaryStats.unresolved.length}):
                  </Text>
                  {summaryStats.unresolved.map((u, idx) => (
                    <Text key={idx} style={styles.warnText}>
                      • {u}
                    </Text>
                  ))}
                  <Text style={styles.helperText}>
                    You can fix these in Steps 3–4 or save as a draft to finish later.
                  </Text>
                </View>
              )}

              {isDuplicateSet && (
                <View style={styles.warnBox}>
                  <Text style={styles.warnText}>
                    A problem set with ID &ldquo;{stableSetId}&rdquo; already exists. Choose whether to replace it or save a copy:
                  </Text>
                  <View style={styles.rowGap}>
                    <TouchableOpacity
                      style={[styles.chip, duplicateStrategy === 'new_id' && styles.chipActive]}
                      onPress={() => setDuplicateStrategy('new_id')}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          duplicateStrategy === 'new_id' && styles.chipTextActive,
                        ]}
                      >
                        Create a copy
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.chip, duplicateStrategy === 'replace' && styles.chipActive]}
                      onPress={() => setDuplicateStrategy('replace')}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          duplicateStrategy === 'replace' && styles.chipTextActive,
                        ]}
                      >
                        Replace existing
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <TouchableOpacity
                style={styles.secondaryBtn}
                onPress={() => setShowStudentPreview(true)}
              >
                <Text style={styles.secondaryBtnText}>Preview Student Solving Screen</Text>
              </TouchableOpacity>

              <View style={styles.rowGap}>
                <TouchableOpacity
                  style={[styles.secondaryBtn, { flex: 1 }]}
                  onPress={() => handleSaveFinal('draft')}
                >
                  <Text style={styles.secondaryBtnText}>Save Reviewer Draft</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1 }]}
                  onPress={() => handleSaveFinal('published')}
                >
                  <Text style={styles.primaryBtnText}>Save to Practice</Text>
                </TouchableOpacity>
              </View>
            </>
          )}
        </ScrollView>

        {/* Bottom Wizard Navigation Bar (Back / Next) */}
        <View style={styles.footerBar}>
          <TouchableOpacity
            style={[styles.navBtn, step === 1 && { opacity: 0.45 }]}
            disabled={step === 1}
            onPress={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
          >
            <Text style={styles.navBtnText}>← Back</Text>
          </TouchableOpacity>

          <Text style={styles.footerStepText}>Step {step} of 5</Text>

          {step < 5 ? (
            <TouchableOpacity
              style={styles.navBtnPrimary}
              onPress={() => {
                if (step === 1) {
                  runExtractionStep();
                } else {
                  setStep((s) => Math.min(5, s + 1) as 1 | 2 | 3 | 4 | 5);
                }
              }}
            >
              <Text style={styles.navBtnPrimaryText}>
                {step === 1 ? 'Extract →' : 'Next →'}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={styles.navBtnPrimary}
              onPress={() => handleSaveFinal('published')}
            >
              <Text style={styles.navBtnPrimaryText}>Save ✓</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    </Modal>

    <WorksheetGuideModal visible={showGuide} onClose={() => setShowGuide(false)} />

    <DiagramCropperModal
      visible={cropTargetIdx !== null}
      initialImageDataUrl={
        cropTargetIdx !== null ? questions[cropTargetIdx]?.diagramDataUrl : undefined
      }
      initialDescription={
        cropTargetIdx !== null ? questions[cropTargetIdx]?.diagramDescription : ''
      }
      onClose={() => setCropTargetIdx(null)}
      onSaveCrop={(dataUrl, desc) => {
        if (cropTargetIdx === null) return;
        setQuestions((prev) =>
          prev.map((q, i) =>
            i === cropTargetIdx
              ? { ...q, diagramDataUrl: dataUrl, diagramDescription: desc }
              : q
          )
        );
      }}
    />

    <ProblemSetPlayerModal
      visible={showStudentPreview}
      problemSet={previewSetObject}
      previewMode
      onClose={() => setShowStudentPreview(false)}
    />
    </>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
    backgroundColor: colors.surface,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 15.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.ink,
  },
  headerHelpPill: {
    backgroundColor: colors.blueSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  headerHelpText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.blue,
  },
  headerDraftPill: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  headerDraftText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  stepsStrip: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.pinkLine,
  },
  stepChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: radii.chip,
    backgroundColor: colors.bg,
    alignItems: 'center',
  },
  stepChipActive: { backgroundColor: colors.rose },
  stepChipDone: { backgroundColor: colors.pinkSoft },
  stepChipText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  stepChipTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
  },
  stepChipTextDone: { color: colors.roseText },
  scrollContent: { padding: 14, gap: 12, paddingBottom: 32 },
  inlineGuideBox: {
    backgroundColor: colors.blueSoft,
    borderRadius: radii.cardSmall,
    padding: 11,
  },
  inlineGuideText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: typography.fontFamily.medium,
    color: colors.blue,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    padding: 14,
    gap: 10,
  },
  sectionLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
    letterSpacing: 0.6,
  },
  bodyText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: typography.fontFamily.regular,
    color: colors.muted,
  },
  infoBox: {
    backgroundColor: '#DCFCE7',
    borderRadius: radii.cardSmall,
    padding: 10,
  },
  infoText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: '#166534',
  },
  errBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: radii.cardSmall,
    padding: 12,
    gap: 4,
  },
  errText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
    color: '#B91C1C',
  },
  warnBox: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.cardSmall,
    padding: 12,
    gap: 4,
  },
  warnTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: '#92400E',
  },
  warnText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    color: '#92400E',
  },
  recoveryCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.rose,
    padding: 14,
    gap: 8,
  },
  recoveryTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  recoveryBody: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  input: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13.5,
    fontFamily: typography.fontFamily.regular,
    color: colors.ink,
  },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  textAreaSmall: { minHeight: 62, textAlignVertical: 'top' },
  primaryBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.button,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  primaryBtnSmall: {
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  secondaryBtn: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  secondaryBtnSmall: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    color: colors.roseText,
  },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  rowGapWrap: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    backgroundColor: colors.bg,
  },
  chipActive: { backgroundColor: colors.rose, borderColor: colors.rose },
  chipText: { fontSize: 12, fontFamily: typography.fontFamily.medium, color: colors.ink },
  chipTextActive: { color: '#FFFFFF', fontFamily: typography.fontFamily.bold },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
  },
  draftRowTitle: { fontSize: 13.5, fontFamily: typography.fontFamily.bold, color: colors.ink },
  draftRowMeta: { fontSize: 11.5, fontFamily: typography.fontFamily.regular, color: colors.muted },
  miniBtn: {
    backgroundColor: colors.rose,
    borderRadius: radii.chip,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniBtnText: { fontSize: 11.5, fontFamily: typography.fontFamily.bold, color: '#FFFFFF' },
  miniBtnGhost: {
    backgroundColor: colors.bg,
    borderRadius: radii.chip,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniBtnGhostText: { fontSize: 11.5, fontFamily: typography.fontFamily.medium, color: colors.muted },
  miniActionPill: {
    backgroundColor: colors.pinkSoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
  },
  miniActionText: { fontSize: 11, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  originalPreviewBox: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  originalTextSnippet: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: typography.fontFamily.monoRegular,
    color: colors.ink,
  },
  sitBox: {
    backgroundColor: colors.blueSoft,
    borderRadius: radii.cardSmall,
    padding: 10,
  },
  sitBadge: { fontSize: 11.5, fontFamily: typography.fontFamily.bold, color: colors.blue },
  ungroupText: { fontSize: 11.5, fontFamily: typography.fontFamily.medium, color: colors.roseText },
  previewImg: {
    width: '100%',
    height: 150,
    borderRadius: radii.cardSmall,
    backgroundColor: colors.bg,
  },
  qPreviewLine: {
    fontSize: 13,
    fontFamily: typography.fontFamily.medium,
    color: colors.muted,
  },
  proposalBox: {
    backgroundColor: colors.pinkSoft,
    borderRadius: radii.cardSmall,
    borderWidth: 1,
    borderColor: colors.pinkAccent,
    padding: 10,
    gap: 6,
  },
  proposalTitle: { fontSize: 12, fontFamily: typography.fontFamily.bold, color: colors.roseText },
  proposalValue: { fontSize: 14, fontFamily: typography.fontFamily.bold, color: colors.ink },
  stepMiniCard: {
    backgroundColor: colors.bg,
    borderRadius: radii.cardSmall,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.pinkLine,
  },
  stepMiniTitle: { fontSize: 12, fontFamily: typography.fontFamily.bold, color: colors.ink },
  summaryTitle: { fontSize: 17, fontFamily: typography.fontFamily.bold, color: colors.ink },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.pinkLine,
    backgroundColor: colors.surface,
  },
  navBtn: {
    backgroundColor: colors.bg,
    borderRadius: radii.button,
    borderWidth: 1,
    borderColor: colors.pinkLine,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  navBtnText: { fontSize: 13.5, fontFamily: typography.fontFamily.bold, color: colors.ink },
  footerStepText: { fontSize: 12, fontFamily: typography.fontFamily.medium, color: colors.muted },
  navBtnPrimary: {
    backgroundColor: colors.rose,
    borderRadius: radii.button,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  navBtnPrimaryText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
});
