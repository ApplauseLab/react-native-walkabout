import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { BackHandler, Dimensions } from 'react-native';
import { CoreContext, LookContext, type Core, type Look } from './context';
import { Engine } from './engine/engine';
import { bounds, inside } from './geometry/geometry';
import { Hosts } from './hosts/hosts';
import { Surface } from './hosts/Surface';
import { Tooltip } from './overlay/Tooltip';
import { Targets } from './targets/targets';
import type {
  Tour,
  ShowOffButton,
  ShowOffDiagnostic,
  ShowOffEvent,
  ShowOffHaptic,
  ShowOffInsets,
  ShowOffLabels,
  ShowOffMotion,
  ShowOffNavigation,
  ShowOffStorage,
  ShowOffTheme,
  ShowOffTooltip,
} from './types';

export type ShowOffProviderProps = {
  tours: readonly Tour[];
  children: ReactNode;
  /** Lets steps live on other screens, e.g. `reactNavigation(navigationRef)`. */
  navigation?: ShowOffNavigation;
  /** Saves progress so tours resume and `once` works across launches. */
  storage?: ShowOffStorage;
  onEvent?: (event: ShowOffEvent) => void;
  /** Receives expired waits for navigation and targets. Off by default. */
  onDiagnostic?: (event: ShowOffDiagnostic) => void;
  theme?: Partial<ShowOffTheme>;
  labels?: Partial<ShowOffLabels>;
  /** Replaces the built-in tooltip. */
  tooltip?: ShowOffTooltip;
  /** Draws the built-in tooltip's buttons, for example with the app's own. */
  button?: ShowOffButton;
  /**
   * `true` (default) animates the highlight and tooltip, `false` turns all
   * motion off, and an object changes parts of it.
   */
  motion?: boolean | Partial<ShowOffMotion>;
  /**
   * Called when a step is shown and when the tour is completed or skipped, to
   * play haptic feedback with the library of your choice. Leave out for none.
   */
  haptics?: (kind: ShowOffHaptic) => void;
  /** Usually the safe-area insets, so tooltips avoid the notch and home indicator. */
  insets?: Partial<ShowOffInsets>;
};

const THEME: ShowOffTheme = {
  backdrop: 'rgba(0, 0, 0, 0.6)',
  surface: '#FFFFFF',
  text: '#111827',
  muted: '#4B5563',
  accent: '#2563EB',
  onAccent: '#FFFFFF',
  radius: 16,
  spotlightRadius: 12,
  spotlightPadding: 6,
};

const LABELS: ShowOffLabels = {
  next: 'Next',
  done: 'Done',
  back: 'Back',
  skip: 'Skip',
  progress: (index, count) => `${index + 1} of ${count}`,
};

const MOTION: ShowOffMotion = {
  move: 280,
  enter: 260,
  exit: 160,
  offset: 8,
  scale: 0.96,
};

const STILL: ShowOffMotion = {
  move: 0,
  enter: 0,
  exit: 0,
  offset: 0,
  scale: 1,
};

const NO_INSETS: ShowOffInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Runs tours. Wrap the app once, inside the navigation container. */
export function ShowOffProvider(props: ShowOffProviderProps) {
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });

  const [core] = useState<Core>(() => {
    const targets = new Targets();
    const hosts = new Hosts();
    const engine = new Engine(() => latest.current.tours, {
      frame: () =>
        new Promise((resolve) => requestAnimationFrame(() => resolve())),
      wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      now: () => Date.now(),
      probe: async (id) => {
        const [rect, layer] = await Promise.all([
          targets.measure(id),
          hosts.measure(),
        ]);
        if (!rect || !layer) return rect;
        return {
          ...rect,
          x: rect.x - layer.origin.x,
          y: rect.y - layer.origin.y,
        };
      },
      visible: (rect) => {
        const layer = hosts.active();
        const insets = { ...NO_INSETS, ...latest.current.insets };
        return !layer || inside(rect, bounds(layer.size, insets));
      },
      reveal: (id) => targets.reveal(id),
      registered: (id) => targets.has(id),
      diagnostics: () => latest.current.onDiagnostic,
      navigation: () => latest.current.navigation,
      storage: () => latest.current.storage,
      emit: (event) => {
        const kind = haptic(event);
        if (kind) latest.current.haptics?.(kind);
        latest.current.onEvent?.(event);
      },
    });
    return { engine, targets, hosts };
  });

  useEffect(() => {
    const engine = core.engine;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      const phase = engine.getSnapshot();
      if (phase.status === 'idle') return false;
      if (phase.index === 0) engine.skip();
      if (phase.index > 0) engine.back();
      return true;
    });
    const resize = Dimensions.addEventListener('change', engine.refresh);
    return () => {
      back.remove();
      resize.remove();
      engine.dispose();
    };
  }, [core]);

  const { theme, labels, tooltip, button, insets, motion = true } = props;
  const look = useMemo<Look>(
    () => ({
      theme: { ...THEME, ...theme },
      labels: { ...LABELS, ...labels },
      tooltip: tooltip ?? Tooltip,
      button,
      insets: { ...NO_INSETS, ...insets },
      motion:
        typeof motion === 'boolean'
          ? motion
            ? MOTION
            : STILL
          : { ...MOTION, ...motion },
    }),
    [theme, labels, tooltip, button, insets, motion]
  );

  return (
    <CoreContext.Provider value={core}>
      <LookContext.Provider value={look}>
        <Surface root>{props.children}</Surface>
      </LookContext.Provider>
    </CoreContext.Provider>
  );
}

/** The haptic an event plays, if any. Stopping is not something the user did. */
function haptic(event: ShowOffEvent): ShowOffHaptic | null {
  if (event.type === 'step') return 'step';
  if (event.type !== 'end') return null;
  if (event.reason === 'complete' || event.reason === 'skip')
    return event.reason;
  return null;
}
