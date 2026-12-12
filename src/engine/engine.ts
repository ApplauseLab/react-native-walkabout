import { same } from '../geometry/geometry';
import { load, save } from '../storage/progress';
import type {
  EndReason,
  Rect,
  Step,
  Tour,
  ShowOffDiagnostic,
  ShowOffEvent,
  ShowOffNavigation,
  ShowOffStorage,
} from '../types';

type Position = { tour: Tour; index: number; eligible: readonly number[] };

/** What the overlay draws. `moving` covers navigation, `before` and measuring. */
export type Phase =
  | { status: 'idle' }
  | ({ status: 'moving' } & Position)
  | ({ status: 'shown'; rect: Rect | null } & Position);

/** Everything the engine needs from the outside world, so it runs without React. */
export type Platform = {
  frame(): Promise<void>;
  wait(ms: number): Promise<void>;
  now(): number;
  /** The target's rect, or null while it is not on screen. */
  probe(target: string): Promise<Rect | null>;
  visible(rect: Rect): boolean;
  /** Scrolls the target into view. False when it has no scroll container. */
  reveal(target: string): Promise<boolean>;
  registered(target: string): boolean;
  diagnostics?(): ((event: ShowOffDiagnostic) => void) | undefined;
  navigation(): ShowOffNavigation | undefined;
  storage(): ShowOffStorage | undefined;
  emit(event: ShowOffEvent): void;
};

/** How long a step waits for its screen and its target. */
export const TIMEOUT = 4000;
/** How long an optional step waits for its target before it is skipped. */
export const OPTIONAL_TIMEOUT = 1000;
/** How long a tour started at launch waits for navigation to be ready. */
export const READY_TIMEOUT = 30000;
const POLL = 100;
/** Follow interval: starts short, doubles while the target is still, up to the maximum. */
const FOLLOW = 250;
const FOLLOW_MAX = 2000;
const IDLE: Phase = { status: 'idle' };

export class Engine {
  #phase: Phase = IDLE;
  #listeners = new Set<() => void>();
  #controller: AbortController | null = null;
  #startRequest = 0;
  #unsubscribe: (() => void) | null = null;
  readonly #tours: () => readonly Tour[];
  readonly #platform: Platform;

  constructor(tours: () => readonly Tour[], platform: Platform) {
    this.#tours = tours;
    this.#platform = platform;
  }

  getSnapshot = (): Phase => this.#phase;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /**
   * Starts a tour, resuming saved progress. With `once`, a tour already
   * completed or skipped at this version does not start. With `restart`, it
   * starts from the first step whatever was saved. Resolves whether it started.
   */
  start = async (
    id: string,
    options?: { once?: boolean; restart?: boolean }
  ): Promise<boolean> => {
    const tour = this.#tours().find((item) => item.id === id);
    if (!tour || tour.steps.length === 0) {
      if (__DEV__) console.warn(`[show-off] No tour with steps named "${id}"`);
      return false;
    }
    const request = ++this.#startRequest;
    const progress = await load(this.#platform.storage(), tour);
    if (request !== this.#startRequest) return false;
    if (options?.once && progress && progress.status !== 'active') return false;
    const resumed = progress?.status === 'active' && !options?.restart;
    const eligible = eligibleIndices(tour);
    const from = resumed && progress ? progress.index : 0;
    const index =
      eligible.find((candidate) => candidate >= from) ??
      eligible[eligible.length - 1];
    if (index === undefined) return false;
    this.#end('stop');
    this.#platform.emit({
      type: 'start',
      tour: tour.id,
      step: stepAt(tour, index).id,
      index,
      resumed,
    });
    this.#unsubscribe =
      this.#platform.navigation()?.subscribe(this.#navigated) ?? null;
    this.#go({ tour, index, eligible }, 1);
    return true;
  };

  next = (): void => this.#move(1);

  back = (): void => this.#move(-1);

  backOrSkip = (): void => this.#move(-1, 'skip');

  skip = (): void => {
    this.#startRequest++;
    this.#end('skip');
  };

  /**
   * Runs the shown step's `action`: ends the tour as completed first, so the
   * action can navigate or start another tour without the old one following.
   */
  act = (): void => {
    const phase = this.#phase;
    if (phase.status !== 'shown') return;
    const step = stepAt(phase.tour, phase.index);
    if (!step.action) return;
    this.#platform.emit({
      type: 'action',
      tour: phase.tour.id,
      step: step.id,
      index: phase.index,
    });
    this.#end('complete');
    step.action.onPress();
  };

  stop = (): void => {
    this.#startRequest++;
    this.#end('stop');
  };

  /** Moves on from a step the user acted on, once, even if several signals report it. */
  advanceFrom = (index: number): void => {
    const phase = this.#phase;
    if (phase.status === 'shown' && phase.index === index) this.next();
  };

  /** Measures the current step again, e.g. after a rotation. */
  refresh = (): void => {
    const phase = this.#phase;
    if (phase.status === 'shown') this.#show(phase, this.#begin());
  };

  /** Ends silently, for unmount. Saved progress stays, so the tour can resume. */
  dispose(): void {
    this.#startRequest++;
    this.#controller?.abort();
    this.#controller = null;
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    this.#set(IDLE);
  }

  /** Finds the next eligible authored index without visiting excluded screens. */
  #move(direction: 1 | -1, fallback?: 'skip' | 'forward'): void {
    const phase = this.#phase;
    if (phase.status === 'idle') return;
    const { tour, index } = phase;
    let eligible: number[];
    try {
      eligible = eligibleIndices(tour);
    } catch (error) {
      this.#end('error', error);
      return;
    }

    const boundary = eligible.findIndex((candidate) => candidate >= index);
    const previous =
      eligible[(boundary === -1 ? eligible.length : boundary) - 1];
    if (direction === -1 && previous !== undefined) {
      this.#go({ tour, index: previous, eligible }, -1);
    } else if (direction === 1 || fallback === 'forward') {
      const forward = eligible.find((candidate) => candidate > index);
      if (forward === undefined) this.#end('complete');
      else this.#go({ tour, index: forward, eligible }, 1);
    } else if (fallback === 'skip') {
      this.skip();
    }
  }

  /** Shows a step. `direction` is where to look when an optional step is missing. */
  async #go(position: Position, direction: 1 | -1): Promise<void> {
    const { tour, index } = position;
    const signal = this.#begin();
    const step = stepAt(tour, index);
    this.#set({ ...position, status: 'moving' });
    const navigation = this.#platform.navigation();
    // A tour started at launch can run before the first navigator renders.
    // That wait does not count towards the step's own timeout.
    const ready = navigation?.ready;
    if (step.screen && ready && !ready()) {
      const started = this.#platform.now();
      const settled = await this.#until(ready, signal, READY_TIMEOUT);
      if (signal.aborted) return;
      if (!settled) {
        this.#diagnose({
          tour: tour.id,
          step: step.id,
          index,
          reason: 'navigation-not-ready',
          elapsedMs: this.#platform.now() - started,
        });
        if (!signal.aborted) this.#end('stop');
        return;
      }
      if (step.when) {
        let eligible: number[];
        try {
          eligible = eligibleIndices(tour);
        } catch (error) {
          this.#end('error', error);
          return;
        }
        if (!eligible.includes(index)) {
          if (eligible.length === 0) this.#end('stop');
          else this.#move(direction, 'forward');
          return;
        }
        position = { tour, index, eligible };
      }
    }
    if (step.screen && navigation && !navigation.focused(step.screen)) {
      navigation.navigate(step.screen);
    }
    if (!(await this.#arrive(tour, index, signal))) return;
    const failure = await Promise.resolve()
      .then(() => step.before?.(signal))
      .then(
        () => null,
        (error: unknown) => ({ error })
      );
    if (signal.aborted) return;
    if (failure) {
      this.#end('error', failure.error);
      return;
    }
    await this.#place(position, signal, direction);
  }

  /** Shows the current step again without running `before`. */
  async #show(
    { tour, index, eligible }: Position,
    signal: AbortSignal
  ): Promise<void> {
    const position = { tour, index, eligible };
    this.#set({ ...position, status: 'moving' });
    if (await this.#arrive(tour, index, signal)) {
      await this.#place(position, signal);
    }
  }

  /** Waits for the step's screen. Ends the tour if it never comes. */
  async #arrive(
    tour: Tour,
    index: number,
    signal: AbortSignal
  ): Promise<boolean> {
    const step = stepAt(tour, index);
    const screen = step.screen;
    const navigation = this.#platform.navigation();
    if (!screen || !navigation) return !signal.aborted;
    const started = this.#platform.now();
    const arrived = await this.#until(() => navigation.focused(screen), signal);
    if (signal.aborted) return false;
    if (!arrived) {
      this.#diagnose({
        tour: tour.id,
        step: step.id,
        index,
        reason: 'screen-not-focused',
        elapsedMs: this.#platform.now() - started,
      });
      if (!signal.aborted) this.#end('stop');
    }
    return arrived;
  }

  async #place(
    position: Position,
    signal: AbortSignal,
    direction?: 1 | -1
  ): Promise<void> {
    const { tour, index } = position;
    const step = stepAt(tour, index);
    const wait = step.optional ? OPTIONAL_TIMEOUT : TIMEOUT;
    const started = this.#platform.now();
    const target = step.target;
    let registered = false;
    const probe = target
      ? () => {
          registered ||= this.#platform.registered(target);
          return this.#platform.probe(target);
        }
      : null;
    const rect =
      target && probe
        ? await this.#locate(target, probe, signal, started + wait, null, false)
        : null;
    if (signal.aborted) return;
    if (target && !rect) {
      this.#diagnose({
        tour: tour.id,
        step: step.id,
        index,
        reason: registered ? 'target-not-measurable' : 'target-not-registered',
        target,
        elapsedMs: this.#platform.now() - started,
      });
      if (signal.aborted) return;
      this.#platform.emit({
        type: 'missing',
        tour: tour.id,
        step: step.id,
        index,
      });
      if (signal.aborted) return;
      if (step.optional) {
        this.#move(direction ?? 1, 'forward');
        return;
      }
    }
    this.#set({ ...position, status: 'shown', rect });
    // A remeasurement keeps the current visit. Only entering a step saves
    // active progress and emits the event that also drives haptics.
    if (direction !== undefined) {
      save(this.#platform.storage(), tour, { status: 'active', index });
      this.#platform.emit({
        type: 'step',
        tour: tour.id,
        step: step.id,
        index,
      });
    }
    const advance = step.advance;
    if (typeof advance === 'function') this.#watch(advance, index, signal);
    if (step.target) this.#follow(step.target, index, signal);
  }

  /**
   * Keeps the highlight on its target while the step is shown. Layout can move
   * after it settles: a native header inset arriving late, a sheet finishing
   * its slide, data loading above the target. Also picks up a late target.
   */
  async #follow(
    target: string,
    index: number,
    signal: AbortSignal,
    interval = FOLLOW
  ): Promise<void> {
    await this.#platform.wait(interval);
    if (signal.aborted) return;
    const rect = await this.#platform.probe(target);
    const phase = this.#phase;
    if (signal.aborted || phase.status !== 'shown' || phase.index !== index)
      return;
    const moved = rect !== null && (!phase.rect || !same(rect, phase.rect));
    if (moved) this.#set({ ...phase, rect });
    return this.#follow(
      target,
      index,
      signal,
      moved ? FOLLOW : Math.min(interval * 2, FOLLOW_MAX)
    );
  }

  /**
   * Waits until the target's rect is the same on two frames in a row, which
   * covers screen transitions and sheets of any duration. Scrolls it into view
   * once if needed. On timeout, settles for the last rect seen, if any.
   */
  async #locate(
    target: string,
    probe: () => Promise<Rect | null>,
    signal: AbortSignal,
    deadline: number,
    previous: Rect | null,
    revealed: boolean
  ): Promise<Rect | null> {
    const rect = await probe();
    if (signal.aborted || this.#platform.now() >= deadline) return rect;
    if (rect && previous && same(rect, previous)) {
      if (revealed || this.#platform.visible(rect)) return rect;
      const scrolled = await this.#platform.reveal(target);
      if (!scrolled) return rect;
      await this.#platform.frame();
      return this.#locate(target, probe, signal, deadline, null, true);
    }
    await this.#platform.frame();
    return this.#locate(target, probe, signal, deadline, rect, revealed);
  }

  #diagnose(event: ShowOffDiagnostic): void {
    try {
      Promise.resolve(this.#platform.diagnostics?.()?.(event)).catch(() => {});
    } catch {
      // A diagnostic callback must not affect the tour.
    }
  }

  async #until(
    check: () => boolean,
    signal: AbortSignal,
    timeout = TIMEOUT
  ): Promise<boolean> {
    const deadline = this.#platform.now() + timeout;
    while (!signal.aborted && this.#platform.now() < deadline) {
      if (check()) return true;
      await this.#platform.frame();
    }
    return check();
  }

  async #watch(
    check: () => boolean,
    index: number,
    signal: AbortSignal
  ): Promise<void> {
    while (!signal.aborted) {
      await this.#platform.wait(POLL);
      if (signal.aborted) return;
      if (check()) {
        this.advanceFrom(index);
        return;
      }
    }
  }

  /**
   * Navigation changed while a step is shown. A press step treats leaving its
   * screen as the press; any other step waits for its screen to come back.
   */
  #navigated = (): void => {
    const phase = this.#phase;
    if (phase.status !== 'shown') return;
    const step = stepAt(phase.tour, phase.index);
    const navigation = this.#platform.navigation();
    if (!step.screen || !navigation || navigation.focused(step.screen)) return;
    if (step.advance === 'press') {
      this.advanceFrom(phase.index);
      return;
    }
    this.#show(phase, this.#begin());
  };

  #begin(): AbortSignal {
    this.#controller?.abort();
    this.#controller = new AbortController();
    return this.#controller.signal;
  }

  #end(reason: EndReason, error?: unknown): void {
    const phase = this.#phase;
    if (phase.status === 'idle') return;
    this.#controller?.abort();
    this.#controller = null;
    this.#unsubscribe?.();
    this.#unsubscribe = null;
    this.#set(IDLE);
    const tour = phase.tour;
    const step = stepAt(tour, phase.index);
    if (reason === 'complete' || reason === 'skip') {
      save(this.#platform.storage(), tour, {
        status: reason,
        index: phase.index,
      });
    }
    const base = {
      type: 'end',
      tour: tour.id,
      step: step.id,
      index: phase.index,
    } as const;
    this.#platform.emit(
      reason === 'error' ? { ...base, reason, error } : { ...base, reason }
    );
  }

  #set(phase: Phase): void {
    this.#phase = phase;
    this.#listeners.forEach((listener) => listener());
  }
}

function eligibleIndices(tour: Tour): number[] {
  const indices: number[] = [];
  tour.steps.forEach((step, index) => {
    if (!step.when || step.when()) indices.push(index);
  });
  return indices;
}

function stepAt(tour: Tour, index: number): Step {
  const step = tour.steps[index];
  if (!step)
    throw new Error(`[show-off] Tour "${tour.id}" has no step ${index}`);
  return step;
}
