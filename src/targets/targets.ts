import type { HostInstance } from 'react-native';
import type { RefObject } from 'react';
import type { Rect } from '../types';

/** A host view (View, Pressable, Text, ...) that can be measured. */
export type Measurable = Pick<
  HostInstance,
  'measureInWindow' | 'measureLayout'
>;

/** A ScrollView or FlatList the tour may scroll to bring a target into view. */
export type Scrollable = {
  getNativeScrollRef(): unknown;
  scrollTo?(options: { y: number; animated: boolean }): void;
  scrollToOffset?(params: { offset: number; animated: boolean }): void;
};

type Entry = {
  ref: RefObject<Measurable | null>;
  scroll: RefObject<Scrollable | null> | undefined;
};

/**
 * Fabric never calls back for a view that unmounted mid-measure, so every
 * measurement gives up after this long instead of hanging the tour.
 */
const MEASURE_TIMEOUT = 250;

/**
 * Below this size, in points, a target counts as not laid out. A card with no
 * data often collapses to a few points; highlighting that sliver points at
 * nothing the user can see.
 */
const MIN_SIZE = 8;

/** Targets registered by `useShowOffTarget`, by id. The latest registration wins. */
export class Targets {
  #entries = new Map<string, Entry>();

  add(id: string, entry: Entry): () => void {
    if (__DEV__ && this.#entries.get(id)?.ref.current) {
      console.warn(
        `[show-off] Two mounted views use the target "${id}". The latest one is highlighted.`
      );
    }
    this.#entries.set(id, entry);
    return () => {
      if (this.#entries.get(id) === entry) this.#entries.delete(id);
    };
  }

  has(id: string): boolean {
    return this.#entries.has(id);
  }

  /** The target's rect in window coordinates, or null if it is not laid out. */
  measure(id: string): Promise<Rect | null> {
    return measure(this.#entries.get(id)?.ref.current);
  }

  /**
   * Scrolls the target to the middle of its scroll container. Without
   * animation: an animated scroll starts a frame late, so the engine would
   * see two equal frames before it moves. The highlight animates instead.
   */
  reveal(id: string): Promise<boolean> {
    const entry = this.#entries.get(id);
    const node = entry?.ref.current;
    const scroller = entry?.scroll?.current;
    const native = scroller?.getNativeScrollRef() as
      HostInstance | null | undefined;
    if (!node || !scroller || !native) return Promise.resolve(false);
    return settle(false, (resolve) =>
      native.measureInWindow((_x, _y, _width, viewport) =>
        node.measureLayout(
          native,
          (_left, top, _targetWidth, height) => {
            const offset = Math.max(0, top - (viewport - height) / 2);
            if (scroller.scrollTo)
              scroller.scrollTo({ y: offset, animated: false });
            if (!scroller.scrollTo && scroller.scrollToOffset) {
              scroller.scrollToOffset({ offset, animated: false });
            }
            resolve(true);
          },
          () => resolve(false)
        )
      )
    );
  }
}

/** A view's rect in window coordinates, or null if it is missing or not laid out. */
export function measure(
  node: Measurable | null | undefined
): Promise<Rect | null> {
  if (!node) return Promise.resolve(null);
  return settle<Rect | null>(null, (resolve) =>
    node.measureInWindow((x, y, width, height) =>
      resolve(
        width < MIN_SIZE || height < MIN_SIZE ? null : { x, y, width, height }
      )
    )
  );
}

function settle<T>(
  fallback: T,
  run: (resolve: (value: T) => void) => void
): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), MEASURE_TIMEOUT);
    run((value) => {
      clearTimeout(timer);
      resolve(value);
    });
  });
}
