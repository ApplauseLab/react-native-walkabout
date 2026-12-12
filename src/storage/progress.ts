import type { Tour, ShowOffStorage } from '../types';

export type Progress = {
  status: 'active' | 'complete' | 'skip';
  index: number;
};

type Saved = Progress & { version: number };
type PendingWrite = { value: Saved; done: Promise<void> };

// Each storage adapter owns a queue per key. A slow tour write does not delay
// other tours or storage adapters.
const pendingWrites = new WeakMap<ShowOffStorage, Map<string, PendingWrite>>();

export function key(tour: Tour): string {
  return `show-off:${tour.id}`;
}

/** Reads a tour's progress. Anything unreadable or from another version counts as none. */
export async function load(
  storage: ShowOffStorage | undefined,
  tour: Tour
): Promise<Progress | null> {
  if (!storage) return null;
  const id = key(tour);
  const pending = pendingWrites.get(storage)?.get(id);
  const saved =
    pending?.value ??
    parse(
      await Promise.resolve()
        .then(() => storage.get(id))
        .catch(() => null)
    );
  if (!saved || saved.version !== tour.version) return null;
  if (saved.index < 0 || saved.index >= tour.steps.length) return null;
  return { status: saved.status, index: saved.index };
}

/** Saves without waiting: a failed write must not block or end a tour. */
export function save(
  storage: ShowOffStorage | undefined,
  tour: Tour,
  progress: Progress
): void {
  if (!storage) return;
  const id = key(tour);
  const value: Saved = { ...progress, version: tour.version };
  let queue = pendingWrites.get(storage);
  if (!queue) {
    queue = new Map();
    pendingWrites.set(storage, queue);
  }
  const writes = queue;
  const done = (writes.get(id)?.done ?? Promise.resolve())
    .then(() => storage.set(id, JSON.stringify(value)))
    .catch((error: unknown) => {
      if (__DEV__) console.warn('[show-off] Could not save progress', error);
    })
    .finally(() => {
      if (writes.get(id)?.done === done) writes.delete(id);
    });
  writes.set(id, { value, done });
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
