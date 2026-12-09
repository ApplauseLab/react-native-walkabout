import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import type { HostInstance } from 'react-native';
import { CoreContext } from './context';
import type { Measurable, Scrollable } from './targets/targets';
import type { Step } from './types';

/**
 * Marks a view as a tour target. Attach the returned ref to a host view
 * (View, Pressable, Text). Pass `scroll` when the view sits in a ScrollView or
 * FlatList, so the tour can scroll it into view.
 */
export function useWalkaboutTarget<T extends Measurable = HostInstance>(
  id: string,
  options?: { scroll?: RefObject<Scrollable | null> }
): RefObject<T | null> {
  const core = useContext(CoreContext);
  const ref = useRef<T | null>(null);
  const scroll = options?.scroll;
  // Outside a provider (e.g. in a screen's own test) the ref still works; it is just never shown.
  useEffect(() => core?.targets.add(id, { ref, scroll }), [core, id, scroll]);
  return ref;
}

export type WalkaboutControls = {
  /**
   * Starts a tour, resuming saved progress. With `once`, a tour already
   * completed or skipped at its current version does not start.
   * Resolves whether it started.
   */
  start(id: string, options?: { once?: boolean }): Promise<boolean>;
  next(): void;
  back(): void;
  skip(): void;
  /** Ends without marking the tour done, so the next start resumes. */
  stop(): void;
  /** Id of the running tour, or null. */
  tour: string | null;
  step: Step | null;
  index: number;
};

/** Starts and controls tours, and reports the current step. */
export function useWalkabout(): WalkaboutControls {
  const core = useContext(CoreContext);
  if (!core)
    throw new Error(
      '[walkabout] useWalkabout must be used inside WalkaboutProvider'
    );
  const engine = core.engine;
  const phase = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  return useMemo(() => {
    const active = phase.status === 'idle' ? null : phase;
    return {
      start: engine.start,
      next: engine.next,
      back: engine.back,
      skip: engine.skip,
      stop: engine.stop,
      tour: active?.tour.id ?? null,
      step: active?.tour.steps[active.index] ?? null,
      index: active?.index ?? -1,
    };
  }, [engine, phase]);
}
