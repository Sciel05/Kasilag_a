import {
  Cluster,
  CurriculumCourse,
  CurriculumLesson,
  CustomProblemSet,
  ProblemSetQuestion,
  UnfinishedSetAttempt,
  WorksheetImportDraft,
} from '../types';
import { localStore } from './localStore';
import { curriculumService } from './curriculumService';
import {
  EXAMPLE_PROBLEM_SET_OBJECT,
  PROBLEM_SET_FORMAT,
  PROBLEM_SET_SCHEMA_VERSION,
} from '../utils/problemSetImport';

const USER_PROBLEM_SETS_KEY = 'user_problem_sets_v1';
const WORKSHEET_DRAFTS_KEY = 'worksheet_import_drafts_v1';
const UNFINISHED_ATTEMPTS_KEY = 'unfinished_set_attempts_v1';
const WORKSHEET_GUIDE_HIDE_KEY = 'worksheet_guide_hide_auto_v1';

let storedUserSets: CustomProblemSet[] = localStore.getJson<CustomProblemSet[]>(
  USER_PROBLEM_SETS_KEY,
  []
);
let storedWorksheetDrafts: WorksheetImportDraft[] = localStore.getJson<WorksheetImportDraft[]>(
  WORKSHEET_DRAFTS_KEY,
  []
);
let storedUnfinishedAttempts: Record<string, UnfinishedSetAttempt> =
  localStore.getJson<Record<string, UnfinishedSetAttempt>>(UNFINISHED_ATTEMPTS_KEY, {});
let hideWorksheetGuideAuto: boolean = localStore.getJson<boolean>(WORKSHEET_GUIDE_HIDE_KEY, false);

const listeners = new Set<() => void>();

function notify() {
  localStore.setJson(USER_PROBLEM_SETS_KEY, storedUserSets);
  localStore.setJson(WORKSHEET_DRAFTS_KEY, storedWorksheetDrafts);
  localStore.setJson(UNFINISHED_ATTEMPTS_KEY, storedUnfinishedAttempts);
  localStore.setJson(WORKSHEET_GUIDE_HIDE_KEY, hideWorksheetGuideAuto);
  listeners.forEach((fn) => fn());
}

export function convertCurriculumLessonToProblemSet(
  course: CurriculumCourse,
  lesson: CurriculumLesson
): CustomProblemSet {
  const questions: ProblemSetQuestion[] = (lesson.practiceSet?.questions || []).map((q) => {
    const hasFields = Array.isArray(q.fields) && q.fields.length > 0;
    const singleField = hasFields && q.fields!.length === 1 ? q.fields![0] : null;
    const multiFieldSummary =
      hasFields && q.fields!.length > 1
        ? q.fields!.map((f) => `${f.id} = ${f.value} ${f.unit}`).join('; ')
        : undefined;

    const solutionSteps =
      q.solutionStages && q.solutionStages.length > 0
        ? q.solutionStages.map((s, idx) => ({
            id: `${q.id}-stage-${idx + 1}`,
            title: s.title,
            explanation: s.explanation,
          }))
        : (q.solutionSteps || []).map((txt, idx) => ({
            id: `${q.id}-step-${idx + 1}`,
            title: `Step ${idx + 1}`,
            explanation: txt,
          }));

    return {
      id: q.id,
      statement: q.prompt,
      givenValues: multiFieldSummary
        ? `Target fields (${q.fields!.map((f) => `${f.id} [${f.unit}]`).join(', ')})`
        : undefined,
      diagramAssetKey: q.image?.path,
      diagramSpec: q.diagram,
      diagramDescription: q.image?.alt || q.diagram?.alt,
      answerType: singleField ? 'numeric' : 'self_check',
      correctNumeric: singleField ? singleField.value : undefined,
      unit: singleField ? singleField.unit : undefined,
      tolerance: singleField ? singleField.absoluteTolerance : undefined,
      expectedSelfCheckAnswer: q.answer,
      hints: q.hint ? [q.hint] : [],
      solutionSteps,
    };
  });

  return {
    id: lesson.practiceSet?.id || `kasilag-${lesson.id}`,
    schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
    format: PROBLEM_SET_FORMAT,
    title: lesson.title,
    courseId: course.mappedCourseId,
    chapterId: lesson.id,
    topic: lesson.title,
    cluster: course.cluster,
    sourceMaterialTitle: `${course.title} · Lesson ${lesson.id}`,
    origin: 'kasilag_content',
    status: 'published',
    questions,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

export const problemSetService = {
  getUserSets(cluster?: string): CustomProblemSet[] {
    if (!cluster || cluster === 'All') return [...storedUserSets];
    return storedUserSets.filter((s) => s.cluster === cluster);
  },

  getCurriculumProblemSets(cluster?: string): CustomProblemSet[] {
    const courses = curriculumService.getCoursesByCluster(cluster);
    const sets: CustomProblemSet[] = [];
    for (const c of courses) {
      for (const l of c.lessons) {
        sets.push(convertCurriculumLessonToProblemSet(c, l));
      }
    }
    return sets;
  },

  getAllUnifiedSets(cluster?: string): CustomProblemSet[] {
    return [...this.getUserSets(cluster), ...this.getCurriculumProblemSets(cluster)];
  },

  getSetById(id: string): CustomProblemSet | null {
    const userHit = storedUserSets.find((s) => s.id === id);
    if (userHit) return userHit;
    return this.getCurriculumProblemSets('All').find((s) => s.id === id) || null;
  },

  hasUserSetId(id: string): boolean {
    return storedUserSets.some((s) => s.id === id);
  },

  saveUserSet(
    draft: CustomProblemSet,
    conflictStrategy: 'replace' | 'new_id' = 'replace'
  ): CustomProblemSet {
    const now = new Date().toISOString();
    let finalId = draft.id || `pset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const existingIdx = storedUserSets.findIndex((s) => s.id === finalId);
    if (existingIdx !== -1 && conflictStrategy === 'new_id') {
      finalId = `${finalId}-${Date.now().toString().slice(-4)}`;
    }

    const record: CustomProblemSet = {
      ...draft,
      id: finalId,
      schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
      format: PROBLEM_SET_FORMAT,
      updatedAt: now,
      createdAt: draft.createdAt || now,
    };

    const idxAfter = storedUserSets.findIndex((s) => s.id === finalId);
    if (idxAfter !== -1) {
      storedUserSets = storedUserSets.map((s, idx) => (idx === idxAfter ? record : s));
    } else {
      storedUserSets = [record, ...storedUserSets];
    }

    notify();
    return record;
  },

  deleteUserSet(id: string): void {
    storedUserSets = storedUserSets.filter((s) => s.id !== id);
    delete storedUnfinishedAttempts[id];
    notify();
  },

  shouldShowWorksheetGuide(): boolean {
    return !hideWorksheetGuideAuto;
  },

  setHideWorksheetGuide(hide: boolean): void {
    hideWorksheetGuideAuto = hide;
    notify();
  },

  getWorksheetDrafts(): WorksheetImportDraft[] {
    return [...storedWorksheetDrafts];
  },

  saveWorksheetDraft(draft: WorksheetImportDraft): WorksheetImportDraft {
    const updated: WorksheetImportDraft = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    const idx = storedWorksheetDrafts.findIndex((d) => d.id === updated.id);
    if (idx !== -1) {
      storedWorksheetDrafts = storedWorksheetDrafts.map((d, i) => (i === idx ? updated : d));
    } else {
      storedWorksheetDrafts = [updated, ...storedWorksheetDrafts];
    }
    notify();
    return updated;
  },

  deleteWorksheetDraft(id: string): void {
    storedWorksheetDrafts = storedWorksheetDrafts.filter((d) => d.id !== id);
    notify();
  },

  getUnfinishedAttempt(setId: string): UnfinishedSetAttempt | null {
    return storedUnfinishedAttempts[setId] || null;
  },

  getUnfinishedAttemptSetIds(): string[] {
    return Object.keys(storedUnfinishedAttempts);
  },

  saveUnfinishedAttempt(attempt: UnfinishedSetAttempt): void {
    storedUnfinishedAttempts = {
      ...storedUnfinishedAttempts,
      [attempt.setId]: {
        ...attempt,
        updatedAt: new Date().toISOString(),
      },
    };
    notify();
  },

  clearUnfinishedAttempt(setId: string): void {
    if (!storedUnfinishedAttempts[setId]) return;
    const next = { ...storedUnfinishedAttempts };
    delete next[setId];
    storedUnfinishedAttempts = next;
    notify();
  },

  exportSetAsJson(set: CustomProblemSet): string {
    const payload = {
      format: PROBLEM_SET_FORMAT,
      schemaVersion: PROBLEM_SET_SCHEMA_VERSION,
      id: set.id,
      title: set.title,
      courseId: set.courseId,
      chapterId: set.chapterId,
      topic: set.topic,
      cluster: set.cluster,
      sourceMaterialTitle: set.sourceMaterialTitle,
      linkedSourceId: set.linkedSourceId,
      answerKeyMaterialTitle: set.answerKeyMaterialTitle,
      linkedAnswerKeySourceId: set.linkedAnswerKeySourceId,
      questions: set.questions.map((q) => ({
        id: q.id,
        questionNumberLabel: q.questionNumberLabel,
        situationGroupId: q.situationGroupId,
        situationTitle: q.situationTitle,
        situationPrompt: q.situationPrompt,
        statement: q.statement,
        givenValues: q.givenValues,
        diagramDataUrl: q.diagramDataUrl,
        diagramAssetKey: q.diagramAssetKey,
        diagramDescription: q.diagramDescription,
        answerType: q.answerType,
        correctNumeric: q.correctNumeric,
        unit: q.unit,
        tolerance: q.tolerance,
        choices: q.choices,
        correctChoiceLabel: q.correctChoiceLabel,
        expectedSelfCheckAnswer: q.expectedSelfCheckAnswer,
        hints: q.hints,
        solutionSteps: q.solutionSteps,
      })),
    };
    return JSON.stringify(payload, null, 2);
  },

  getTemplateJson(): string {
    return JSON.stringify(EXAMPLE_PROBLEM_SET_OBJECT, null, 2);
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
