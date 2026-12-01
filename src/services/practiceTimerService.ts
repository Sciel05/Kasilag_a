import { localStore } from './localStore';

const TIMER_PREF_KEY = 'practice_timer_pref_v1';
const ACTIVE_TIMERS_KEY = 'active_practice_timers_v1';

export interface PracticeTimerPreference {
  mode: 'untimed' | 'timed';
  minutes: number; // default quick preset or custom minutes
}

export interface PersistedPracticeTimerState {
  setKey: string;
  selectedDurationSeconds: number; // 0 means untimed initially
  extraTimeAddedSeconds: number;
  isUntimed: boolean;
  isPaused: boolean;
  startedAtMs: number;
  lastResumeAtMs: number | null;
  accumulatedActiveMs: number;
  pausedAtMs: number | null;
  expiredAcknowledged: boolean;
  finished: boolean;
}

export interface PracticeTimerSnapshot {
  selectedDurationSeconds: number;
  extraTimeAddedSeconds: number;
  totalBudgetSeconds: number;
  activeTimeSpentSeconds: number;
  remainingSeconds: number;
  isUntimed: boolean;
  isPaused: boolean;
  isExpired: boolean;
  finished: boolean;
}

let cachedPref: PracticeTimerPreference = localStore.getJson<PracticeTimerPreference>(
  TIMER_PREF_KEY,
  { mode: 'timed', minutes: 10 }
);

let activeTimers: Record<string, PersistedPracticeTimerState> = localStore.getJson<
  Record<string, PersistedPracticeTimerState>
>(ACTIVE_TIMERS_KEY, {});

const listeners = new Set<() => void>();

function persistAll() {
  localStore.setJson(TIMER_PREF_KEY, cachedPref);
  localStore.setJson(ACTIVE_TIMERS_KEY, activeTimers);
  listeners.forEach((fn) => fn());
}

export function computeTimerSnapshot(
  raw: PersistedPracticeTimerState,
  nowMs: number = Date.now()
): PracticeTimerSnapshot {
  const runningDeltaMs =
    !raw.isPaused && !raw.finished && raw.lastResumeAtMs !== null
      ? Math.max(0, nowMs - raw.lastResumeAtMs)
      : 0;
  const totalActiveMs = raw.accumulatedActiveMs + runningDeltaMs;
  const activeTimeSpentSeconds = Math.floor(totalActiveMs / 1000);
  const totalBudgetSeconds = raw.isUntimed
    ? 0
    : Math.max(0, raw.selectedDurationSeconds + raw.extraTimeAddedSeconds);
  const remainingSeconds = raw.isUntimed
    ? 0
    : Math.max(0, totalBudgetSeconds - activeTimeSpentSeconds);
  const isExpired =
    !raw.isUntimed &&
    totalBudgetSeconds > 0 &&
    remainingSeconds <= 0 &&
    !raw.expiredAcknowledged &&
    !raw.finished;

  return {
    selectedDurationSeconds: raw.selectedDurationSeconds,
    extraTimeAddedSeconds: raw.extraTimeAddedSeconds,
    totalBudgetSeconds,
    activeTimeSpentSeconds,
    remainingSeconds,
    isUntimed: raw.isUntimed,
    isPaused: raw.isPaused,
    isExpired,
    finished: raw.finished,
  };
}

export const practiceTimerService = {
  getLastPreference(): PracticeTimerPreference {
    return { ...cachedPref };
  },

  savePreference(pref: PracticeTimerPreference): void {
    cachedPref = {
      mode: pref.mode,
      minutes: pref.mode === 'untimed' ? cachedPref.minutes : Math.max(1, Math.round(pref.minutes)),
    };
    persistAll();
  },

  startTimer(setKey: string, durationMinutes: number | null, nowMs: number = Date.now()): PersistedPracticeTimerState {
    const isUntimed = durationMinutes === null || durationMinutes <= 0;
    const selectedDurationSeconds = isUntimed ? 0 : Math.round(durationMinutes * 60);
    if (isUntimed) {
      this.savePreference({ mode: 'untimed', minutes: cachedPref.minutes });
    } else {
      this.savePreference({ mode: 'timed', minutes: durationMinutes! });
    }

    const entry: PersistedPracticeTimerState = {
      setKey,
      selectedDurationSeconds,
      extraTimeAddedSeconds: 0,
      isUntimed,
      isPaused: false,
      startedAtMs: nowMs,
      lastResumeAtMs: nowMs,
      accumulatedActiveMs: 0,
      pausedAtMs: null,
      expiredAcknowledged: false,
      finished: false,
    };
    activeTimers = { ...activeTimers, [setKey]: entry };
    persistAll();
    return entry;
  },

  getTimer(setKey: string): PersistedPracticeTimerState | null {
    return activeTimers[setKey] || null;
  },

  getSnapshot(setKey: string, nowMs: number = Date.now()): PracticeTimerSnapshot | null {
    const entry = activeTimers[setKey];
    if (!entry) return null;
    return computeTimerSnapshot(entry, nowMs);
  },

  pauseTimer(setKey: string, nowMs: number = Date.now()): PracticeTimerSnapshot | null {
    const entry = activeTimers[setKey];
    if (!entry || entry.isPaused || entry.finished) return this.getSnapshot(setKey, nowMs);
    const delta = entry.lastResumeAtMs !== null ? Math.max(0, nowMs - entry.lastResumeAtMs) : 0;
    activeTimers = {
      ...activeTimers,
      [setKey]: {
        ...entry,
        isPaused: true,
        accumulatedActiveMs: entry.accumulatedActiveMs + delta,
        lastResumeAtMs: null,
        pausedAtMs: nowMs,
      },
    };
    persistAll();
    return this.getSnapshot(setKey, nowMs);
  },

  resumeTimer(setKey: string, nowMs: number = Date.now()): PracticeTimerSnapshot | null {
    const entry = activeTimers[setKey];
    if (!entry || !entry.isPaused || entry.finished) return this.getSnapshot(setKey, nowMs);
    activeTimers = {
      ...activeTimers,
      [setKey]: {
        ...entry,
        isPaused: false,
        lastResumeAtMs: nowMs,
        pausedAtMs: null,
      },
    };
    persistAll();
    return this.getSnapshot(setKey, nowMs);
  },

  continueUntimed(setKey: string, nowMs: number = Date.now()): PracticeTimerSnapshot | null {
    const entry = activeTimers[setKey];
    if (!entry) return null;
    const runningDelta =
      !entry.isPaused && entry.lastResumeAtMs !== null ? Math.max(0, nowMs - entry.lastResumeAtMs) : 0;
    activeTimers = {
      ...activeTimers,
      [setKey]: {
        ...entry,
        isUntimed: true,
        isPaused: false,
        accumulatedActiveMs: entry.accumulatedActiveMs + runningDelta,
        lastResumeAtMs: nowMs,
        expiredAcknowledged: true,
      },
    };
    persistAll();
    return this.getSnapshot(setKey, nowMs);
  },

  addExtraTime(setKey: string, extraMinutes: number, nowMs: number = Date.now()): PracticeTimerSnapshot | null {
    const entry = activeTimers[setKey];
    if (!entry) return null;
    const addSec = Math.max(60, Math.round(extraMinutes * 60));
    // Freeze active elapsed up to timeout moment if timer had already hit budget before adding
    const runningDelta =
      !entry.isPaused && entry.lastResumeAtMs !== null ? Math.max(0, nowMs - entry.lastResumeAtMs) : 0;
    const budgetMs = (entry.selectedDurationSeconds + entry.extraTimeAddedSeconds) * 1000;
    const clampedActiveMs =
      !entry.isUntimed && budgetMs > 0
        ? Math.min(entry.accumulatedActiveMs + runningDelta, budgetMs)
        : entry.accumulatedActiveMs + runningDelta;

    activeTimers = {
      ...activeTimers,
      [setKey]: {
        ...entry,
        extraTimeAddedSeconds: entry.extraTimeAddedSeconds + addSec,
        isUntimed: false,
        isPaused: false,
        accumulatedActiveMs: clampedActiveMs,
        lastResumeAtMs: nowMs,
        pausedAtMs: null,
        expiredAcknowledged: false,
      },
    };
    persistAll();
    return this.getSnapshot(setKey, nowMs);
  },

  finishTimer(setKey: string, nowMs: number = Date.now()): PracticeTimerSnapshot | null {
    const entry = activeTimers[setKey];
    if (!entry) return null;
    const snap = computeTimerSnapshot(entry, nowMs);
    const totalActiveMs =
      !entry.isPaused && entry.lastResumeAtMs !== null
        ? entry.accumulatedActiveMs + Math.max(0, nowMs - entry.lastResumeAtMs)
        : entry.accumulatedActiveMs;
    const finalActiveMs =
      !entry.isUntimed && snap.totalBudgetSeconds > 0
        ? Math.min(totalActiveMs, snap.totalBudgetSeconds * 1000)
        : totalActiveMs;
    activeTimers = {
      ...activeTimers,
      [setKey]: {
        ...entry,
        accumulatedActiveMs: finalActiveMs,
        lastResumeAtMs: null,
        isPaused: true,
        finished: true,
        expiredAcknowledged: true,
      },
    };
    persistAll();
    return this.getSnapshot(setKey, nowMs);
  },

  clearTimer(setKey: string): void {
    const next = { ...activeTimers };
    delete next[setKey];
    activeTimers = next;
    persistAll();
  },

  formatDuration(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
    }
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
