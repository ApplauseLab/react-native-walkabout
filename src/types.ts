import type { ComponentType } from 'react';

/** A rectangle in the coordinates of the layer the tour is drawn in. */
export type Rect = { x: number; y: number; width: number; height: number };

/**
 * A screen to show a step on. The navigation adapter receives it untouched, so
 * its meaning (a route name, a path) is up to the adapter.
 */
export type Screen = string | { name: string; params?: object };

/** One stop of a tour. */
export type Step = {
  /** Unique within the tour. Used in events and saved progress. */
  id: string;
  /** Whether this step applies. Checked before navigation, including on resume. */
  when?: () => boolean;
  /** Id passed to `useShowOffTarget`. Leave it out for a centred step. */
  target?: string;
  /**
   * Skip this step when its target does not appear within a second, instead
   * of showing it centred. For controls only some users have.
   */
  optional?: boolean;
  /** Screen the step is on. The tour navigates there before showing it. */
  screen?: Screen;
  title: string;
  body?: string;
  /** Side of the target the tooltip prefers. Defaults to `'auto'`. */
  placement?: 'top' | 'bottom' | 'auto';
  /** Shape of the highlight. Defaults to `'rounded'`. */
  shape?: 'rounded' | 'circle' | 'pill';
  /**
   * How the step moves on. `'button'` (default) shows Next. `'press'` lets the
   * user press the highlighted control. A function is checked every 100 ms
   * and moves on when it returns true.
   */
  advance?: 'button' | 'press' | (() => boolean);
  /**
   * A main button that ends the tour as completed and then runs `onPress`,
   * for example to open the next feature or start another tour.
   */
  action?: { label: string; onPress(): void };
  /**
   * Runs once the step's screen is focused and before its target is looked
   * up, for example to open a sheet. The signal is aborted when the tour moves
   * elsewhere first. A rejection ends the tour.
   */
  before?: (signal: AbortSignal) => void | Promise<void>;
};

/** A tour. Raise `version` when its steps change so saved progress resets. */
export type Tour = { id: string; version: number; steps: readonly Step[] };

/**
 * Why a tour ended. `stop` and `error` keep saved progress, so the next
 * `start` resumes; `complete` and `skip` mark the tour as done.
 */
export type EndReason = 'complete' | 'skip' | 'stop' | 'error';

/** Fields every event has: the tour, and the step it is on. */
export type ShowOffEventBase = { tour: string; step: string; index: number };

/** Everything a tour reports, for analytics. */
export type ShowOffEvent = ShowOffEventBase &
  (
    | { type: 'start'; resumed: boolean }
    | { type: 'step' }
    | { type: 'missing' }
    | { type: 'action' }
    | { type: 'end'; reason: Exclude<EndReason, 'error'> }
    | { type: 'end'; reason: 'error'; error: unknown }
  );

/** An expired wait, reported separately from tour lifecycle events. */
export type ShowOffDiagnostic = ShowOffEventBase & {
  elapsedMs: number;
} & (
    | { reason: 'navigation-not-ready' | 'screen-not-focused' }
    | {
        reason: 'target-not-registered' | 'target-not-measurable';
        target: string;
      }
  );

/** Where progress is saved. Sync or async, e.g. MMKV, AsyncStorage or a server. */
export type ShowOffStorage = {
  get(
    key: string
  ): string | null | undefined | Promise<string | null | undefined>;
  set(key: string, value: string): void | Promise<void>;
};

/** The three things a tour needs from a navigation library. */
export type ShowOffNavigation = {
  navigate(screen: Screen): void;
  focused(screen: Screen): boolean;
  /** Calls the listener whenever navigation state changes. Returns unsubscribe. */
  subscribe(listener: () => void): () => void;
  /**
   * Whether navigation can navigate yet. A step waits up to 30 seconds for it
   * before its own 4 second wait for the screen starts.
   */
  ready?(): boolean;
};

/** Props of a tooltip component, built-in or custom. */
export type TooltipProps = {
  step: Step;
  /** Zero-based position among eligible steps. */
  index: number;
  /** Number of eligible steps. Optional targets still count until measured. */
  count: number;
  next(): void;
  back(): void;
  skip(): void;
  /** Runs the step's `action`. */
  act(): void;
};

/** Colours and sizes of the built-in overlay and tooltip. */
export type ShowOffTheme = {
  backdrop: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  /** Corner radius of the tooltip. */
  radius: number;
  /** Corner radius of a `'rounded'` highlight. */
  spotlightRadius: number;
  /** Space between a target and the edge of its highlight. */
  spotlightPadding: number;
  /**
   * Colour of a thin outline around the highlight. Off by default; useful
   * when the target is as dark as the backdrop.
   */
  ring?: string;
  /**
   * Font families of the built-in tooltip. Without one, the system font is
   * used with a semibold weight for the title and buttons. With one, it is
   * used as given, so name the bold face itself where the platform needs it
   * (Android: one family name per font file).
   */
  fonts?: ShowOffFonts;
};

/** Font families for the tooltip's title, body (also progress) and buttons. */
export type ShowOffFonts = { title?: string; body?: string; button?: string };

/** Texts of the built-in tooltip. */
export type ShowOffLabels = {
  next: string;
  done: string;
  back: string;
  skip: string;
  progress(index: number, count: number): string;
};

export type ShowOffTooltip = ComponentType<TooltipProps>;

/** Props of a button in the built-in tooltip. */
export type ShowOffButtonProps = {
  /** Which button it is. `'next'` is also the last step's Done. */
  role: 'next' | 'back' | 'skip' | 'action';
  /** Next and the step's action are primary; Back and Skip are secondary. */
  variant: 'primary' | 'secondary';
  label: string;
  onPress(): void;
  testID: string;
};

/** Draws the built-in tooltip's buttons, for example with the app's own. */
export type ShowOffButton = ComponentType<ShowOffButtonProps>;

/**
 * How the overlay moves. Durations are in milliseconds; 0 turns that part off.
 * Reanimated makes every animation instant when the system asks for reduced
 * motion.
 */
export type ShowOffMotion = {
  /** The highlight moving to the next target. */
  move: number;
  /** The tooltip and backdrop appearing. */
  enter: number;
  /** The tooltip and backdrop leaving. */
  exit: number;
  /** Distance, in points, the tooltip slides in from the target's side. */
  offset: number;
  /** Scale the tooltip grows from and shrinks to. */
  scale: number;
};

/**
 * Moments that call `haptics`: a step is shown, the tour is completed, or it
 * is skipped.
 */
export type ShowOffHaptic = 'step' | 'complete' | 'skip';

/** Areas the tooltip must stay clear of, such as the notch and home indicator. */
export type ShowOffInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};
