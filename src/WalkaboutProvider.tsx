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
  WalkaboutButton,
  WalkaboutEvent,
  WalkaboutHaptic,
  WalkaboutInsets,
  WalkaboutLabels,
  WalkaboutMotion,
  WalkaboutNavigation,
  WalkaboutStorage,
  WalkaboutTheme,
  WalkaboutTooltip,
} from './types';

export type WalkaboutProviderProps = {
  tours: readonly Tour[];
  children: ReactNode;
  /** Lets steps live on other screens, e.g. `reactNavigation(navigationRef)`. */
  navigation?: WalkaboutNavigation;
  /** Saves progress so tours resume and `once` works across launches. */
  storage?: WalkaboutStorage;
  onEvent?: (event: WalkaboutEvent) => void;
  theme?: Partial<WalkaboutTheme>;
  labels?: Partial<WalkaboutLabels>;
  /** Replaces the built-in tooltip. */
  tooltip?: WalkaboutTooltip;
  /** Draws the built-in tooltip's buttons, for example with the app's own. */
  button?: WalkaboutButton;
  /**
   * `true` (default) animates the highlight and tooltip, `false` turns all
   * motion off, and an object changes parts of it.
   */
  motion?: boolean | Partial<WalkaboutMotion>;
  /**
   * Called when a step is shown and when the tour is completed or skipped, to
   * play haptic feedback with the library of your choice. Leave out for none.
   */
  haptics?: (kind: WalkaboutHaptic) => void;
  /** Usually the safe-area insets, so tooltips avoid the notch and home indicator. */
  insets?: Partial<WalkaboutInsets>;
};

const THEME: WalkaboutTheme = {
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

const LABELS: WalkaboutLabels = {
  next: 'Next',
  done: 'Done',
  back: 'Back',
  skip: 'Skip',
  progress: (index, count) => `${index + 1} of ${count}`,
};

const MOTION: WalkaboutMotion = {
  move: 280,
  enter: 260,
  exit: 160,
  offset: 8,
  scale: 0.96,
};

const STILL: WalkaboutMotion = {
  move: 0,
  enter: 0,
  exit: 0,
  offset: 0,
  scale: 1,
};

const NO_INSETS: WalkaboutInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** Runs tours. Wrap the app once, inside the navigation container. */
export function WalkaboutProvider(props: WalkaboutProviderProps) {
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
function haptic(event: WalkaboutEvent): WalkaboutHaptic | null {
  if (event.type === 'step') return 'step';
  if (event.type !== 'end') return null;
  if (event.reason === 'complete' || event.reason === 'skip')
    return event.reason;
  return null;
}
