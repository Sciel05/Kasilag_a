import { VideoActivityLog, VideoExplanation, VideoTimestamp } from '../types';
import { localStore } from './localStore';
import { toISODate } from '../utils/date';

const VIDEOS_KEY = 'video_explanations_v1';
const VIDEO_LOGS_KEY = 'video_activity_logs_v1';

export function parseYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Bare 11-character YouTube ID
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const u = new URL(normalized);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split('/')[0];
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;

      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[A-Za-z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    // Fall through to regex extraction
  }

  const fallbackMatch = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return fallbackMatch ? fallbackMatch[1] : null;
}

export function buildCanonicalYouTubeUrl(videoId: string, startSeconds?: number): string {
  const base = `https://www.youtube.com/watch?v=${videoId}`;
  if (typeof startSeconds === 'number' && startSeconds > 0) {
    return `${base}&t=${Math.floor(startSeconds)}s`;
  }
  return base;
}

export function buildYouTubeEmbedUrl(videoId: string, startSeconds?: number): string {
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
    autoplay: '0',
  });
  if (typeof startSeconds === 'number' && startSeconds > 0) {
    params.set('start', String(Math.floor(startSeconds)));
  }
  return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
}

export function formatVideoTimestamp(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function parseTimestampText(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

const CURATED_DEFAULT_VIDEOS: VideoExplanation[] = [
  {
    id: 'vid-beam-engineer4free',
    videoId: 'UySvzcdtxQ8',
    url: 'https://www.youtube.com/watch?v=UySvzcdtxQ8',
    title: 'Statics problem #1 with support reactions',
    creator: 'Engineer4Free',
    courseId: 'structural',
    chapterId: 'ch-str-1',
    topic: 'Beam Support Reactions',
    watchToUnderstand:
      'Watch this to understand why a pin support introduces two unknown reaction forces (Ax, Ay) while a roller provides one perpendicular reaction (By), and why summing moments about the pin eliminates two unknowns cleanly.',
    timestamps: [
      { id: 'ts-b1-1', seconds: 0, label: 'Identify pin & roller reactions on the FBD', stepOrder: 1 },
      { id: 'ts-b1-2', seconds: 42, label: 'Draw complete FBD & check moment arms', stepOrder: 2 },
      { id: 'ts-b1-3', seconds: 85, label: 'Write equilibrium equations (ΣM_A, ΣFy, ΣFx)', stepOrder: 3 },
      { id: 'ts-b1-4', seconds: 120, label: 'Solve By from ΣM_A = 0 and Ay from ΣFy = 0', stepOrder: 4 },
      { id: 'ts-b1-5', seconds: 170, label: 'Run vertical equilibrium & horizontal check', stepOrder: 5 },
    ],
    linkedProblemIds: [
      'beam_reactions_guided',
      'beam_reactions_completion',
      'beam_reactions_intermediate',
      'ce04-04',
      'ce04-04-q01',
    ],
    linkedStepOrders: [1, 2, 3, 4, 5, 6, 7],
    sourceRef: 'Curated external explanation · Structural Theory & CE04 Lesson 4',
    createdAt: '2026-11-29T00:00:00.000Z',
    updatedAt: '2026-11-29T00:00:00.000Z',
  },
  {
    id: 'vid-beam-jeffhanson',
    videoId: 'IzJGbuuAqtU',
    url: 'https://www.youtube.com/watch?v=IzJGbuuAqtU',
    title: 'Statics: Lesson 32 - How to Solve 2D Fixed Support Reactions',
    creator: 'Jeff Hanson',
    courseId: 'deformable',
    chapterId: 'ch-ce04-ce04-04',
    topic: 'Beam Support Reactions',
    watchToUnderstand:
      'Watch this to understand how different 2D support boundary conditions constrain translation vs. rotation, helping you recognize support assumptions before writing equilibrium equations.',
    timestamps: [
      { id: 'ts-b2-1', seconds: 0, label: 'Compare support constraints & unknowns', stepOrder: 1 },
      { id: 'ts-b2-2', seconds: 90, label: 'Equilibrium setup and sign convention', stepOrder: 3 },
    ],
    linkedProblemIds: ['beam_reactions_guided', 'ce04-04', 'ce04-04-q04'],
    linkedStepOrders: [1, 3],
    sourceRef: 'Curated external explanation · CE04 Lesson 4 (ce04-04)',
    createdAt: '2026-11-29T00:00:00.000Z',
    updatedAt: '2026-11-29T00:00:00.000Z',
  },
];

let localVideos: VideoExplanation[] = localStore.getJson<VideoExplanation[]>(
  VIDEOS_KEY,
  CURATED_DEFAULT_VIDEOS
);
let localVideoLogs: VideoActivityLog[] = localStore.getJson<VideoActivityLog[]>(
  VIDEO_LOGS_KEY,
  []
);

const listeners = new Set<() => void>();

function notify() {
  localStore.setJson(VIDEOS_KEY, localVideos);
  localStore.setJson(VIDEO_LOGS_KEY, localVideoLogs);
  listeners.forEach((fn) => fn());
}

export const videoService = {
  getAllVideos(): VideoExplanation[] {
    return [...localVideos];
  },

  getVideosForCourse(courseId: string, chapterId?: string): VideoExplanation[] {
    return localVideos.filter((v) => {
      if (v.courseId !== courseId && !(courseId === 'deformable' && v.topic === 'Beam Support Reactions' && !chapterId)) {
        return false;
      }
      if (!chapterId) return true;
      return v.chapterId === chapterId || (!v.chapterId && v.courseId === courseId);
    });
  },

  getVideosForChapter(courseId: string, chapterId: string, topicHint?: string): VideoExplanation[] {
    return localVideos.filter((v) => {
      if (v.courseId === courseId && v.chapterId === chapterId) return true;
      if (topicHint && v.topic.toLowerCase().includes(topicHint.toLowerCase())) {
        // Also surface topic-matched Beam Support Reactions video cleanly if directly linked
        return v.chapterId === chapterId || v.linkedProblemIds.some((id) => id.includes('beam'));
      }
      return false;
    });
  },

  getVideoForProblemStep(
    problemId: string,
    stepOrder?: number,
    topic?: string
  ): { video: VideoExplanation; startSeconds: number; matchedLabel?: string } | null {
    const candidates = localVideos.filter(
      (v) =>
        v.linkedProblemIds.includes(problemId) ||
        (topic && v.topic.toLowerCase() === topic.toLowerCase())
    );
    if (candidates.length === 0) return null;

    for (const v of candidates) {
      if (typeof stepOrder === 'number' && v.timestamps.length > 0) {
        const ts = v.timestamps.find((t) => t.stepOrder === stepOrder);
        if (ts) {
          return { video: v, startSeconds: ts.seconds, matchedLabel: ts.label };
        }
      }
    }

    const first = candidates[0];
    return {
      video: first,
      startSeconds: first.timestamps[0]?.seconds || 0,
      matchedLabel: first.timestamps[0]?.label,
    };
  },

  getVideoById(id: string): VideoExplanation | null {
    return localVideos.find((v) => v.id === id) || null;
  },

  addVideo(input: {
    urlOrId: string;
    title: string;
    creator: string;
    courseId: string;
    chapterId?: string;
    topic: string;
    watchToUnderstand: string;
    timestamps?: VideoTimestamp[];
    linkedProblemIds?: string[];
    linkedStepOrders?: number[];
    sourceRef?: string;
  }): { ok: boolean; video?: VideoExplanation; error?: string } {
    const videoId = parseYouTubeVideoId(input.urlOrId);
    if (!videoId) {
      return { ok: false, error: 'Enter a valid YouTube link or 11-character video ID.' };
    }
    const now = new Date().toISOString();
    const created: VideoExplanation = {
      id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      videoId,
      url: buildCanonicalYouTubeUrl(videoId),
      title: input.title.trim() || 'Untitled Video Explanation',
      creator: input.creator.trim() || 'Unknown Creator',
      courseId: input.courseId,
      chapterId: input.chapterId,
      topic: input.topic.trim() || 'General',
      watchToUnderstand:
        input.watchToUnderstand.trim() || 'Watch this explanation to review the core concept.',
      timestamps: (input.timestamps || []).sort((a, b) => a.seconds - b.seconds),
      linkedProblemIds: input.linkedProblemIds || [],
      linkedStepOrders: input.linkedStepOrders,
      sourceRef: input.sourceRef,
      createdAt: now,
      updatedAt: now,
    };
    localVideos = [created, ...localVideos];
    notify();
    return { ok: true, video: created };
  },

  updateVideo(
    id: string,
    patch: {
      urlOrId?: string;
      title?: string;
      creator?: string;
      courseId?: string;
      chapterId?: string;
      topic?: string;
      watchToUnderstand?: string;
      timestamps?: VideoTimestamp[];
      linkedProblemIds?: string[];
      linkedStepOrders?: number[];
      sourceRef?: string;
    }
  ): { ok: boolean; video?: VideoExplanation; error?: string } {
    const idx = localVideos.findIndex((v) => v.id === id);
    if (idx === -1) return { ok: false, error: 'Video explanation not found.' };

    let nextVideoId = localVideos[idx].videoId;
    let nextUrl = localVideos[idx].url;
    if (patch.urlOrId !== undefined) {
      const parsed = parseYouTubeVideoId(patch.urlOrId);
      if (!parsed) {
        return { ok: false, error: 'Enter a valid YouTube link or 11-character video ID.' };
      }
      nextVideoId = parsed;
      nextUrl = buildCanonicalYouTubeUrl(parsed);
    }

    const updated: VideoExplanation = {
      ...localVideos[idx],
      ...patch,
      videoId: nextVideoId,
      url: nextUrl,
      title: patch.title !== undefined ? patch.title.trim() || localVideos[idx].title : localVideos[idx].title,
      creator: patch.creator !== undefined ? patch.creator.trim() || 'Unknown Creator' : localVideos[idx].creator,
      topic: patch.topic !== undefined ? patch.topic.trim() || 'General' : localVideos[idx].topic,
      watchToUnderstand:
        patch.watchToUnderstand !== undefined
          ? patch.watchToUnderstand.trim() || localVideos[idx].watchToUnderstand
          : localVideos[idx].watchToUnderstand,
      timestamps: patch.timestamps
        ? [...patch.timestamps].sort((a, b) => a.seconds - b.seconds)
        : localVideos[idx].timestamps,
      updatedAt: new Date().toISOString(),
    };
    localVideos[idx] = updated;
    notify();
    return { ok: true, video: updated };
  },

  removeVideo(id: string): void {
    localVideos = localVideos.filter((v) => v.id !== id);
    notify();
  },

  recordVideoEvent(entry: {
    explanationId: string;
    videoId: string;
    linkedProblemId?: string;
    linkedStepOrder?: number;
    eventType: 'opened' | 'playback_progressed' | 'completed_playback';
    watchedSeconds?: number;
  }): void {
    const now = new Date();
    localVideoLogs = [
      {
        ...entry,
        id: `vlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: now.toISOString(),
        date: toISODate(now),
      },
      ...localVideoLogs,
    ];
    notify();
  },

  getVideoLogs(): VideoActivityLog[] {
    return [...localVideoLogs];
  },

  getVideoActivitySummary(): {
    openedCount: number;
    progressedCount: number;
    completedCount: number;
  } {
    const openedCount = localVideoLogs.filter((l) => l.eventType === 'opened').length;
    const progressedCount = localVideoLogs.filter(
      (l) => l.eventType === 'playback_progressed' || l.eventType === 'completed_playback'
    ).length;
    const completedCount = localVideoLogs.filter(
      (l) => l.eventType === 'completed_playback'
    ).length;
    return { openedCount, progressedCount, completedCount };
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
