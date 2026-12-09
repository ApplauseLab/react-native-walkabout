import type { Tour, WalkaboutStorage } from '../types';

export type Progress = {
  status: 'active' | 'complete' | 'skip';
  index: number;
};

type Saved = Progress & { version: number };

export function key(tour: Tour): string {
  return `walkabout:${tour.id}`;
}

/** Reads a tour's progress. Anything unreadable or from another version counts as none. */
export async function load(
  storage: WalkaboutStorage | undefined,
  tour: Tour
): Promise<Progress | null> {
  if (!storage) return null;
  const value = await Promise.resolve()
    .then(() => storage.get(key(tour)))
    .catch(() => null);
  const saved = parse(value);
  if (!saved || saved.version !== tour.version) return null;
  if (saved.index < 0 || saved.index >= tour.steps.length) return null;
  return { status: saved.status, index: saved.index };
}

/** Saves without waiting: a failed write must not block or end a tour. */
export function save(
  storage: WalkaboutStorage | undefined,
  tour: Tour,
  progress: Progress
): void {
  if (!storage) return;
  const value: Saved = { ...progress, version: tour.version };
  Promise.resolve()
    .then(() => storage.set(key(tour), JSON.stringify(value)))
    .catch((error: unknown) => {
      if (__DEV__) console.warn('[walkabout] Could not save progress', error);
    });
}

function parse(value: string | null | undefined): Saved | null {
  if (!value) return null;
  const data: unknown = safeJson(value);
  if (typeof data !== 'object' || data === null) return null;
  const { status, index, version } = data as Record<string, unknown>;
  if (status !== 'active' && status !== 'complete' && status !== 'skip') {
    return null;
  }
  if (!Number.isInteger(index) || !Number.isInteger(version)) return null;
  return { status, index: index as number, version: version as number };
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
