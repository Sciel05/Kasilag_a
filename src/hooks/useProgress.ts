import { useState, useEffect, useCallback } from 'react';
import { ProgressMetrics, StudySession } from '../types';
import { progressService } from '../services/progressService';
import { practiceService } from '../services/practiceService';
import { studySessionService } from '../services/studySessionService';
import { courseService } from '../services/courseService';

export function useProgress() {
  const [metrics, setMetrics] = useState<ProgressMetrics | null>(null);
  const [weeklySummary, setWeeklySummary] = useState(() =>
    studySessionService.getWeeklySummary()
  );
  const [sessions, setSessions] = useState<StudySession[]>(() =>
    studySessionService.getSessions()
  );
  const [reviewStats, setReviewStats] = useState(() =>
    practiceService.getReviewStats()
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadMetrics = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await progressService.getProgressMetrics();
      setMetrics(data);
      setWeeklySummary(studySessionService.getWeeklySummary());
      setSessions(studySessionService.getSessions());
      setReviewStats(practiceService.getReviewStats());
    } catch (err: any) {
      setError(err?.message || 'Failed to load progress metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    const unsubPractice = practiceService.subscribe(() => {
      loadMetrics();
    });
    const unsubSessions = studySessionService.subscribe(() => {
      loadMetrics();
    });
    const unsubCourses = courseService.subscribe(() => {
      loadMetrics();
    });
    return () => {
      unsubPractice();
      unsubSessions();
      unsubCourses();
    };
  }, [loadMetrics]);

  return {
    metrics,
    weeklySummary,
    sessions,
    reviewStats,
    loading,
    error,
    refresh: loadMetrics,
    updateWeeklyGoal: (hours: number) => studySessionService.setWeeklyGoalHours(hours),
    updateSession: studySessionService.updateSession.bind(studySessionService),
    deleteSession: studySessionService.deleteSession.bind(studySessionService),
  };
}
