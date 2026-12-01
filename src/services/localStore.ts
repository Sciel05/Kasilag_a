import { Platform } from 'react-native';

const STORAGE_PREFIX = 'kasilag_v1:';
const memoryFallback = new Map<string, string>();

function canUseWebStorage(): boolean {
  try {
    return (
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      typeof window.localStorage !== 'undefined'
    );
  } catch {
    return false;
  }
}

export const localStore = {
  getJson<T>(key: string, fallback: T): T {
    const fullKey = `${STORAGE_PREFIX}${key}`;
    try {
      const raw = canUseWebStorage()
        ? window.localStorage.getItem(fullKey)
        : memoryFallback.get(fullKey) ?? null;
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },

  setJson<T>(key: string, value: T): { ok: boolean; error?: string } {
    const fullKey = `${STORAGE_PREFIX}${key}`;
    try {
      const serialized = JSON.stringify(value);
      if (canUseWebStorage()) {
        window.localStorage.setItem(fullKey, serialized);
      } else {
        memoryFallback.set(fullKey, serialized);
      }
      return { ok: true };
    } catch (err: any) {
      return {
        ok: false,
        error: err?.message || 'Storage quota exceeded while saving locally.',
      };
    }
  },

  remove(key: string): void {
    const fullKey = `${STORAGE_PREFIX}${key}`;
    try {
      if (canUseWebStorage()) {
        window.localStorage.removeItem(fullKey);
      } else {
        memoryFallback.delete(fullKey);
      }
    } catch {
      // Ignore storage errors safely
    }
  },
};
