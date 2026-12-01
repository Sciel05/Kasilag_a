import {
  Course,
  Subject,
  Chapter,
  Source,
  SourceKind,
  BoardSubject,
  Cluster,
  Primer,
  Formula,
  Program,
} from '../types';
import {
  mockPrograms,
  mockCourses,
  mockChapters,
  mockPrimers,
  mockFormulas,
  mockRecentSources,
  mockFlashcards,
} from '../data/mock/courses';
import { curriculumCourses } from './curriculumService';
import { localStore } from './localStore';

const COURSES_STATE_KEY = 'courses_state_v2';

interface StoredCoursesState {
  programs: Program[];
  courses: Course[];
  chapters: Record<string, Chapter[]>;
  unsortedSources: Record<string, Source[]>;
  formulas: Formula[];
  recentSources: Source[];
}

const DEFAULT_SEMESTER_BY_COURSE: Record<string, string> = {
  deformable: '1st Semester',
  EDA01: '1st Semester',
  MECH02: '1st Semester',
  CE03: '1st Semester',
  CE03L: '1st Semester',
  structural: '2nd Semester',
  geotech: '2nd Semester',
  hydraulics: '2nd Semester',
  CE05: '2nd Semester',
  CE05L: '2nd Semester',
};

function formatFormulaAsNote(f: Formula): string {
  const vars = f.variables.length
    ? `\n\nVariables:\n${f.variables.map((v) => `• ${v.symbol}: ${v.meaning} (${v.unit})`).join('\n')}`
    : '';
  const steps = f.derivationSteps.length
    ? `\n\nDerivation / Solution Steps:\n${f.derivationSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}`
    : '';
  return `${f.label}\nEquation: ${f.plainText}${vars}${steps}`;
}

function buildInitialCoursesState(): StoredCoursesState {
  const baseCourses: Course[] = mockCourses.map((c) => ({
    ...c,
    semester: c.semester || DEFAULT_SEMESTER_BY_COURSE[c.id] || '1st Semester',
  }));
  const baseChapters: Record<string, Chapter[]> = JSON.parse(JSON.stringify(mockChapters));
  const baseFormulas: Formula[] = [...mockFormulas];
  const baseUnsorted: Record<string, Source[]> = {
    deformable: [
      {
        id: 'src-def-unsorted-1',
        courseId: 'deformable',
        chapterId: undefined,
        kind: 'file',
        fileExt: 'PDF',
        title: 'Course Syllabus & Board Exam Outline.pdf',
        createdAt: '3 weeks ago',
        pinned: true,
        order: 1,
      },
    ],
  };

  // Ensure canonical Truss file lives inside Structural Chapter 1 and Beam Reactions links its primer/guide
  const strCh1 = baseChapters.structural?.[0];
  if (strCh1) {
    const beamSrc = strCh1.sources.find((s) => s.id === 'src-str-pinned-beam');
    if (beamSrc) {
      beamSrc.fileExt = 'GUIDE';
      beamSrc.companions = {
        flashcardCount: 4,
        hasSummary: true,
        primerId: 'primer-beam-reactions',
      };
    }
    const trussTemplate = mockRecentSources.find((s) => s.id === 'src-str-pinned-1');
    if (trussTemplate && !strCh1.sources.some((s) => s.id === 'src-str-pinned-1')) {
      strCh1.sources.splice(1, 0, {
        ...trussTemplate,
        courseId: 'structural',
        chapterId: 'ch-str-1',
        order: 2,
      });
    }
  }

  // Merge curriculum courses (EDA01, MECH02, CE03, CE03L, CE05, CE05L) into the single folder grid.
  // CE04 enriches the existing 'deformable' course so there is no duplicate folder.
  for (const cc of curriculumCourses) {
    if (cc.mappedCourseId === 'deformable') {
      const existingChapters = baseChapters.deformable || [];
      cc.lessons.forEach((lesson, idx) => {
        const matchedCh = existingChapters.find((ch) =>
          ch.name.toLowerCase().includes(lesson.title.toLowerCase().slice(0, 12))
        );
        if (matchedCh) {
          if (!matchedCh.sources.some((s) => s.companions?.lessonId === lesson.id)) {
            matchedCh.sources.push({
              id: `src-lesson-${lesson.id}`,
              courseId: 'deformable',
              chapterId: matchedCh.id,
              kind: 'note',
              fileExt: 'LESSON',
              title: `${lesson.title} — Interactive Lesson`,
              noteBody: `${lesson.whatItSolves}\n\n${lesson.whatItIs}`,
              createdAt: 'Curriculum Pack',
              pinned: false,
              order: matchedCh.sources.length + 1,
              companions: {
                flashcardCount: lesson.recallCards.length,
                hasSummary: true,
                lessonId: lesson.id,
              },
            });
          }
        } else if (!existingChapters.some((ch) => ch.id === `ch-ce04-${lesson.id}`)) {
          const chId = `ch-ce04-${lesson.id}`;
          const noteSource: Source = {
            id: `src-ce04-${lesson.id}`,
            courseId: 'deformable',
            chapterId: chId,
            kind: 'note',
            fileExt: 'NOTE',
            title: `${lesson.title} — Summary & Example`,
            noteBody: `${lesson.whatItSolves}\n\n${lesson.whatItIs}\n\nFormulas:\n${lesson.formulas.map((f) => `• ${f.expression}`).join('\n')}\n\nWorked Example:\n${lesson.workedExample.prompt}\nAnswer: ${lesson.workedExample.answer}`,
            createdAt: 'Curriculum Pack',
            pinned: false,
            order: 1,
            companions: {
              flashcardCount: lesson.recallCards.length,
              hasSummary: true,
            },
          };
          const lessonSource: Source = {
            id: `src-lesson-${lesson.id}`,
            courseId: 'deformable',
            chapterId: chId,
            kind: 'note',
            fileExt: 'LESSON',
            title: `${lesson.title} — Interactive Lesson`,
            noteBody: `${lesson.whatItSolves}\n\n${lesson.whatItIs}`,
            createdAt: 'Curriculum Pack',
            pinned: false,
            order: 2,
            companions: {
              flashcardCount: lesson.recallCards.length,
              hasSummary: true,
              lessonId: lesson.id,
            },
          };
          existingChapters.push({
            id: chId,
            courseId: 'deformable',
            name: `Unit ${idx + 1} · ${lesson.title}`,
            order: existingChapters.length + 1,
            sourcesCount: 2,
            mastered: false,
            statusText: `${lesson.recallCards.length} cards`,
            sources: [noteSource, lessonSource],
            keyFormulas: lesson.formulas.map((f) => f.expression),
            workedExamplesCount: 1,
            conceptQuestionsCount: lesson.practiceSet.questions.length,
          });
        }
      });
      baseChapters.deformable = existingChapters;
      continue;
    }

    const totalCards = cc.lessons.reduce((a, l) => a + l.recallCards.length, 0);
    const chapters: Chapter[] = cc.lessons.map((lesson, idx) => {
      const chId = `ch-${lesson.id}`;
      const sources: Source[] = [
        {
          id: `src-${cc.id}-${lesson.id}`,
          courseId: cc.mappedCourseId,
          chapterId: chId,
          kind: 'note',
          fileExt: 'NOTE',
          title: `${lesson.title} — Lesson Notes`,
          noteBody: `${lesson.whatItSolves}\n\n${lesson.whatItIs}\n\nKey Formulas:\n${lesson.formulas.map((f) => `• ${f.expression}`).join('\n')}\n\nWorked Example:\n${lesson.workedExample.prompt}\nAnswer: ${lesson.workedExample.answer}`,
          createdAt: 'Curriculum Pack',
          pinned: false,
          order: 1,
          companions: {
            flashcardCount: lesson.recallCards.length,
            hasSummary: true,
          },
        },
        {
          id: `src-lesson-${lesson.id}`,
          courseId: cc.mappedCourseId,
          chapterId: chId,
          kind: 'note',
          fileExt: 'LESSON',
          title: `${lesson.title} — Interactive Lesson`,
          noteBody: `${lesson.whatItSolves}\n\n${lesson.whatItIs}`,
          createdAt: 'Curriculum Pack',
          pinned: false,
          order: 2,
          companions: {
            flashcardCount: lesson.recallCards.length,
            hasSummary: true,
            lessonId: lesson.id,
          },
        },
      ];
      if (lesson.worksheet) {
        sources.push({
          id: `src-ws-${lesson.id}`,
          courseId: cc.mappedCourseId,
          chapterId: chId,
          kind: 'file',
          fileExt: 'LAB',
          title: `${lesson.title} Worksheet`,
          noteBody: `Lab / Field Worksheet Columns:\n${lesson.worksheet.columns.join(' | ')}`,
          createdAt: 'Curriculum Pack',
          pinned: false,
          order: 3,
        });
      }
      return {
        id: chId,
        courseId: cc.mappedCourseId,
        name: `Lesson ${idx + 1} · ${lesson.title}`,
        order: idx + 1,
        sourcesCount: sources.length,
        mastered: false,
        statusText: `${lesson.practiceSet.questions.length} activities`,
        sources,
        keyFormulas: lesson.formulas.map((f) => f.expression),
        workedExamplesCount: 1,
        conceptQuestionsCount: lesson.practiceSet.questions.length,
      };
    });

    baseChapters[cc.mappedCourseId] = chapters;
    baseCourses.push({
      id: cc.mappedCourseId,
      userId: 'user-1',
      programId: 'prog-ce',
      name: cc.title,
      semester: DEFAULT_SEMESTER_BY_COURSE[cc.mappedCourseId] || '1st Semester',
      boardSubject: cc.boardSubject,
      cluster: cc.cluster,
      chaptersCount: chapters.length,
      sourcesCount: chapters.reduce((a, ch) => a + ch.sources.length, 0),
      cardsCount: totalCards,
    });

    const firstFormulaLesson = cc.lessons.find((l) => l.formulas.length > 0);
    if (firstFormulaLesson) {
      const fObj: Formula = {
        id: `formula-${cc.id.toLowerCase()}`,
        courseId: cc.mappedCourseId,
        label: firstFormulaLesson.title,
        plainText: firstFormulaLesson.formulas[0].expression,
        latex: firstFormulaLesson.formulas[0].expression,
        variables: [],
        derivationSteps: firstFormulaLesson.workedExample.solutionStages.map(
          (st) => `${st.title}: ${st.explanation}`
        ),
        pinned: false,
      };
      baseFormulas.push(fObj);
      const targetCh = chapters.find((ch) => ch.id === `ch-${firstFormulaLesson.id}`);
      if (targetCh) {
        targetCh.sources.push({
          id: `src-${fObj.id}`,
          courseId: cc.mappedCourseId,
          chapterId: targetCh.id,
          kind: 'note',
          fileExt: 'FORMULA',
          title: `Formula · ${fObj.label} (${fObj.plainText})`,
          noteBody: formatFormulaAsNote(fObj),
          createdAt: 'Curriculum Pack',
          pinned: false,
          order: targetCh.sources.length + 1,
          companions: { hasSummary: true, formulaId: fObj.id },
        });
      }
    }
  }

  // Place mock primers into their relevant chapters (or Class resources if none applies)
  const primerTargetChapter: Record<string, string | undefined> = {
    'primer-1': baseChapters.deformable?.find((c) => c.id === 'ch-ce04-ce04-06')?.id
      || baseChapters.deformable?.find((c) => c.id === 'ch-ce04-ce04-05')?.id,
    'primer-2': 'ch-def-3',
    'primer-3': 'ch-hyd-2',
    'primer-4': 'ch-geo-1',
  };

  for (const primer of mockPrimers) {
    if (primer.id === 'primer-beam-reactions') continue; // Already attached to src-str-pinned-beam in ch-str-1
    const chId = primerTargetChapter[primer.id];
    const primerSource: Source = {
      id: `src-${primer.id}`,
      courseId: primer.courseId,
      chapterId: chId,
      kind: 'note',
      fileExt: 'PRIMER',
      title: primer.title,
      noteBody: primer.body,
      createdAt: `${primer.readMinutes} min read`,
      pinned: false,
      order: 90,
      companions: { hasSummary: true, primerId: primer.id },
    };
    const ch = chId ? (baseChapters[primer.courseId] || []).find((c) => c.id === chId) : undefined;
    if (ch) {
      ch.sources.push(primerSource);
    } else {
      if (!baseUnsorted[primer.courseId]) baseUnsorted[primer.courseId] = [];
      baseUnsorted[primer.courseId].push(primerSource);
    }
  }

  // Place core formulas into their matching chapter (or Class resources for structural Euler buckling)
  const formulaTargetChapter: Record<string, string | undefined> = {
    'formula-torsion': 'ch-def-3',
    'formula-flexure': baseChapters.deformable?.find((c) => c.id === 'ch-ce04-ce04-05')?.id,
    'formula-bernoulli': 'ch-hyd-2',
    'formula-euler': undefined, // Class resources
  };

  for (const formula of mockFormulas) {
    const chId = formulaTargetChapter[formula.id];
    const fSource: Source = {
      id: `src-${formula.id}`,
      courseId: formula.courseId,
      chapterId: chId,
      kind: 'note',
      fileExt: 'FORMULA',
      title: `Formula · ${formula.label} (${formula.plainText})`,
      noteBody: formatFormulaAsNote(formula),
      createdAt: 'Key Formula',
      pinned: false,
      order: 91,
      companions: { hasSummary: true, formulaId: formula.id },
    };
    const ch = chId ? (baseChapters[formula.courseId] || []).find((c) => c.id === chId) : undefined;
    if (ch) {
      ch.sources.push(fSource);
    } else {
      if (!baseUnsorted[formula.courseId]) baseUnsorted[formula.courseId] = [];
      baseUnsorted[formula.courseId].push(fSource);
    }
  }

  // Recalculate exact chapter & course counts
  baseCourses.forEach((course) => {
    const chs = baseChapters[course.id] || [];
    chs.forEach((ch, idx) => {
      ch.order = idx + 1;
      ch.sources.forEach((s, sIdx) => {
        s.order = sIdx + 1;
      });
      ch.sourcesCount = ch.sources.length;
    });
    const unsorted = baseUnsorted[course.id] || [];
    course.chaptersCount = chs.length;
    course.sourcesCount = chs.reduce((sum, ch) => sum + ch.sources.length, 0) + unsorted.length;
  });

  // Build Recent Sources strictly from canonical chapter/unsorted source IDs (no duplicate IDs!)
  const findCanonical = (id: string): Source | undefined => {
    for (const chs of Object.values(baseChapters)) {
      for (const ch of chs) {
        const hit = ch.sources.find((s) => s.id === id);
        if (hit) return hit;
      }
    }
    for (const list of Object.values(baseUnsorted)) {
      const hit = list.find((s) => s.id === id);
      if (hit) return hit;
    }
    return undefined;
  };

  const recentIds = [
    'src-str-pinned-beam',
    'src-def-3-1',
    'src-def-3-3',
    'src-hyd-3-1',
    'src-str-1-2',
    'src-hyd-2-3',
    'src-def-2-3',
    'src-str-2-1',
    'src-def-1-1',
    'src-def-1-2',
    'src-str-pinned-1',
    'src-geo-1-3',
  ];
  const baseRecent: Source[] = recentIds
    .map((id) => findCanonical(id))
    .filter((s): s is Source => Boolean(s))
    .map((s) => ({ ...s }));

  return {
    programs: [...mockPrograms],
    courses: baseCourses,
    chapters: baseChapters,
    unsortedSources: baseUnsorted,
    formulas: baseFormulas,
    recentSources: baseRecent,
  };
}

const initialState = localStore.getJson<StoredCoursesState>(
  COURSES_STATE_KEY,
  buildInitialCoursesState()
);

let localPrograms: Program[] = initialState.programs;
let localCourses: Course[] = initialState.courses.map((c) => ({
  ...c,
  semester: c.semester || DEFAULT_SEMESTER_BY_COURSE[c.id] || '1st Semester',
}));
let localChapters: Record<string, Chapter[]> = initialState.chapters;
let localUnsortedSources: Record<string, Source[]> = initialState.unsortedSources;
let localPrimers: Primer[] = [...mockPrimers];
let localFormulas: Formula[] = initialState.formulas;
let localRecentSources: Source[] = initialState.recentSources;

// Ensure stored course chapter/source counts match actual stored items on startup
localCourses = localCourses.map((c) => {
  const chs = localChapters[c.id] || [];
  const unsorted = localUnsortedSources[c.id] || [];
  const exactSources = chs.reduce((sum, ch) => sum + (ch.sources?.length || 0), 0) + unsorted.length;
  return {
    ...c,
    chaptersCount: chs.length,
    sourcesCount: exactSources,
  };
});

let lastPersistError: string | null = null;

function persistCoursesState(): boolean {
  const res = localStore.setJson<StoredCoursesState>(COURSES_STATE_KEY, {
    programs: localPrograms,
    courses: localCourses,
    chapters: localChapters,
    unsortedSources: localUnsortedSources,
    formulas: localFormulas,
    recentSources: localRecentSources,
  });
  lastPersistError = res.ok ? null : (res.error || 'Storage write failed.');
  return res.ok;
}

function mutateSourceAcrossStores(sourceId: string, updater: (src: Source) => void): Source | null {
  let found: Source | null = null;
  for (const chs of Object.values(localChapters)) {
    for (const ch of chs) {
      for (const s of ch.sources) {
        if (s.id === sourceId) {
          updater(s);
          found = s;
        }
      }
    }
  }
  for (const list of Object.values(localUnsortedSources)) {
    for (const s of list) {
      if (s.id === sourceId) {
        updater(s);
        found = s;
      }
    }
  }
  for (const s of localRecentSources) {
    if (s.id === sourceId) {
      updater(s);
      if (!found) found = s;
    }
  }
  return found;
}

type CourseListener = (courses: Course[]) => void;
const listeners = new Set<CourseListener>();

function notify() {
  persistCoursesState();
  const current = [...localCourses];
  listeners.forEach((fn) => fn(current));
}

export const courseService = {
  // Programs
  async getPrograms(): Promise<Program[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    return [...localPrograms];
  },

  getProgramsSync(): Program[] {
    return [...localPrograms];
  },

  async addProgram(name: string): Promise<Program> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Course (Program) name cannot be empty');
    }
    const exists = localPrograms.some(
      (p) => p.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      throw new Error('A course program with this name already exists');
    }
    const newProg: Program = {
      id: `prog-${Date.now()}`,
      name: trimmed,
    };
    localPrograms.push(newProg);
    notify();
    return newProg;
  },

  async deleteProgram(programId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const hasSubjects = localCourses.some((c) => c.programId === programId);
    if (hasSubjects) {
      throw new Error('Move or delete its subjects first.');
    }
    localPrograms = localPrograms.filter((p) => p.id !== programId);
    notify();
  },

  // Subjects / Courses
  async getCourses(cluster?: string): Promise<Course[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (!cluster || cluster === 'All') {
      return [...localCourses];
    }
    return localCourses.filter((c) => c.cluster === cluster);
  },

  getCoursesSync(): Course[] {
    return [...localCourses];
  },

  async getCourseById(courseId: string): Promise<Course | null> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return localCourses.find((c) => c.id === courseId) || null;
  },

  async addSubject(data: {
    name: string;
    programId?: string;
    semester?: string;
    cluster?: Cluster;
    boardSubject?: BoardSubject;
  }): Promise<Course> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const trimmed = data.name.trim();
    if (!trimmed) {
      throw new Error('Subject name cannot be empty');
    }

    const defaultProgId = localPrograms[0]?.id || 'prog-ce';
    const programId = data.programId || defaultProgId;

    const exists = localCourses.some(
      (c) =>
        c.programId === programId &&
        c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      throw new Error('A subject with this name already exists in this course');
    }

    const newSubjectId = `subj-${Date.now()}`;
    const newCourse: Course = {
      id: newSubjectId,
      userId: 'user-1',
      programId,
      name: trimmed,
      semester: data.semester?.trim() || '1st Semester',
      boardSubject: data.boardSubject,
      cluster: data.cluster,
      chaptersCount: 3,
      sourcesCount: 0,
      cardsCount: 0,
    };

    localCourses.push(newCourse);

    // Initialize with Chapter 1, 2, 3 empty
    localChapters[newSubjectId] = [
      {
        id: `ch-${newSubjectId}-1`,
        courseId: newSubjectId,
        name: 'Chapter 1',
        order: 1,
        sourcesCount: 0,
        mastered: false,
        sources: [],
      },
      {
        id: `ch-${newSubjectId}-2`,
        courseId: newSubjectId,
        name: 'Chapter 2',
        order: 2,
        sourcesCount: 0,
        mastered: false,
        sources: [],
      },
      {
        id: `ch-${newSubjectId}-3`,
        courseId: newSubjectId,
        name: 'Chapter 3',
        order: 3,
        sourcesCount: 0,
        mastered: false,
        sources: [],
      },
    ];
    localUnsortedSources[newSubjectId] = [];

    notify();
    return newCourse;
  },

  async addCourse(data: {
    name: string;
    cluster?: Cluster;
    boardSubject?: BoardSubject;
    programId?: string;
  }): Promise<Course> {
    return this.addSubject(data);
  },

  async updateSubject(
    courseId: string,
    patch: { name?: string; semester?: string; cluster?: Cluster }
  ): Promise<Course> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    const target = localCourses.find((c) => c.id === courseId);
    if (!target) {
      throw new Error('Subject not found');
    }
    if (patch.name !== undefined) {
      const trimmed = patch.name.trim();
      if (!trimmed) {
        throw new Error('Subject name cannot be empty');
      }
      const exists = localCourses.some(
        (c) =>
          c.id !== courseId &&
          c.programId === target.programId &&
          c.name.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) {
        throw new Error('A subject with this name already exists in this course');
      }
      target.name = trimmed;
    }
    if (patch.semester !== undefined) {
      target.semester = patch.semester.trim() || '1st Semester';
    }
    if (patch.cluster !== undefined) {
      target.cluster = patch.cluster;
    }
    notify();
    return { ...target };
  },

  async renameSubject(courseId: string, newName: string): Promise<Course> {
    return this.updateSubject(courseId, { name: newName });
  },

  async deleteSubject(courseIdOrName: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const target = courseIdOrName.trim().toLowerCase();
    const removed = localCourses.find(
      (c) => c.id === courseIdOrName || c.name.trim().toLowerCase() === target
    );
    if (removed) {
      delete localChapters[removed.id];
      delete localUnsortedSources[removed.id];
    }
    localCourses = localCourses.filter(
      (c) => c.id !== courseIdOrName && c.name.trim().toLowerCase() !== target
    );
    notify();
  },

  // Chapters
  async getChaptersByCourse(courseId: string): Promise<Chapter[]> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return localChapters[courseId] ? [...localChapters[courseId]] : [];
  },

  getChaptersByCourseSync(courseId: string): Chapter[] {
    return localChapters[courseId] ? [...localChapters[courseId]] : [];
  },

  getUnsortedSourcesSync(courseId: string): Source[] {
    return localUnsortedSources[courseId] ? [...localUnsortedSources[courseId]] : [];
  },

  getAllSourcesSync(): Source[] {
    const seen = new Set<string>();
    const result: Source[] = [];
    const pushIfNew = (s: Source) => {
      if (!seen.has(s.id)) {
        seen.add(s.id);
        result.push(s);
      }
    };
    localRecentSources.forEach(pushIfNew);
    Object.values(localChapters).forEach((chs) =>
      chs.forEach((ch) => ch.sources.forEach(pushIfNew))
    );
    Object.values(localUnsortedSources).forEach((list) => list.forEach(pushIfNew));
    return result;
  },

  getPrimersSync(courseId?: string): Primer[] {
    if (!courseId) return [...localPrimers];
    return localPrimers.filter((p) => p.courseId === courseId);
  },

  getFormulasSync(courseId?: string): Formula[] {
    if (!courseId) return [...localFormulas];
    return localFormulas.filter((f) => f.courseId === courseId);
  },

  async addChapter(courseId: string, name: string): Promise<Chapter> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const trimmed = name.trim();
    if (!trimmed) {
      throw new Error('Chapter name cannot be empty');
    }
    if (!localChapters[courseId]) {
      localChapters[courseId] = [];
    }
    const order = localChapters[courseId].length + 1;
    const newChapter: Chapter = {
      id: `ch-${courseId}-${Date.now()}`,
      courseId,
      name: trimmed,
      order,
      sourcesCount: 0,
      mastered: false,
      sources: [],
    };
    localChapters[courseId].push(newChapter);

    const c = localCourses.find((c) => c.id === courseId);
    if (c) {
      c.chaptersCount = localChapters[courseId].length;
      notify();
    }
    return newChapter;
  },

  async renameChapter(
    courseId: string,
    chapterId: string,
    newName: string
  ): Promise<Chapter> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    const trimmed = newName.trim();
    if (!trimmed) {
      throw new Error('Chapter name cannot be empty');
    }
    const chList = localChapters[courseId] || [];
    const ch = chList.find((c) => c.id === chapterId);
    if (!ch) {
      throw new Error('Chapter not found');
    }
    ch.name = trimmed;
    notify();
    return ch;
  },

  async deleteChapter(courseId: string, chapterId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const chList = localChapters[courseId] || [];
    const chIndex = chList.findIndex((c) => c.id === chapterId);
    if (chIndex === -1) return;

    const [deleted] = chList.splice(chIndex, 1);

    // Move its sources to "Unsorted"
    if (deleted && deleted.sources && deleted.sources.length > 0) {
      if (!localUnsortedSources[courseId]) {
        localUnsortedSources[courseId] = [];
      }
      const moved = deleted.sources.map((s) => ({
        ...s,
        chapterId: undefined,
      }));
      localUnsortedSources[courseId].push(...moved);
    }

    const c = localCourses.find((c) => c.id === courseId);
    if (c) {
      c.chaptersCount = chList.length;
      notify();
    }
  },

  async reorderChapters(courseId: string, chapterIds: string[]): Promise<Chapter[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    const chList = localChapters[courseId] || [];
    const ordered: Chapter[] = [];
    chapterIds.forEach((id, index) => {
      const found = chList.find((c) => c.id === id);
      if (found) {
        found.order = index + 1;
        ordered.push(found);
      }
    });
    // Append any missing
    chList.forEach((c) => {
      if (!ordered.some((o) => o.id === c.id)) {
        ordered.push(c);
      }
    });
    localChapters[courseId] = ordered;
    notify();
    return ordered;
  },

  // Sources / Files
  async getUnsortedSources(courseId: string): Promise<Source[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    return localUnsortedSources[courseId] ? [...localUnsortedSources[courseId]] : [];
  },

  async getPinnedSources(cluster?: string): Promise<Source[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    const allPinned: Source[] = [];

    // From chapters
    Object.values(localChapters).forEach((chs) => {
      chs.forEach((ch) => {
        ch.sources.forEach((s) => {
          if (s.pinned && !allPinned.some((item) => item.id === s.id)) {
            allPinned.push(s);
          }
        });
      });
    });

    // From unsorted
    Object.values(localUnsortedSources).forEach((sources) => {
      sources.forEach((s) => {
        if (s.pinned && !allPinned.some((item) => item.id === s.id)) {
          allPinned.push(s);
        }
      });
    });

    // Also check localRecentSources
    localRecentSources.forEach((s) => {
      if (s.pinned && !allPinned.some((item) => item.id === s.id)) {
        allPinned.push(s);
      }
    });

    if (cluster && cluster !== 'All') {
      const matchingCourseIds = new Set(
        localCourses.filter((c) => c.cluster === cluster).map((c) => c.id)
      );
      return allPinned.filter((s) => matchingCourseIds.has(s.courseId));
    }

    return allPinned;
  },

  async togglePinSource(sourceId: string): Promise<Source> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    let targetPinned: boolean | null = null;
    const foundSource = mutateSourceAcrossStores(sourceId, (s) => {
      if (targetPinned === null) targetPinned = !s.pinned;
      s.pinned = targetPinned;
    });

    if (!foundSource) {
      throw new Error(`Source not found: ${sourceId}`);
    }

    notify();
    return foundSource;
  },

  async renameSource(sourceId: string, newTitle: string): Promise<Source> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    const trimmed = newTitle.trim();
    if (!trimmed) {
      throw new Error('File name cannot be empty');
    }

    const foundSource = mutateSourceAcrossStores(sourceId, (s) => {
      s.title = trimmed;
    });

    if (!foundSource) {
      throw new Error(`Source not found: ${sourceId}`);
    }

    notify();
    return foundSource;
  },

  async moveSource(
    sourceId: string,
    targetCourseId: string,
    targetChapterId?: string
  ): Promise<Source> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    let sourceToMove: Source | null = null;
    let oldCourseId = '';

    // Remove from current chapter
    for (const [cId, chs] of Object.entries(localChapters)) {
      for (const ch of chs) {
        const idx = ch.sources.findIndex((s) => s.id === sourceId);
        if (idx !== -1) {
          sourceToMove = ch.sources.splice(idx, 1)[0];
          ch.sourcesCount = ch.sources.length;
          oldCourseId = cId;
          break;
        }
      }
      if (sourceToMove) break;
    }

    // Remove from unsorted if not found in chapters
    if (!sourceToMove) {
      for (const [cId, list] of Object.entries(localUnsortedSources)) {
        const idx = list.findIndex((s) => s.id === sourceId);
        if (idx !== -1) {
          sourceToMove = list.splice(idx, 1)[0];
          oldCourseId = cId;
          break;
        }
      }
    }

    if (!sourceToMove) {
      throw new Error(`Source not found: ${sourceId}`);
    }

    // Update fields
    sourceToMove.courseId = targetCourseId;
    sourceToMove.chapterId = targetChapterId;

    // Add to target
    if (targetChapterId) {
      const chList = localChapters[targetCourseId] || [];
      const ch = chList.find((c) => c.id === targetChapterId);
      if (ch) {
        ch.sources.push(sourceToMove);
        ch.sourcesCount = ch.sources.length;
      } else {
        if (!localUnsortedSources[targetCourseId]) {
          localUnsortedSources[targetCourseId] = [];
        }
        sourceToMove.chapterId = undefined;
        localUnsortedSources[targetCourseId].push(sourceToMove);
      }
    } else {
      if (!localUnsortedSources[targetCourseId]) {
        localUnsortedSources[targetCourseId] = [];
      }
      localUnsortedSources[targetCourseId].push(sourceToMove);
    }

    // Sync any matching entry in localRecentSources so Study landing reflects the move immediately
    for (const s of localRecentSources) {
      if (s.id === sourceId) {
        s.courseId = sourceToMove.courseId;
        s.chapterId = sourceToMove.chapterId;
      }
    }

    // Recalculate sourcesCount on old and new course
    this.recalculateSourceCounts(oldCourseId);
    this.recalculateSourceCounts(targetCourseId);

    notify();
    return sourceToMove;
  },

  async deleteSource(sourceId: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    let courseId = '';

    for (const [cId, chs] of Object.entries(localChapters)) {
      for (const ch of chs) {
        const idx = ch.sources.findIndex((s) => s.id === sourceId);
        if (idx !== -1) {
          ch.sources.splice(idx, 1);
          ch.sourcesCount = ch.sources.length;
          courseId = cId;
          break;
        }
      }
      if (courseId) break;
    }

    if (!courseId) {
      for (const [cId, list] of Object.entries(localUnsortedSources)) {
        const idx = list.findIndex((s) => s.id === sourceId);
        if (idx !== -1) {
          list.splice(idx, 1);
          courseId = cId;
          break;
        }
      }
    }

    localRecentSources = localRecentSources.filter((s) => s.id !== sourceId);

    if (courseId) {
      this.recalculateSourceCounts(courseId);
    }

    notify();
  },

  async reorderChapterSources(
    courseId: string,
    chapterId: string | undefined,
    sourceIds: string[]
  ): Promise<Source[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (chapterId) {
      const chList = localChapters[courseId] || [];
      const ch = chList.find((c) => c.id === chapterId);
      if (ch) {
        const ordered: Source[] = [];
        sourceIds.forEach((id, idx) => {
          const found = ch.sources.find((s) => s.id === id);
          if (found) {
            found.order = idx + 1;
            ordered.push(found);
          }
        });
        ch.sources.forEach((s) => {
          if (!ordered.some((o) => o.id === s.id)) {
            ordered.push(s);
          }
        });
        ch.sources = ordered;
        notify();
        return ordered;
      }
    } else {
      const list = localUnsortedSources[courseId] || [];
      const ordered: Source[] = [];
      sourceIds.forEach((id, idx) => {
        const found = list.find((s) => s.id === id);
        if (found) {
          found.order = idx + 1;
          ordered.push(found);
        }
      });
      list.forEach((s) => {
        if (!ordered.some((o) => o.id === s.id)) {
          ordered.push(s);
        }
      });
      localUnsortedSources[courseId] = ordered;
      notify();
      return ordered;
    }
    return [];
  },

  getLastPersistError(): string | null {
    return lastPersistError;
  },

  async attachFileToSource(
    sourceId: string,
    payload: {
      title?: string;
      kind?: SourceKind;
      fileExt?: string;
      mimeType?: string;
      fileDataUrl?: string;
      rawHtml?: string;
      noteBody?: string;
    }
  ): Promise<Source> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    const foundSource = mutateSourceAcrossStores(sourceId, (s) => {
      if (payload.title && payload.title.trim()) s.title = payload.title.trim();
      if (payload.kind) s.kind = payload.kind;
      if (payload.fileExt) s.fileExt = payload.fileExt.toUpperCase();
      if (payload.mimeType !== undefined) s.mimeType = payload.mimeType;
      if (payload.fileDataUrl !== undefined) s.fileDataUrl = payload.fileDataUrl;
      if (payload.rawHtml !== undefined) s.rawHtml = payload.rawHtml;
      if (payload.noteBody !== undefined) s.noteBody = payload.noteBody;
      s.createdAt = 'Attached';
    });

    if (!foundSource) {
      throw new Error(`Source not found: ${sourceId}`);
    }
    notify();
    if (lastPersistError) {
      throw new Error(
        `Attached temporarily, but local storage quota was exceeded (${lastPersistError}). Try a smaller file under ~2 MB on web.`
      );
    }
    return foundSource;
  },

  async updateSource(
    sourceId: string,
    patch: { title?: string; tags?: string[]; noteBody?: string; url?: string }
  ): Promise<Source> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    const foundSource = mutateSourceAcrossStores(sourceId, (s) => {
      if (patch.title !== undefined && patch.title.trim()) s.title = patch.title.trim();
      if (patch.tags !== undefined) s.tags = patch.tags;
      if (patch.noteBody !== undefined) s.noteBody = patch.noteBody;
      if (patch.url !== undefined) s.url = patch.url;
    });

    if (!foundSource) {
      throw new Error(`Source not found: ${sourceId}`);
    }
    notify();
    return foundSource;
  },

  async addSourceToCourse(
    courseId: string,
    chapterId: string | undefined,
    sourceData: {
      title: string;
      kind: SourceKind;
      fileExt?: string;
      url?: string;
      noteBody?: string;
      tags?: string[];
      fileDataUrl?: string;
      mimeType?: string;
      rawHtml?: string;
      companions?: {
        flashcardCount?: number;
        hasSummary?: boolean;
        formulaId?: string;
        primerId?: string;
        lessonId?: string;
      };
    }
  ): Promise<Source> {
    await new Promise((resolve) => setTimeout(resolve, 40));
    const ext =
      sourceData.fileExt ||
      (sourceData.kind === 'photo'
        ? 'JPG'
        : sourceData.kind === 'pdf'
        ? 'PDF'
        : sourceData.kind === 'note'
        ? 'NOTE'
        : sourceData.kind === 'link'
        ? 'LINK'
        : 'FILE');

    const newSource: Source = {
      id: `src-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      courseId,
      chapterId,
      kind: sourceData.kind,
      fileExt: ext,
      title: sourceData.title,
      url: sourceData.url,
      noteBody: sourceData.noteBody,
      tags: sourceData.tags?.filter(Boolean) || [],
      fileDataUrl: sourceData.fileDataUrl,
      mimeType: sourceData.mimeType,
      rawHtml: sourceData.rawHtml,
      createdAt: 'Just now',
      pinned: false,
      companions: sourceData.companions || {
        flashcardCount: 0,
        hasSummary: Boolean(sourceData.noteBody),
      },
    };

    if (chapterId && localChapters[courseId]) {
      const chIndex = localChapters[courseId].findIndex((ch) => ch.id === chapterId);
      if (chIndex !== -1) {
        localChapters[courseId][chIndex].sources.push(newSource);
        localChapters[courseId][chIndex].sourcesCount += 1;
      } else {
        if (!localUnsortedSources[courseId]) localUnsortedSources[courseId] = [];
        localUnsortedSources[courseId].push(newSource);
      }
    } else {
      if (!localUnsortedSources[courseId]) localUnsortedSources[courseId] = [];
      localUnsortedSources[courseId].push(newSource);
    }

    localRecentSources.unshift(newSource);
    this.recalculateSourceCounts(courseId);
    notify();

    return newSource;
  },

  recalculateSourceCounts(courseId: string) {
    let total = 0;
    if (localChapters[courseId]) {
      localChapters[courseId].forEach((ch) => {
        total += ch.sources.length;
      });
    }
    if (localUnsortedSources[courseId]) {
      total += localUnsortedSources[courseId].length;
    }
    const c = localCourses.find((c) => c.id === courseId);
    if (c) {
      c.sourcesCount = total;
    }
  },

  // Primers
  async getPrimers(cluster?: string): Promise<Primer[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (!cluster || cluster === 'All') {
      return [...localPrimers];
    }
    const matchingCourseIds = new Set(
      localCourses.filter((c) => c.cluster === cluster).map((c) => c.id)
    );
    return localPrimers.filter((p) => matchingCourseIds.has(p.courseId));
  },

  async getPrimerById(id: string): Promise<Primer | null> {
    return localPrimers.find((p) => p.id === id) || null;
  },

  // Formulas (backward-compat)
  async getFormulas(cluster?: string): Promise<Formula[]> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (!cluster || cluster === 'All') {
      return [...localFormulas];
    }
    const matchingCourseIds = new Set(
      localCourses.filter((c) => c.cluster === cluster).map((c) => c.id)
    );
    return localFormulas.filter((f) => matchingCourseIds.has(f.courseId));
  },

  async getPinnedFormulas(cluster?: string): Promise<Formula[]> {
    const list = await this.getFormulas(cluster);
    return list.filter((f) => f.pinned);
  },

  async togglePinFormula(formulaId: string): Promise<Formula> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    const index = localFormulas.findIndex((f) => f.id === formulaId);
    if (index === -1) {
      throw new Error(`Formula not found: ${formulaId}`);
    }
    const updated = {
      ...localFormulas[index],
      pinned: !localFormulas[index].pinned,
    };
    localFormulas[index] = updated;
    return updated;
  },

  async addFormula(formulaData: Omit<Formula, 'id'>): Promise<Formula> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    const newFormula: Formula = {
      ...formulaData,
      id: `formula-${Date.now()}`,
    };
    localFormulas.unshift(newFormula);
    return newFormula;
  },

  // Recent Sources
  async getRecentSources(cluster?: string): Promise<Source[]> {
    await new Promise((resolve) => setTimeout(resolve, 30));
    if (!cluster || cluster === 'All') {
      return [...localRecentSources];
    }
    const matchingCourseIds = new Set(
      localCourses.filter((c) => c.cluster === cluster).map((c) => c.id)
    );
    return localRecentSources.filter((s) => matchingCourseIds.has(s.courseId));
  },

  // Retention banner card count & cluster breakdown
  getRetentionStats(cluster?: string): {
    totalDue: number;
    clusterCounts: Record<string, number>;
  } {
    const dueCards = mockFlashcards.filter((fc) => fc.dueToday);
    const clusterCounts: Record<string, number> = {};

    dueCards.forEach((c) => {
      clusterCounts[c.cluster] = (clusterCounts[c.cluster] || 0) + 1;
    });

    if (cluster && cluster !== 'All') {
      const filteredDue = dueCards.filter((fc) => fc.cluster === cluster).length;
      return {
        totalDue: filteredDue,
        clusterCounts,
      };
    }

    return {
      totalDue: dueCards.length,
      clusterCounts,
    };
  },

  subscribe(listener: CourseListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  getSourceById(sourceId: string): Source | null {
    for (const chList of Object.values(localChapters)) {
      for (const ch of chList) {
        const hit = ch.sources.find((s) => s.id === sourceId);
        if (hit) return hit;
      }
    }
    for (const uList of Object.values(localUnsortedSources)) {
      const hit = uList.find((s) => s.id === sourceId);
      if (hit) return hit;
    }
    return localRecentSources.find((s) => s.id === sourceId) || null;
  },
};
