export type BoardSubject = 'PSAD' | 'GEOTECH' | 'HGE' | 'MATH';
export type Cluster = 'MSTE' | 'HGE' | 'PSAD' | 'Other';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
}

export interface Program {
  id: string;
  name: string;
}

export interface Subject {
  id: string;
  userId: string;
  programId: string;
  name: string;
  semester?: string;
  boardSubject?: BoardSubject;
  cluster?: Cluster;
  chaptersCount?: number;
  sourcesCount?: number;
  cardsCount?: number;
}

export type Course = Subject;

export type SourceKind = 'pdf' | 'file' | 'note' | 'link' | 'photo';

export interface SourceCompanions {
  flashcardCount?: number;
  hasSummary?: boolean;
  formulaId?: string;
  primerId?: string;
  lessonId?: string;
}

export interface Source {
  id: string;
  chapterId?: string;
  courseId: string;
  kind: SourceKind;
  url?: string;
  title: string;
  fileExt?: string;
  noteBody?: string;
  tags?: string[];
  fileDataUrl?: string;
  mimeType?: string;
  rawHtml?: string;
  createdAt: string;
  pinned?: boolean;
  order?: number;
  companions?: SourceCompanions;
}

export interface Primer {
  id: string;
  courseId: string;
  title: string;
  readMinutes: number;
  summary: string;
  body: string;
}

export interface FormulaVariable {
  symbol: string;
  meaning: string;
  unit: string;
}

export interface Formula {
  id: string;
  courseId: string;
  label: string;
  plainText: string;
  latex: string;
  variables: FormulaVariable[];
  derivationSteps: string[];
  pinned: boolean;
}

export interface Chapter {
  id: string;
  courseId: string;
  name: string;
  order: number;
  sourcesCount: number;
  mastered: boolean;
  statusText?: string;
  sources: Source[];
  keyFormulas?: string[];
  workedExamplesCount?: number;
  conceptQuestionsCount?: number;
}

export type PlanType = 'exam' | 'study' | 'deadline' | 'other';

export interface Plan {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD, e.g. '2026-10-19'
  time: string; // e.g. '10:30 AM' or '35 min'
  startTime: string; // 'HH:mm' (24h), e.g. '14:30'
  durationMinutes: number; // e.g. 60
  title: string;
  type: PlanType;
  courseId?: string;
  courseName?: string;
  completed: boolean;
  linkRoute?: 'Practice' | 'Solve';
  templateId?: string;
  subtitle?: string;
}

export interface Mistake {
  label: string;
  formula: string;
  explanation?: string;
}

export type LearningStage = 'worked_example' | 'completion' | 'guided' | 'independent';

export interface PreStepPrompt {
  id: string;
  question: string;
  placeholder: string;
  expectedPoint: string;
}

export interface TemplateStep {
  order: number;
  prompt: string;
  formulaId: string;
  formula: string;
  answerUnit: string;
  acceptableUnits?: string[];
  tolerancePct: number;
  displayScale?: string;
  skill: string;
  responseType?: 'numeric' | 'self-check';
  whyStep?: string;
  reasoning?: string;
  substitution?: string;
  calculation?: string;
  checkText?: string;
  expectedExplanation?: string;
  prePrompts?: PreStepPrompt[];
  linkedVideoId?: string;
  linkedVideoTimestamp?: number;
  uses?: Record<string, number>;
  mistakes: Mistake[];
  hints: string[];
  calculatedValue: number; // calculated server-side or mock engine
}

export type TemplateDifficulty = 'easy' | 'moderate' | 'board';

export interface Template {
  id: string;
  title: string;
  boardSubject: BoardSubject;
  cluster: Cluster;
  topic: string;
  difficulty: TemplateDifficulty;
  learningStage?: LearningStage;
  chapterId: string;
  chapterName: string;
  scenario: string;
  givenText?: string;
  findText?: string;
  sourceRef?: string;
  equilibriumCheck?: string;
  imageKey?: string;
  parameters: Record<string, { value?: number; min?: number; max?: number; step?: number; unit: string }>;
  constraints?: string[];
  steps: TemplateStep[];
  diagramType?: 'hollow_shaft' | 'beam_cantilever' | 'pressure_vessel' | 'beam_simply_supported' | 'image_asset';
  workedSolution?: string;
}

export interface StepAttempt {
  id: string;
  attemptId: string;
  stepOrder: number;
  answer: number;
  unit: string;
  isCorrect: boolean;
  mistakeLabel?: string;
  hintsUsed: number;
  tries: number;
  timeMs: number;
}

export interface Attempt {
  id: string;
  userId: string;
  templateId: string;
  seed: number;
  mode: 'solve' | 'recall' | 'drill';
  stage: number;
  confidence?: number;
  startedAt: string;
  finishedAt?: string;
  assisted?: boolean;
  stepAttempts: StepAttempt[];
}

export type FlashcardType =
  | 'concept'
  | 'formula'
  | 'missing_variable'
  | 'definition'
  | 'unit'
  | 'fill_blank'
  | 'solution_step';
export type FlashcardRating = 'Again' | 'Hard' | 'Good' | 'Easy';

export interface Flashcard {
  id: string;
  courseId: string;
  cluster: Cluster;
  cardType: FlashcardType;
  prompt: string;
  answer: string;
  explanation?: string;
  tags?: string[];
  latexFormula?: string;
  sourceId?: string;
  sourceTitle?: string;
  chapterId?: string;
  sourceType?: 'note' | 'primer' | 'formula' | 'lesson' | 'pasted' | 'import' | 'manual';
  ease: number;
  interval: number;
  dueDate: string;
  dueToday: boolean;
}

export interface SituationMCQ {
  id: string;
  order: number;
  prompt: string;
  options: { label: string; text: string }[];
  correctLabel: string;
  solutionSteps: string[];
  equationUsed?: string;
  substitution?: string;
  finalAnswer?: string;
  relatedSourceId?: string;
}

export interface Situation {
  id: string;
  cluster: Cluster;
  topic: string;
  given: string;
  diagram?: 'hollow_shaft' | 'beam_cantilever' | 'pressure_vessel' | string;
  questions: SituationMCQ[];
  relatedSourceId?: string;
}

export type ReworkActivityType =
  | 'guided_problem'
  | 'formula_recall'
  | 'problem_set'
  | 'flashcard';

export type ReworkAssessmentMode = 'checked' | 'self_assessed' | 'flashcard';

export type ReworkReasonCategory =
  | 'Concept misunderstanding'
  | 'Wrong equation or assumption'
  | 'Diagram interpretation'
  | 'Signs or directions'
  | 'Units'
  | 'Algebra or arithmetic'
  | 'Other or unsure';

export interface ErrorLogEntry {
  id: string;
  itemId: string;
  itemType: 'flashcard' | 'situation' | 'template';
  activityType?: ReworkActivityType;
  assessmentMode?: ReworkAssessmentMode;
  linkedTargetId?: string;
  cluster: Cluster;
  title: string;
  mistakeType?: string;
  selfReportedReason?: ReworkReasonCategory;
  autoDetectedPattern?: string;
  relatedFreshId?: string;
  relatedGuidedId?: string;
  correctUnassistedDates: string[];
  completedAt?: string;
}

export interface VideoTimestamp {
  id: string;
  seconds: number;
  label: string;
  stepOrder?: number;
}

export interface VideoExplanation {
  id: string;
  videoId: string;
  url: string;
  title: string;
  creator: string;
  courseId: string;
  chapterId?: string;
  topic: string;
  watchToUnderstand: string;
  timestamps: VideoTimestamp[];
  linkedProblemIds: string[];
  linkedStepOrders?: number[];
  sourceRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VideoActivityLog {
  id: string;
  explanationId: string;
  videoId: string;
  linkedProblemId?: string;
  linkedStepOrder?: number;
  eventType: 'opened' | 'playback_progressed' | 'completed_playback';
  watchedSeconds?: number;
  timestamp: string;
  date: string;
}

export interface ClusterTopic {
  id: string;
  name: string;
  cluster: Cluster;
  templateId?: string;
  unassistedAccuracyPct?: number;
  attemptsCount: number;
}

export type RecallKind = 'problem' | 'build' | 'pick' | 'rearrange';

export interface RecallItem {
  id: string;
  formulaId: string;
  formulaName: string;
  boardSubject: BoardSubject;
  cluster?: Cluster;
  courseId?: string;
  chapterName?: string;
  kind: RecallKind;
  situation: string;
  givens: string[];
  findTarget: string;
  diagramKey?: string;
  diagramType?: 'beam_simply_supported' | 'hollow_shaft';
  diagramAlt?: string;
  prompt: string;
  principleHint: string;
  applicableEquation: string;
  whyEquationFits: string;
  symbolsAndAssumptions: string[];
  substitution: string;
  calculationAndCheck: string;
  answer: string;
  tiles?: string[];
  options?: string[];
  linkedTemplateId?: string;
  linkedLessonId?: string;
  sourceRef?: string;
  estMinutes: number;
}

export interface MCQQuestion {
  id: string;
  order: number;
  prompt: string;
  options: { label: string; text: string }[];
  correctLabel: string;
  explanation: string;
}

export interface BoardDrill {
  id: string;
  title: string;
  boardSubject: BoardSubject;
  durationSeconds: number;
  situation: string;
  questions: MCQQuestion[];
}

export interface CourseReadiness {
  courseId: string;
  courseName: string;
  boardSubject?: BoardSubject;
  pct: number;
}

export interface FormulaMastery {
  recall: number;
  choose: number;
  apply: number;
}

export interface ProgressMetrics {
  unassistedAccuracyPct: number;
  learningInsight: string;
  courseReadiness: CourseReadiness[];
  formulaMastery: FormulaMastery;
  topMistake: {
    label: string;
    details: string;
    count: number;
  };
  numericAccuracyPct?: number;
  numericTotal?: number;
  selfCheckRight?: number;
  selfCheckTotal?: number;
  totalHintsUsed?: number;
  // Descriptive evidence metrics
  firstAttemptIndependentPct?: number;
  firstAttemptCorrect?: number;
  firstAttemptTotal?: number;
  assistedAttemptsCount?: number;
  independentAttemptsCount?: number;
  unseenAccuracyPct?: number;
  unseenCorrect?: number;
  unseenTotal?: number;
  delayedReviewActiveCount?: number;
  delayedReviewCompletedCount?: number;
  delayedReviewSelfAssessedCount?: number;
  stepRevealsCount?: number;
  videoOpenedCount?: number;
  videoProgressedCount?: number;
  avgCorrectIndependentSeconds?: number;
  correctIndependentTimedCount?: number;
  recurringReasons?: Array<{ reason: string; count: number; source: 'self-reported' | 'detected' }>;
  revisitTopics?: Array<{ id: string; title: string; cluster: Cluster; mistakeType?: string }>;
}

export interface StudySession {
  id: string;
  courseId?: string;
  courseName: string;
  mode: 'focus' | 'practice';
  startedAt: string; // ISO string
  finishedAt: string; // ISO string
  date: string; // YYYY-MM-DD local calendar
  durationMinutes: number;
  note?: string;
}

export interface FlashcardReviewLog {
  id: string;
  cardId: string;
  courseId: string;
  rating: FlashcardRating;
  reviewedAt: string; // ISO string
  date: string; // YYYY-MM-DD local calendar
}

export interface PracticeActivityLog {
  id: string;
  source: 'solve' | 'situation' | 'content' | 'recall';
  itemId: string;
  title: string;
  cluster: Cluster;
  courseId?: string;
  responseType: 'numeric' | 'self-check' | 'mcq' | 'recall';
  isCorrect: boolean;
  isAssisted: boolean;
  hintsUsed: number;
  usedStepReveal?: boolean;
  usedVideoHelp?: boolean;
  isFirstAttempt?: boolean;
  wasPreviouslyUnseen?: boolean;
  durationSeconds?: number;
  selectedDurationSeconds?: number;
  activeTimeSpentSeconds?: number;
  extraTimeAddedSeconds?: number;
  selfReportedReason?: ReworkReasonCategory;
  mistakeLabel?: string;
  timestamp: string;
  date: string;
}

export interface CurriculumPicture {
  path: string;
  alt: string;
  caption?: string;
}

export interface CurriculumStage {
  title: string;
  explanation: string;
}

export interface CurriculumField {
  id: string;
  value: number;
  unit: string;
  absoluteTolerance: number;
}

export interface CurriculumCheckpoint {
  prompt: string;
  answer: string;
}

export interface CurriculumDiagram {
  type: string;
  spanM: number;
  supports: Array<{ id: string; type: string; xM: number }>;
  loads: Array<{ type: string; direction: string; xM: number; magnitudeKN: number }>;
  alt: string;
}

export interface CurriculumQuestion {
  id: string;
  prompt: string;
  mode: string;
  answer: string;
  hint?: string;
  image?: CurriculumPicture;
  diagram?: CurriculumDiagram;
  responseType: string;
  checkpoints?: CurriculumCheckpoint[];
  solutionSteps: string[];
  solutionStages?: CurriculumStage[];
  fields?: CurriculumField[];
}

export interface CurriculumWorksheet {
  columns: string[];
  rows: Record<string, string>[];
}

export interface CurriculumLesson {
  id: string;
  courseId: string;
  title: string;
  whatItIs: string;
  whatItSolves: string;
  formulas: { expression: string }[];
  workedExample: {
    prompt: string;
    answer: string;
    image?: CurriculumPicture;
    solutionStages: CurriculumStage[];
  };
  recallCards: { id: string; front: string; back: string }[];
  practiceSet: {
    id: string;
    questions: CurriculumQuestion[];
  };
  worksheet?: CurriculumWorksheet;
}

export interface CurriculumCourse {
  id: string;
  mappedCourseId: string;
  title: string;
  kind: 'lecture' | 'laboratory';
  cluster: Cluster;
  boardSubject?: BoardSubject;
  lessons: CurriculumLesson[];
}

export type ProblemSetAnswerType = 'numeric' | 'multiple_choice' | 'self_check';

export interface ProblemSetSolutionStep {
  id: string;
  title: string;
  equation?: string;
  explanation: string;
}

export interface WorksheetProposedEntry {
  questionNumber: string;
  answerType?: ProblemSetAnswerType;
  numericValue?: number;
  unit?: string;
  choiceLabel?: string;
  expectedText?: string;
  hints?: string[];
  solutionSteps?: ProblemSetSolutionStep[];
  sourceLabel?: string;
  confirmed?: boolean;
}

export interface ProblemSetQuestion {
  id: string;
  questionNumberLabel?: string;
  situationGroupId?: string;
  situationTitle?: string;
  situationPrompt?: string;
  statement: string;
  givenValues?: string;
  diagramDataUrl?: string;
  diagramAssetKey?: string;
  diagramSpec?: CurriculumDiagram;
  diagramDescription?: string;
  answerType: ProblemSetAnswerType;
  correctNumeric?: number;
  unit?: string;
  tolerance?: number;
  choices?: Array<{ label: string; text: string }>;
  correctChoiceLabel?: string;
  expectedSelfCheckAnswer?: string;
  hints: string[];
  solutionSteps: ProblemSetSolutionStep[];
  proposedMatch?: WorksheetProposedEntry;
  importNeedsReview?: boolean;
  importReviewNote?: string;
}

export type ProblemSetOrigin = 'manual' | 'json' | 'zip' | 'pdf' | 'html' | 'kasilag_content';

export interface CustomProblemSet {
  id: string;
  schemaVersion: number;
  format?: string;
  title: string;
  courseId: string;
  chapterId?: string;
  topic: string;
  cluster: Cluster;
  sourceMaterialTitle?: string;
  linkedSourceId?: string;
  answerKeyMaterialTitle?: string;
  linkedAnswerKeySourceId?: string;
  origin: ProblemSetOrigin;
  status: 'draft' | 'published';
  questions: ProblemSetQuestion[];
  createdAt: string;
  updatedAt: string;
}

export interface WorksheetFileAttachment {
  fileName: string;
  fileExt: string;
  mimeType?: string;
  fileDataUrl?: string;
  rawHtml?: string;
  noteBody?: string;
}

export interface WorksheetImportDraft {
  id: string;
  step: 1 | 2 | 3 | 4 | 5;
  origin: 'pdf' | 'html';
  title: string;
  courseId: string;
  chapterId?: string;
  topic: string;
  worksheetFile?: WorksheetFileAttachment | null;
  answerKeyFile?: WorksheetFileAttachment | null;
  rawTextInput?: string;
  answerKeyRawText?: string;
  questions: ProblemSetQuestion[];
  proposedAnswerBank?: WorksheetProposedEntry[];
  warnings: string[];
  errors: string[];
  isScannedPdf?: boolean;
  isUnsupportedHtml?: boolean;
  updatedAt: string;
}

export interface UnfinishedSetAttempt {
  setId: string;
  questionOrderIds: string[];
  qIndex: number;
  numericInputs: Record<string, string>;
  choiceInputs: Record<string, string>;
  selfInputs: Record<string, string>;
  scratchNotesByQ: Record<string, string>;
  flaggedIds: string[];
  hintsShownByQ: Record<string, number>;
  stepsShownByQ: Record<string, number>;
  checkedStatusByQ: Record<
    string,
    { checked: boolean; correct: boolean; message: string; reason?: ReworkReasonCategory }
  >;
  shuffled?: boolean;
  updatedAt: string;
}
