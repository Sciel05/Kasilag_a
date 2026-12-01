import { StudySession } from '../types';
import { localStore } from './localStore';
import { getWeekDaysForDate, toISODate } from '../utils/date';

const SESSIONS_KEY = 'study_sessions_v1';
const WEEKLY_GOAL_KEY = 'weekly_goal_hours_v1';
const POMODORO_KEY = 'pomodoro_state_v1';

export type PomodoroPhase = 'focus' | 'break';
export type PomodoroStatus = 'idle' | 'running' | 'paused';

export interface PomodoroState {
  phase: PomodoroPhase;
  status: PomodoroStatus;
  focusMinutes: number;
  breakMinutes: number;
  courseId?: string;
  courseName?: string;
  phaseTotalSeconds: number;
  remainingSeconds: number;
  startedAtMs?: number;
  accumulatedElapsedSeconds: number;
}

function buildInitialDemoSessions(): StudySession[] {
  const today = new Date();
  const todayIso = toISODate(today);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const yesterdayIso = toISODate(yesterday);
  const weekDays = getWeekDaysForDate(today);
  const monIso = weekDays[0]?.date || todayIso;

  return [
    {
      id: 'sess-demo-1',
      courseId: 'deformable',
      courseName: 'Mechanics of Deformable Bodies',
      mode: 'focus',
      startedAt: `${monIso}T09:00:00`,
      finishedAt: `${monIso}T09:50:00`,
      date: monIso,
      durationMinutes: 50,
      note: 'Torsion formulas and hollow shaft derivations',
    },
    {
      id: 'sess-demo-2',
      courseId: 'structural',
      courseName: 'Structural Theory',
      mode: 'focus',
      startedAt: `${yesterdayIso}T14:00:00`,
      finishedAt: `${yesterdayIso}T14:25:00`,
      date: yesterdayIso,
      durationMinutes: 25,
      note: 'Beam support reactions equilibrium review',
    },
  ];
}

function loadInitialPomodoro(): PomodoroState {
  const fallback: PomodoroState = {
    phase: 'focus',
    status: 'idle',
    focusMinutes: 25,
    breakMinutes: 5,
    courseId: 'deformable',
    courseName: 'Mechanics of Deformable Bodies',
    phaseTotalSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    accumulatedElapsedSeconds: 0,
  };
  const saved = localStore.getJson<PomodoroState>(POMODORO_KEY, fallback);
  if (saved.status === 'running' && saved.startedAtMs) {
    const elapsedSinceStart = Math.max(0, Math.floor((Date.now() - saved.startedAtMs) / 1000));
    const cappedRemaining = Math.max(0, saved.remainingSeconds - elapsedSinceStart);
    return {
      ...saved,
      remainingSeconds: cappedRemaining,
      startedAtMs: Date.now(),
      accumulatedElapsedSeconds: Math.min(
        saved.phaseTotalSeconds,
        saved.phaseTotalSeconds - cappedRemaining
      ),
    };
  }
  return saved;
}

let localSessions: StudySession[] = localStore.getJson<StudySession[]>(
  SESSIONS_KEY,
  buildInitialDemoSessions()
);
let localWeeklyGoalHours: number = localStore.getJson<number>(WEEKLY_GOAL_KEY, 8);
let localPomodoro: PomodoroState = loadInitialPomodoro();

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

function saveSessions() {
  localStore.setJson(SESSIONS_KEY, localSessions);
  notify();
}

function savePomodoro() {
  localStore.setJson(POMODORO_KEY, localPomodoro);
  notify();
}

export const studySessionService = {
  getSessions(): StudySession[] {
    return [...localSessions].sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  },

  getWeeklyGoalHours(): number {
    return localWeeklyGoalHours;
  },

  setWeeklyGoalHours(hours: number): number {
    localWeeklyGoalHours = Math.max(1, Math.min(80, Math.round(hours * 10) / 10));
    localStore.setJson(WEEKLY_GOAL_KEY, localWeeklyGoalHours);
    notify();
    return localWeeklyGoalHours;
  },

  addSession(session: Omit<StudySession, 'id'>): StudySession {
    const created: StudySession = {
      ...session,
      id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      durationMinutes: Math.max(1, Math.round(session.durationMinutes)),
    };
    localSessions = [created, ...localSessions];
    saveSessions();
    return created;
  },

  updateSession(
    sessionId: string,
    patch: Partial<Pick<StudySession, 'courseId' | 'courseName' | 'durationMinutes' | 'note' | 'date'>>
  ): StudySession | null {
    const idx = localSessions.findIndex((s) => s.id === sessionId);
    if (idx === -1) return null;
    const updated: StudySession = {
      ...localSessions[idx],
      ...patch,
      durationMinutes:
        patch.durationMinutes !== undefined
          ? Math.max(1, Math.round(patch.durationMinutes))
          : localSessions[idx].durationMinutes,
    };
    localSessions[idx] = updated;
    saveSessions();
    return updated;
  },

  deleteSession(sessionId: string): void {
    localSessions = localSessions.filter((s) => s.id !== sessionId);
    saveSessions();
  },

  getWeeklySummary(referenceDate: Date = new Date()): {
    weekDays: Array<{ label: string; date: string; minutes: number }>;
    totalMinutesThisWeek: number;
    todayMinutes: number;
    weeklyGoalHours: number;
    perCourse: Array<{ courseId: string; courseName: string; minutes: number }>;
  } {
    const todayIso = toISODate(referenceDate);
    const days = getWeekDaysForDate(referenceDate);
    const weekDatesSet = new Set(days.map((d) => d.date));

    const dailyMap: Record<string, number> = {};
    const courseMap: Record<string, { courseId: string; courseName: string; minutes: number }> = {};

    let totalMinutesThisWeek = 0;
    let todayMinutes = 0;

    for (const s of localSessions) {
      if (s.date === todayIso) {
        todayMinutes += s.durationMinutes;
      }
      if (weekDatesSet.has(s.date)) {
        totalMinutesThisWeek += s.durationMinutes;
        dailyMap[s.date] = (dailyMap[s.date] || 0) + s.durationMinutes;
      }
      const key = s.courseId || s.courseName || 'general';
      if (!courseMap[key]) {
        courseMap[key] = {
          courseId: key,
          courseName: s.courseName || 'General Study',
          minutes: 0,
        };
      }
      courseMap[key].minutes += s.durationMinutes;
    }

    const weekDays = days.map((d) => ({
      label: d.w,
      date: d.date,
      minutes: dailyMap[d.date] || 0,
    }));

    const perCourse = Object.values(courseMap).sort((a, b) => b.minutes - a.minutes);

    return {
      weekDays,
      totalMinutesThisWeek,
      todayMinutes,
      weeklyGoalHours: localWeeklyGoalHours,
      perCourse,
    };
  },

  // Pomodoro state management (survives tab switches and reloads on web)
  getPomodoroState(): PomodoroState {
    if (localPomodoro.status === 'running' && localPomodoro.startedAtMs) {
      const elapsedSinceStart = Math.max(
        0,
        Math.floor((Date.now() - localPomodoro.startedAtMs) / 1000)
      );
      const remaining = Math.max(0, localPomodoro.remainingSeconds - elapsedSinceStart);
      return {
        ...localPomodoro,
        remainingSeconds: remaining,
        accumulatedElapsedSeconds: Math.min(
          localPomodoro.phaseTotalSeconds,
          localPomodoro.phaseTotalSeconds - remaining
        ),
      };
    }
    return { ...localPomodoro };
  },

  configurePomodoro(patch: {
    focusMinutes?: number;
    breakMinutes?: number;
    courseId?: string;
    courseName?: string;
  }): PomodoroState {
    const nextFocus = Math.max(1, Math.min(180, patch.focusMinutes ?? localPomodoro.focusMinutes));
    const nextBreak = Math.max(1, Math.min(60, patch.breakMinutes ?? localPomodoro.breakMinutes));
    const nextPhaseTotal =
      (localPomodoro.phase === 'focus' ? nextFocus : nextBreak) * 60;

    localPomodoro = {
      ...localPomodoro,
      ...patch,
      focusMinutes: nextFocus,
      breakMinutes: nextBreak,
      ...(localPomodoro.status === 'idle'
        ? {
            phaseTotalSeconds: nextPhaseTotal,
            remainingSeconds: nextPhaseTotal,
            accumulatedElapsedSeconds: 0,
          }
        : {}),
    };
    savePomodoro();
    return this.getPomodoroState();
  },

  startPomodoro(): PomodoroState {
    const current = this.getPomodoroState();
    localPomodoro = {
      ...current,
      status: 'running',
      startedAtMs: Date.now(),
    };
    savePomodoro();
    return this.getPomodoroState();
  },

  pausePomodoro(): PomodoroState {
    // Snapshot only active running focus seconds; paused wall time is excluded
    const current = this.getPomodoroState();
    localPomodoro = {
      ...current,
      status: 'paused',
      startedAtMs: undefined,
    };
    savePomodoro();
    return this.getPomodoroState();
  },

  completeCurrentPhase(logIfFocus: boolean = true): {
    state: PomodoroState;
    loggedSession?: StudySession;
  } {
    const current = this.getPomodoroState();
    let loggedSession: StudySession | undefined;

    if (logIfFocus && current.phase === 'focus') {
      const elapsedSec = Math.min(
        current.phaseTotalSeconds,
        Math.max(0, current.phaseTotalSeconds - current.remainingSeconds)
      );
      if (elapsedSec >= 10) {
        const minutes = Math.max(1, Math.round(elapsedSec / 60));
        const now = new Date();
        const started = new Date(now.getTime() - elapsedSec * 1000);
        loggedSession = this.addSession({
          courseId: current.courseId,
          courseName: current.courseName || 'General Study',
          mode: 'focus',
          startedAt: started.toISOString(),
          finishedAt: now.toISOString(),
          date: toISODate(now),
          durationMinutes: minutes,
          note: `${minutes}m active focus (${current.focusMinutes}m target)`,
        });
      }
    }

    const nextPhase: PomodoroPhase = current.phase === 'focus' ? 'break' : 'focus';
    const nextTotal =
      (nextPhase === 'focus' ? current.focusMinutes : current.breakMinutes) * 60;

    localPomodoro = {
      ...current,
      phase: nextPhase,
      status: 'idle',
      startedAtMs: undefined,
      phaseTotalSeconds: nextTotal,
      remainingSeconds: nextTotal,
      accumulatedElapsedSeconds: 0,
    };
    savePomodoro();
    return { state: this.getPomodoroState(), loggedSession };
  },

  resetPomodoro(targetPhase?: PomodoroPhase): PomodoroState {
    const phase = targetPhase || localPomodoro.phase;
    const total =
      (phase === 'focus' ? localPomodoro.focusMinutes : localPomodoro.breakMinutes) * 60;
    localPomodoro = {
      ...localPomodoro,
      phase,
      status: 'idle',
      startedAtMs: undefined,
      phaseTotalSeconds: total,
      remainingSeconds: total,
      accumulatedElapsedSeconds: 0,
    };
    savePomodoro();
    return this.getPomodoroState();
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
