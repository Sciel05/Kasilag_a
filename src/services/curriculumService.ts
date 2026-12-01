import contentBundle from '../content/content.json';
import {
  BoardSubject,
  Cluster,
  CurriculumCourse,
  CurriculumLesson,
  CurriculumWorksheet,
  Flashcard,
} from '../types';
import { localStore } from './localStore';
import { toISODate } from '../utils/date';

const COURSE_CLUSTER_MAP: Record<
  string,
  { mappedCourseId: string; cluster: Cluster; boardSubject?: BoardSubject }
> = {
  EDA01: { mappedCourseId: 'EDA01', cluster: 'MSTE', boardSubject: 'MATH' },
  MECH02: { mappedCourseId: 'MECH02', cluster: 'MSTE', boardSubject: 'MATH' },
  CE03: { mappedCourseId: 'CE03', cluster: 'MSTE', boardSubject: 'MATH' },
  CE03L: { mappedCourseId: 'CE03L', cluster: 'MSTE', boardSubject: 'MATH' },
  CE04: { mappedCourseId: 'deformable', cluster: 'PSAD', boardSubject: 'PSAD' },
  CE05: { mappedCourseId: 'CE05', cluster: 'MSTE', boardSubject: 'PSAD' },
  CE05L: { mappedCourseId: 'CE05L', cluster: 'MSTE', boardSubject: 'PSAD' },
};

const rawCourses = (contentBundle as any).courses as Array<any>;

export const curriculumCourses: CurriculumCourse[] = rawCourses.map((rc) => {
  const mapping = COURSE_CLUSTER_MAP[rc.id] || {
    mappedCourseId: rc.id,
    cluster: 'Other' as Cluster,
  };
  return {
    id: rc.id,
    mappedCourseId: mapping.mappedCourseId,
    title: rc.title,
    kind: rc.kind === 'laboratory' ? 'laboratory' : 'lecture',
    cluster: mapping.cluster,
    boardSubject: mapping.boardSubject,
    lessons: (rc.lessons || []).map((l: any) => ({
      ...l,
      courseId: mapping.mappedCourseId,
    })),
  };
});

const WORKSHEET_ROWS_KEY = 'worksheet_rows';
let storedWorksheetRows: Record<string, Record<string, string>[]> = localStore.getJson(
  WORKSHEET_ROWS_KEY,
  {}
);

const worksheetListeners = new Set<() => void>();

function notifyWorksheetListeners() {
  worksheetListeners.forEach((fn) => fn());
}

export const curriculumService = {
  getCourses(): CurriculumCourse[] {
    return curriculumCourses;
  },

  getCoursesByCluster(cluster?: string): CurriculumCourse[] {
    if (!cluster || cluster === 'All') return curriculumCourses;
    return curriculumCourses.filter((c) => c.cluster === cluster);
  },

  getCourseByAppCourseId(courseId: string): CurriculumCourse | null {
    return (
      curriculumCourses.find(
        (c) => c.mappedCourseId === courseId || c.id === courseId
      ) || null
    );
  },

  getLessonsForCourse(courseId: string): CurriculumLesson[] {
    const course = this.getCourseByAppCourseId(courseId);
    return course ? course.lessons : [];
  },

  getLessonById(lessonId: string): { course: CurriculumCourse; lesson: CurriculumLesson } | null {
    for (const course of curriculumCourses) {
      const lesson = course.lessons.find((l) => l.id === lessonId);
      if (lesson) return { course, lesson };
    }
    return null;
  },

  getAllRecallFlashcards(): Flashcard[] {
    const today = toISODate();
    const cards: Flashcard[] = [];
    for (const course of curriculumCourses) {
      for (const lesson of course.lessons) {
        for (const rc of lesson.recallCards || []) {
          cards.push({
            id: rc.id,
            courseId: course.mappedCourseId,
            cluster: course.cluster,
            cardType: 'concept',
            prompt: rc.front,
            answer: rc.back,
            ease: 2.5,
            interval: 1,
            dueDate: today,
            dueToday: true,
          });
        }
      }
    }
    return cards;
  },

  getWorksheetRows(lessonId: string, defaultWorksheet?: CurriculumWorksheet): Record<string, string>[] {
    if (storedWorksheetRows[lessonId]) {
      return storedWorksheetRows[lessonId];
    }
    return defaultWorksheet?.rows || [];
  },

  saveWorksheetRows(lessonId: string, rows: Record<string, string>[]): void {
    storedWorksheetRows = {
      ...storedWorksheetRows,
      [lessonId]: rows,
    };
    localStore.setJson(WORKSHEET_ROWS_KEY, storedWorksheetRows);
    notifyWorksheetListeners();
  },

  subscribeWorksheets(listener: () => void): () => void {
    worksheetListeners.add(listener);
    return () => worksheetListeners.delete(listener);
  },
};
