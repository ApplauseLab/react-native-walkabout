import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from 'react';
import { CoreContext } from './context';
import type { Measurable, Scrollable } from './targets/targets';
import type { Step } from './types';

/**
 * A callback ref for a tour target. It takes `unknown` so it fits the ref
 * prop of any component under any React Native types, including
 * `Animated.View`; the view is checked when it mounts instead.
 */
export type WalkaboutTargetRef = (node: unknown) => void;

/**
 * Marks a view as a tour target. Attach the returned ref to a host view
 * (View, Pressable, Text, Animated.View) or a component that forwards its
 * ref to one. Pass `scroll` when the view sits in a ScrollView or FlatList,
 * so the tour can scroll it into view.
 */
export function useWalkaboutTarget(
  id: string,
  options?: { scroll?: RefObject<Scrollable | null> }
): WalkaboutTargetRef {
  const core = useContext(CoreContext);
  const node = useRef<Measurable | null>(null);
  const scroll = options?.scroll;
  // Outside a provider (e.g. in a screen's own test) the ref still works; it is just never shown.
  useEffect(
    () => core?.targets.add(id, { ref: node, scroll }),
    [core, id, scroll]
  );
  return useCallback(
    (value: unknown) => {
      if (value === null || measurable(value)) {
        node.current = value;
        return;
      }
      node.current = null;
      if (__DEV__) {
        console.warn(
          `[walkabout] The target "${id}" is not a host view. Attach it to a View, or forward the ref to one.`
        );
      }
    },
    [id]
  );
}

function measurable(value: unknown): value is Measurable {
  return (
    typeof value === 'object' &&
    value !== null &&
    'measureInWindow' in value &&
    typeof value.measureInWindow === 'function'
  );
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
