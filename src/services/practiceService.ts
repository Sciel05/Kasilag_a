import {
  Flashcard,
  FlashcardRating,
  FlashcardReviewLog,
  PracticeActivityLog,
  Situation,
  ErrorLogEntry,
  ClusterTopic,
  Cluster,
  RecallItem,
  ReworkActivityType,
  ReworkAssessmentMode,
  ReworkReasonCategory,
} from '../types';
import {
  mockClusterTopics,
  mockFlashcardsData,
  mockSituationsData,
  mockErrorLogData,
  mockRecallItems,
} from '../data/mock/practice';
import { curriculumService } from './curriculumService';
import { localStore } from './localStore';
import { toISODate } from '../utils/date';

const PRACTICE_STATE_KEY = 'practice_state_v2';
const LEGACY_PRACTICE_STATE_KEY = 'practice_state_v1';

export interface SavedUnfinishedDrill {
  activeSituationIds: string[];
  selectedAnswers: Record<string, string>;
  timeRemaining: number;
  timerEnabled: boolean;
  wasAssisted: boolean;
  hideMethodDisclosure: boolean;
  mixedModeLabel?: string;
  updatedAt: string;
}

interface StoredPracticeState {
  flashcards: Flashcard[];
  errorLog: ErrorLogEntry[];
  completedReworkHistory: ErrorLogEntry[];
  reviewLogs: FlashcardReviewLog[];
  activityLogs: PracticeActivityLog[];
  attemptedProblemIds?: string[];
  unfinishedDrill?: SavedUnfinishedDrill | null;
  dailyGoal: number;
  todayUnassistedSolved: number;
  lastSolvedDate: string;
  streakDays: number;
}

function buildInitialFlashcards(): Flashcard[] {
  const existingIds = new Set(mockFlashcardsData.map((c) => c.id));
  const curriculumCards = curriculumService
    .getAllRecallFlashcards()
    .filter((c) => !existingIds.has(c.id));
  return [...mockFlashcardsData, ...curriculumCards];
}

function buildInitialState(): StoredPracticeState {
  const legacy = localStore.getJson<Partial<StoredPracticeState> | null>(
    LEGACY_PRACTICE_STATE_KEY,
    null
  );
  const baseCards = buildInitialFlashcards();
  if (legacy) {
    const baseIds = new Set(baseCards.map((c) => c.id));
    const migratedCards = [
      ...(legacy.flashcards || []),
      ...baseCards.filter((b) => !(legacy.flashcards || []).some((lf) => lf.id === b.id)),
    ];
    return {
      flashcards: migratedCards.length > 0 ? migratedCards : baseCards,
      errorLog: [], // Start clean from real activity; discard legacy hardcoded demo errors
      completedReworkHistory: [],
      reviewLogs: legacy.reviewLogs || [],
      activityLogs: legacy.activityLogs || [],
      dailyGoal: legacy.dailyGoal || 5,
      todayUnassistedSolved: legacy.todayUnassistedSolved ?? 0,
      lastSolvedDate: legacy.lastSolvedDate || toISODate(),
      streakDays: legacy.streakDays || 0,
    };
  }
  return {
    flashcards: baseCards,
    errorLog: [...mockErrorLogData],
    completedReworkHistory: [],
    reviewLogs: [],
    activityLogs: [],
    dailyGoal: 5,
    todayUnassistedSolved: 0,
    lastSolvedDate: toISODate(),
    streakDays: 0,
  };
}

const initialState = localStore.getJson<StoredPracticeState>(
  PRACTICE_STATE_KEY,
  buildInitialState()
);

// Ensure new curriculum flashcards are present even if older state existed
const initialFlashcardIds = new Set(initialState.flashcards.map((f) => f.id));
const mergedFlashcards = [
  ...initialState.flashcards,
  ...buildInitialFlashcards().filter((f) => !initialFlashcardIds.has(f.id)),
];

let localTopics: ClusterTopic[] = [...mockClusterTopics];
let localFlashcards: Flashcard[] = mergedFlashcards;
let localSituations: Situation[] = [...mockSituationsData];
let localErrorLog: ErrorLogEntry[] = initialState.errorLog || [];
let localCompletedRework: ErrorLogEntry[] = initialState.completedReworkHistory || [];
let localReviewLogs: FlashcardReviewLog[] = initialState.reviewLogs || [];
let localActivityLogs: PracticeActivityLog[] = initialState.activityLogs || [];
let localAttemptedProblemIds: string[] = initialState.attemptedProblemIds || [];
let localUnfinishedDrill: SavedUnfinishedDrill | null = initialState.unfinishedDrill || null;

const todayStr = toISODate();
let localDailyGoal = initialState.dailyGoal || 5;
let localTodayUnassistedSolved =
  initialState.lastSolvedDate === todayStr ? initialState.todayUnassistedSolved : 0;
let localLastSolvedDate = todayStr;
let localStreakDays = initialState.streakDays || 0;

type PracticeListener = () => void;
const listeners = new Set<PracticeListener>();

function persistPractice() {
  localStore.setJson<StoredPracticeState>(PRACTICE_STATE_KEY, {
    flashcards: localFlashcards,
    errorLog: localErrorLog,
    completedReworkHistory: localCompletedRework,
    reviewLogs: localReviewLogs,
    activityLogs: localActivityLogs,
    attemptedProblemIds: localAttemptedProblemIds,
    unfinishedDrill: localUnfinishedDrill,
    dailyGoal: localDailyGoal,
    todayUnassistedSolved: localTodayUnassistedSolved,
    lastSolvedDate: localLastSolvedDate,
    streakDays: localStreakDays,
  });
}

function notify() {
  persistPractice();
  listeners.forEach((fn) => fn());
}

export const practiceService = {
  // Daily Goal & Streak
  getDailyGoalData(): { goal: number; solvedToday: number; streakDays: number } {
    return {
      goal: localDailyGoal,
      solvedToday: localTodayUnassistedSolved,
      streakDays: localStreakDays,
    };
  },

  async setDailyGoal(goal: number): Promise<number> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    localDailyGoal = Math.max(1, goal);
    notify();
    return localDailyGoal;
  },

  recordUnassistedSolve(): void {
    const today = toISODate();
    if (localLastSolvedDate !== today) {
      localTodayUnassistedSolved = 0;
      localLastSolvedDate = today;
    }
    localTodayUnassistedSolved += 1;
    if (localTodayUnassistedSolved === 1) {
      localStreakDays += 1;
    }
    notify();
  },

  // Topics per cluster
  async getClusterTopics(cluster?: string): Promise<ClusterTopic[]> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (!cluster || cluster === 'All') {
      return [...localTopics];
    }
    return localTopics.filter((t) => t.cluster === cluster);
  },

  getRecallItems(): RecallItem[] {
    return [...mockRecallItems];
  },

  // Flashcards with SM-2 Spaced Repetition Scheduling
  getFlashcardsSync(cluster?: string, courseId?: string): Flashcard[] {
    let list = [...localFlashcards];
    if (cluster && cluster !== 'All') {
      list = list.filter((fc) => fc.cluster === cluster);
    }
    if (courseId) {
      list = list.filter((fc) => fc.courseId === courseId);
    }
    return list;
  },

  async getFlashcards(cluster?: string, courseId?: string): Promise<Flashcard[]> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return this.getFlashcardsSync(cluster, courseId);
  },

  async getDueFlashcards(cluster?: string, courseId?: string): Promise<Flashcard[]> {
    const list = await this.getFlashcards(cluster, courseId);
    return list.filter((fc) => fc.dueToday);
  },

  getDueFlashcardsCount(cluster?: string, courseId?: string): number {
    return this.getFlashcardsSync(cluster, courseId).filter((fc) => fc.dueToday).length;
  },

  getFlashcardRetentionSummary(cluster?: string): {
    totalDue: number;
    clusterCounts: Record<string, number>;
  } {
    const dueCards = localFlashcards.filter((fc) => fc.dueToday);
    const clusterCounts: Record<string, number> = {};
    dueCards.forEach((c) => {
      clusterCounts[c.cluster] = (clusterCounts[c.cluster] || 0) + 1;
    });
    if (cluster && cluster !== 'All') {
      return {
        totalDue: dueCards.filter((fc) => fc.cluster === cluster).length,
        clusterCounts,
      };
    }
    return {
      totalDue: dueCards.length,
      clusterCounts,
    };
  },

  async addFlashcard(data: {
    courseId: string;
    cluster: Cluster;
    cardType?: Flashcard['cardType'];
    prompt: string;
    answer: string;
    explanation?: string;
    tags?: string[];
    latexFormula?: string;
    sourceId?: string;
    sourceTitle?: string;
    chapterId?: string;
    sourceType?: Flashcard['sourceType'];
  }): Promise<Flashcard> {
    const created: Flashcard = {
      id: `fc-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      courseId: data.courseId,
      cluster: data.cluster,
      cardType: data.cardType || 'concept',
      prompt: data.prompt.trim(),
      answer: data.answer.trim(),
      explanation: data.explanation?.trim() || undefined,
      tags: data.tags?.map((t) => t.trim()).filter(Boolean) || undefined,
      latexFormula: data.latexFormula?.trim() || undefined,
      sourceId: data.sourceId,
      sourceTitle: data.sourceTitle,
      chapterId: data.chapterId,
      sourceType: data.sourceType || 'manual',
      ease: 2.5,
      interval: 1,
      dueDate: toISODate(),
      dueToday: true,
    };
    localFlashcards = [created, ...localFlashcards];
    notify();
    return created;
  },

  async addFlashcardsBatch(
    items: Array<{
      courseId: string;
      cluster: Cluster;
      cardType?: Flashcard['cardType'];
      prompt: string;
      answer: string;
      explanation?: string;
      tags?: string[];
      latexFormula?: string;
      sourceId?: string;
      sourceTitle?: string;
      chapterId?: string;
      sourceType?: Flashcard['sourceType'];
    }>
  ): Promise<Flashcard[]> {
    const today = toISODate();
    const created: Flashcard[] = items
      .filter((item) => item.prompt.trim() && item.answer.trim())
      .map((item, idx) => ({
        id: `fc-user-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        courseId: item.courseId,
        cluster: item.cluster,
        cardType: item.cardType || 'concept',
        prompt: item.prompt.trim(),
        answer: item.answer.trim(),
        explanation: item.explanation?.trim() || undefined,
        tags: item.tags?.map((t) => t.trim()).filter(Boolean) || undefined,
        latexFormula: item.latexFormula?.trim() || undefined,
        sourceId: item.sourceId,
        sourceTitle: item.sourceTitle,
        chapterId: item.chapterId,
        sourceType: item.sourceType || 'pasted',
        ease: 2.5,
        interval: 1,
        dueDate: today,
        dueToday: true,
      }));
    if (created.length > 0) {
      localFlashcards = [...created, ...localFlashcards];
      notify();
    }
    return created;
  },

  async updateFlashcard(
    cardId: string,
    patch: Partial<
      Pick<
        Flashcard,
        | 'prompt'
        | 'answer'
        | 'explanation'
        | 'tags'
        | 'cardType'
        | 'latexFormula'
        | 'courseId'
        | 'cluster'
        | 'chapterId'
      >
    >
  ): Promise<Flashcard> {
    const idx = localFlashcards.findIndex((fc) => fc.id === cardId);
    if (idx === -1) {
      throw new Error(`Flashcard not found: ${cardId}`);
    }
    const updated: Flashcard = {
      ...localFlashcards[idx],
      ...patch,
      prompt: patch.prompt !== undefined ? patch.prompt.trim() : localFlashcards[idx].prompt,
      answer: patch.answer !== undefined ? patch.answer.trim() : localFlashcards[idx].answer,
      explanation:
        patch.explanation !== undefined
          ? patch.explanation.trim() || undefined
          : localFlashcards[idx].explanation,
    };
    localFlashcards[idx] = updated;
    notify();
    return updated;
  },

  async deleteFlashcard(cardId: string): Promise<void> {
    localFlashcards = localFlashcards.filter((fc) => fc.id !== cardId);
    notify();
  },

  getCourseFlashcardCount(courseId: string): number {
    return localFlashcards.filter((fc) => fc.courseId === courseId).length;
  },

  async rateFlashcard(cardId: string, rating: FlashcardRating): Promise<Flashcard> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    const index = localFlashcards.findIndex((fc) => fc.id === cardId);
    if (index === -1) {
      throw new Error(`Flashcard not found: ${cardId}`);
    }

    const card = localFlashcards[index];
    let { ease, interval } = card;

    // SM-2 calculation
    if (rating === 'Again') {
      interval = 1;
      ease = Math.max(1.3, ease - 0.2);
    } else if (rating === 'Hard') {
      interval = Math.max(1, Math.round(interval * 1.2));
      ease = Math.max(1.3, ease - 0.15);
    } else if (rating === 'Good') {
      interval = interval === 1 ? 3 : Math.round(interval * ease);
    } else if (rating === 'Easy') {
      interval = interval === 1 ? 5 : Math.round(interval * ease * 1.3);
      ease = Math.min(3.0, ease + 0.15);
    }

    const nextDate = new Date();
    nextDate.setDate(nextDate.getDate() + interval);
    const dueDateStr = toISODate(nextDate);

    const updated: Flashcard = {
      ...card,
      ease,
      interval,
      dueDate: dueDateStr,
      dueToday: false,
    };

    localFlashcards[index] = updated;

    const now = new Date();
    const localToday = toISODate(now);
    localReviewLogs = [
      {
        id: `fcrev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        cardId: card.id,
        courseId: card.courseId,
        rating,
        reviewedAt: now.toISOString(),
        date: localToday,
      },
      ...localReviewLogs,
    ];

    // Record self-assessed flashcard recall in Rework without counting it as checked problem solving
    await this.recordAttemptOutcome(
      card.id,
      'flashcard',
      card.cluster,
      card.prompt.slice(0, 72),
      rating === 'Good' || rating === 'Easy',
      false,
      rating === 'Again'
        ? 'Rated Again during flashcard review'
        : rating === 'Hard'
        ? 'Rated Hard during flashcard review'
        : undefined,
      {
        activityType: 'flashcard',
        assessmentMode: 'flashcard',
        linkedTargetId: card.id,
      }
    );

    return updated;
  },

  getReviewStats(): {
    reviewedToday: number;
    totalReviews: number;
    dueTodayCount: number;
    matureCount: number;
    totalCards: number;
    ratingCounts: Record<FlashcardRating, number>;
    recentReviews: FlashcardReviewLog[];
  } {
    const today = toISODate();
    const ratingCounts: Record<FlashcardRating, number> = {
      Again: 0,
      Hard: 0,
      Good: 0,
      Easy: 0,
    };
    let reviewedToday = 0;
    for (const log of localReviewLogs) {
      ratingCounts[log.rating] = (ratingCounts[log.rating] || 0) + 1;
      if (log.date === today) reviewedToday += 1;
    }
    return {
      reviewedToday,
      totalReviews: localReviewLogs.length,
      dueTodayCount: localFlashcards.filter((f) => f.dueToday).length,
      matureCount: localFlashcards.filter((f) => f.interval >= 7).length,
      totalCards: localFlashcards.length,
      ratingCounts,
      recentReviews: localReviewLogs.slice(0, 12),
    };
  },

  // Practice activity logs
  recordPracticeActivity(entry: Omit<PracticeActivityLog, 'id' | 'timestamp' | 'date'>): void {
    const now = new Date();
    localActivityLogs = [
      {
        ...entry,
        id: `pact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now.toISOString(),
        date: toISODate(now),
      },
      ...localActivityLogs,
    ];
    notify();
  },

  getPracticeLogs(): PracticeActivityLog[] {
    return [...localActivityLogs];
  },

  // Situations
  async getSituations(cluster?: string): Promise<Situation[]> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (!cluster || cluster === 'All') {
      return [...localSituations];
    }
    return localSituations.filter((s) => s.cluster === cluster);
  },

  async getSituationById(id: string): Promise<Situation | null> {
    return localSituations.find((s) => s.id === id) || null;
  },

  // Error Log Management
  async getErrorLogEntries(cluster?: string): Promise<ErrorLogEntry[]> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    if (!cluster || cluster === 'All') {
      return [...localErrorLog];
    }
    return localErrorLog.filter((e) => e.cluster === cluster);
  },

  getErrorLogEntriesSync(cluster?: string): ErrorLogEntry[] {
    if (!cluster || cluster === 'All') return [...localErrorLog];
    return localErrorLog.filter((e) => e.cluster === cluster);
  },

  getErrorLogCount(cluster?: string): number {
    if (!cluster || cluster === 'All') {
      return localErrorLog.length;
    }
    return localErrorLog.filter((e) => e.cluster === cluster).length;
  },

  async getCompletedReworkHistory(cluster?: string): Promise<ErrorLogEntry[]> {
    await new Promise((resolve) => setTimeout(resolve, 15));
    if (!cluster || cluster === 'All') {
      return [...localCompletedRework];
    }
    return localCompletedRework.filter((e) => e.cluster === cluster);
  },

  getCompletedReworkHistorySync(cluster?: string): ErrorLogEntry[] {
    if (!cluster || cluster === 'All') return [...localCompletedRework];
    return localCompletedRework.filter((e) => e.cluster === cluster);
  },

  async recordAttemptOutcome(
    itemId: string,
    itemType: 'flashcard' | 'situation' | 'template',
    cluster: Cluster,
    title: string,
    isCorrect: boolean,
    isAssisted: boolean,
    mistakeType?: string,
    options?: {
      activityType?: ReworkActivityType;
      assessmentMode?: ReworkAssessmentMode;
      linkedTargetId?: string;
      selfReportedReason?: ReworkReasonCategory;
      autoDetectedPattern?: string;
      relatedFreshId?: string;
      relatedGuidedId?: string;
    }
  ): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    const today = toISODate();
    const existingIndex = localErrorLog.findIndex((e) => e.itemId === itemId);
    const inferredActivityType: ReworkActivityType =
      options?.activityType ||
      (itemType === 'flashcard'
        ? 'flashcard'
        : itemType === 'situation'
        ? 'problem_set'
        : 'guided_problem');
    const inferredAssessmentMode: ReworkAssessmentMode =
      options?.assessmentMode ||
      (itemType === 'flashcard' ? 'flashcard' : 'checked');
    const linkedTargetId = options?.linkedTargetId;

    if (!isCorrect || isAssisted) {
      const honestReason =
        options?.selfReportedReason ||
        (mistakeType && mistakeType.trim()) ||
        (isAssisted ? 'Solved with hints, step reveal, or video help' : 'Marked for review');
      if (existingIndex !== -1) {
        localErrorLog[existingIndex] = {
          ...localErrorLog[existingIndex],
          title,
          activityType: inferredActivityType,
          assessmentMode: inferredAssessmentMode,
          linkedTargetId: linkedTargetId || localErrorLog[existingIndex].linkedTargetId,
          mistakeType: honestReason,
          selfReportedReason:
            options?.selfReportedReason || localErrorLog[existingIndex].selfReportedReason,
          autoDetectedPattern:
            options?.autoDetectedPattern || localErrorLog[existingIndex].autoDetectedPattern,
          relatedFreshId: options?.relatedFreshId || localErrorLog[existingIndex].relatedFreshId,
          relatedGuidedId: options?.relatedGuidedId || localErrorLog[existingIndex].relatedGuidedId,
          correctUnassistedDates: [],
        };
      } else {
        localErrorLog.unshift({
          id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          itemId,
          itemType,
          activityType: inferredActivityType,
          assessmentMode: inferredAssessmentMode,
          linkedTargetId,
          cluster,
          title,
          mistakeType: honestReason,
          selfReportedReason: options?.selfReportedReason,
          autoDetectedPattern: options?.autoDetectedPattern,
          relatedFreshId: options?.relatedFreshId,
          relatedGuidedId: options?.relatedGuidedId,
          correctUnassistedDates: [],
        });
      }
    } else {
      // Only automatically checked unassisted problems advance the daily independent-solve counter
      if (inferredAssessmentMode === 'checked') {
        this.recordUnassistedSolve();
      }

      if (existingIndex !== -1) {
        const entry = localErrorLog[existingIndex];
        const dates = [...entry.correctUnassistedDates];
        if (!dates.includes(today)) {
          dates.push(today);
        }

        if (dates.length >= 2) {
          const completedEntry: ErrorLogEntry = {
            ...entry,
            activityType: options?.activityType || entry.activityType || inferredActivityType,
            assessmentMode: options?.assessmentMode || entry.assessmentMode || inferredAssessmentMode,
            linkedTargetId: linkedTargetId || entry.linkedTargetId,
            correctUnassistedDates: dates,
            completedAt: new Date().toISOString(),
          };
          localErrorLog = localErrorLog.filter((e) => e.itemId !== itemId);
          localCompletedRework = [completedEntry, ...localCompletedRework];
        } else {
          localErrorLog[existingIndex] = {
            ...entry,
            activityType: options?.activityType || entry.activityType || inferredActivityType,
            assessmentMode: options?.assessmentMode || entry.assessmentMode || inferredAssessmentMode,
            linkedTargetId: linkedTargetId || entry.linkedTargetId,
            correctUnassistedDates: dates,
          };
        }
      }
    }

    notify();
  },

  setReworkSelfReportedReason(itemId: string, reason: ReworkReasonCategory): void {
    const idx = localErrorLog.findIndex(
      (e) => e.itemId === itemId || e.linkedTargetId === itemId
    );
    if (idx !== -1) {
      localErrorLog[idx] = {
        ...localErrorLog[idx],
        selfReportedReason: reason,
        mistakeType: `Student reason: ${reason}`,
      };
    }
    // Also tag the latest activity log for that item with selfReportedReason
    const logIdx = localActivityLogs.findIndex((l) => l.itemId === itemId);
    if (logIdx !== -1) {
      localActivityLogs[logIdx] = {
        ...localActivityLogs[logIdx],
        selfReportedReason: reason,
      };
    }
    notify();
  },

  hasAttemptedProblem(problemId: string): boolean {
    return localAttemptedProblemIds.includes(problemId);
  },

  markProblemAttempted(problemId: string): void {
    if (!localAttemptedProblemIds.includes(problemId)) {
      localAttemptedProblemIds = [...localAttemptedProblemIds, problemId];
      notify();
    }
  },

  getAttemptedProblemIds(): string[] {
    return [...localAttemptedProblemIds];
  },

  getSavedUnfinishedDrill(): SavedUnfinishedDrill | null {
    return localUnfinishedDrill ? { ...localUnfinishedDrill } : null;
  },

  saveUnfinishedDrill(draft: SavedUnfinishedDrill): void {
    localUnfinishedDrill = { ...draft };
    notify();
  },

  clearUnfinishedDrill(): void {
    localUnfinishedDrill = null;
    notify();
  },

  subscribe(listener: PracticeListener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
