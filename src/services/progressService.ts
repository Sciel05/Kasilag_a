import { ProgressMetrics } from '../types';
import { mockAttempts } from '../data/mock/attempts';
import { mockFlashcards } from '../data/mock/courses';
import { courseService } from './courseService';
import { practiceService } from './practiceService';
import { videoService } from './videoService';

export const progressService = {
  /**
   * Returns 0–100 = % of that course's flashcards whose current review interval is >= 7 days
   * (or combined with live practice accuracy for courses without baseline mockFlashcards).
   */
  getCourseMastery(courseId: string): number {
    const liveCards = practiceService
      .getFlashcardsSync(undefined, courseId);
    const baselineCards = mockFlashcards.filter((fc) => fc.courseId === courseId);

    if (baselineCards.length > 0) {
      const matureBaseline = baselineCards.filter((fc) => fc.reviewIntervalDays >= 7).length;
      const matureLive = liveCards.filter((fc) => fc.interval >= 7).length;
      const total = baselineCards.length + liveCards.length;
      return Math.round(((matureBaseline + matureLive) / total) * 100);
    }

    if (liveCards.length > 0) {
      const matureLive = liveCards.filter((fc) => fc.interval >= 7).length;
      const logs = practiceService
        .getPracticeLogs()
        .filter((l) => l.courseId === courseId);
      if (logs.length > 0) {
        const correctLogs = logs.filter((l) => l.isCorrect).length;
        return Math.round(((matureLive + correctLogs) / (liveCards.length + logs.length)) * 100);
      }
      return Math.round((matureLive / liveCards.length) * 100);
    }

    return 0;
  },

  async getCourseMasteryAsync(courseId: string): Promise<number> {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return this.getCourseMastery(courseId);
  },

  async getProgressMetrics(): Promise<ProgressMetrics> {
    await new Promise((resolve) => setTimeout(resolve, 30));

    const allStepAttempts = mockAttempts.flatMap((a) => a.stepAttempts);
    const livePracticeLogs = practiceService.getPracticeLogs();
    const allCourses = courseService.getCoursesSync();
    const reviewStats = practiceService.getReviewStats();
    const errorEntries = practiceService.getErrorLogEntriesSync();
    const completedRework = practiceService.getCompletedReworkHistorySync();
    const videoSummary = videoService.getVideoActivitySummary();

    // Separate auto-checked (numeric / mcq) accuracy from self-check ratings
    const autoCheckedLogs = livePracticeLogs.filter(
      (l) => l.responseType !== 'self-check'
    );
    const unassistedMockSteps = allStepAttempts.filter(
      (sa) => sa.isCorrect && sa.hintsUsed === 0 && sa.tries === 1
    ).length;
    const unassistedLive = autoCheckedLogs.filter(
      (l) => l.isCorrect && !l.isAssisted && l.hintsUsed === 0
    ).length;
    const totalAttemptsCount = allStepAttempts.length + autoCheckedLogs.length;

    const unassistedAccuracyPct =
      totalAttemptsCount > 0
        ? Math.round(((unassistedMockSteps + unassistedLive) / totalAttemptsCount) * 100)
        : 0;

    // 1. First-attempt independent accuracy
    const firstAttemptLive = autoCheckedLogs.filter((l) => l.isFirstAttempt !== false);
    const firstAttemptMock = allStepAttempts.filter((sa) => sa.tries === 1);
    const firstAttemptTotal = firstAttemptMock.length + firstAttemptLive.length;
    const firstAttemptCorrect =
      firstAttemptMock.filter((sa) => sa.isCorrect && sa.hintsUsed === 0).length +
      firstAttemptLive.filter((l) => l.isCorrect && !l.isAssisted && l.hintsUsed === 0).length;
    const firstAttemptIndependentPct =
      firstAttemptTotal > 0 ? Math.round((firstAttemptCorrect / firstAttemptTotal) * 100) : 0;

    // 2. Assisted vs Independent attempts
    const assistedAttemptsCount =
      allStepAttempts.filter((sa) => sa.hintsUsed > 0).length +
      autoCheckedLogs.filter((l) => l.isAssisted || l.hintsUsed > 0).length;
    const independentAttemptsCount = Math.max(0, totalAttemptsCount - assistedAttemptsCount);

    // 3. Previously unseen (fresh) checked problems
    const unseenLogs = autoCheckedLogs.filter((l) => l.wasPreviouslyUnseen);
    const unseenTotal = unseenLogs.length;
    const unseenCorrect = unseenLogs.filter(
      (l) => l.isCorrect && !l.isAssisted && l.hintsUsed === 0
    ).length;
    const unseenAccuracyPct =
      unseenTotal > 0 ? Math.round((unseenCorrect / unseenTotal) * 100) : 0;

    // 4. Numeric vs self-check conceptual responses (strictly separated)
    const numericLogs = livePracticeLogs.filter((l) => l.responseType === 'numeric');
    const numericTotal = allStepAttempts.length + numericLogs.length;
    const numericCorrect =
      allStepAttempts.filter((sa) => sa.isCorrect).length +
      numericLogs.filter((l) => l.isCorrect).length;
    const numericAccuracyPct =
      numericTotal > 0 ? Math.round((numericCorrect / numericTotal) * 100) : 0;

    const selfCheckLogs = livePracticeLogs.filter((l) => l.responseType === 'self-check');
    const selfCheckTotal = selfCheckLogs.length;
    const selfCheckRight = selfCheckLogs.filter((l) => l.isCorrect).length;

    // 5. Hints & step reveals & video use (separate from mastery)
    const totalHintsUsed =
      allStepAttempts.reduce((acc, s) => acc + s.hintsUsed, 0) +
      livePracticeLogs.reduce((acc, l) => acc + l.hintsUsed, 0);
    const stepRevealsCount = livePracticeLogs.filter((l) => l.usedStepReveal).length;

    // 6. Average time on correct independent attempts
    const timedCorrectIndependent = autoCheckedLogs.filter(
      (l) => l.isCorrect && !l.isAssisted && typeof l.durationSeconds === 'number' && l.durationSeconds > 0
    );
    const correctIndependentTimedCount = timedCorrectIndependent.length;
    const avgCorrectIndependentSeconds =
      correctIndependentTimedCount > 0
        ? Math.round(
            timedCorrectIndependent.reduce((acc, l) => acc + (l.durationSeconds || 0), 0) /
              correctIndependentTimedCount
          )
        : 0;

    // 7. Delayed review (2-day Rework results)
    const delayedReviewActiveCount = errorEntries.length;
    const delayedReviewCompletedCount = completedRework.filter(
      (c) => c.assessmentMode !== 'flashcard'
    ).length;
    const delayedReviewSelfAssessedCount = completedRework.filter(
      (c) => c.assessmentMode === 'flashcard'
    ).length;

    // 8. Recurring error reasons (keep self-reported separate from auto-detected)
    const reasonBuckets = new Map<
      string,
      { reason: string; count: number; source: 'self-reported' | 'detected' }
    >();
    const bumpReason = (label: string, source: 'self-reported' | 'detected') => {
      const key = `${source}:${label}`;
      const existing = reasonBuckets.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        reasonBuckets.set(key, { reason: label, count: 1, source });
      }
    };

    for (const sa of allStepAttempts) {
      if (sa.mistakeLabel) bumpReason(sa.mistakeLabel, 'detected');
    }
    for (const log of livePracticeLogs) {
      if (log.selfReportedReason) bumpReason(log.selfReportedReason, 'self-reported');
      if (log.mistakeLabel) bumpReason(log.mistakeLabel, 'detected');
    }
    for (const entry of errorEntries) {
      if (entry.selfReportedReason) bumpReason(entry.selfReportedReason, 'self-reported');
    }

    const recurringReasons = Array.from(reasonBuckets.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    const topReason = recurringReasons[0];
    const topMistakeLabel = topReason
      ? `${topReason.reason} (${topReason.source === 'self-reported' ? 'student-reported' : 'detected check'})`
      : 'No recurring error reasons recorded yet';

    const courseReadiness = allCourses.map((c) => ({
      courseId: c.id,
      courseName: c.name,
      boardSubject: c.boardSubject,
      pct: this.getCourseMastery(c.id),
    }));

    const correctApplyCount = numericCorrect;
    const formulaMastery = {
      recall: reviewStats.totalReviews,
      choose: livePracticeLogs.filter(
        (l) => (l.source === 'situation' || l.source === 'recall') && l.isCorrect
      ).length,
      apply: correctApplyCount,
    };

    // Descriptive evidence insight (do not claim mastery from video opens or 2 reviews)
    const learningInsight =
      unseenTotal > 0
        ? `${unseenCorrect} of ${unseenTotal} newly attempted problems solved correctly without assistance (${unseenAccuracyPct}%). Starter topics are not yet mapped to an official board exam syllabus.`
        : `${firstAttemptCorrect} of ${firstAttemptTotal} first-attempt checked steps solved independently. Try an unseen Beam Support Reactions problem in Stage 4 to measure transfer.`;

    return {
      unassistedAccuracyPct,
      learningInsight,
      courseReadiness,
      formulaMastery,
      topMistake: {
        label: topMistakeLabel,
        details: topReason
          ? `Recorded in ${topReason.count} recent attempt${topReason.count === 1 ? '' : 's'}`
          : 'Submit practice problems to gather evidence-based patterns',
        count: topReason?.count || 0,
      },
      numericAccuracyPct,
      numericTotal,
      selfCheckRight,
      selfCheckTotal,
      totalHintsUsed,
      firstAttemptIndependentPct,
      firstAttemptCorrect,
      firstAttemptTotal,
      assistedAttemptsCount,
      independentAttemptsCount,
      unseenAccuracyPct,
      unseenCorrect,
      unseenTotal,
      delayedReviewActiveCount,
      delayedReviewCompletedCount,
      delayedReviewSelfAssessedCount,
      stepRevealsCount,
      videoOpenedCount: videoSummary.openedCount,
      videoProgressedCount: videoSummary.progressedCount,
      avgCorrectIndependentSeconds,
      correctIndependentTimedCount,
      recurringReasons,
      revisitTopics: errorEntries.slice(0, 6).map((e) => ({
        id: e.id,
        title: e.title,
        cluster: e.cluster,
        mistakeType: e.selfReportedReason || e.mistakeType,
      })),
    };
  },
};
