import type { Screen, WalkaboutNavigation } from '../types';

type State = {
  index?: number;
  routeNames?: readonly string[];
  routes: readonly Route[];
};
type Route = { name: string; state?: State | undefined };
type Navigate = (
  name: string,
  params?: object,
  options?: { pop: boolean }
) => void;

/**
 * The parts of a React Navigation container ref (v6 or v7) the adapter uses.
 * Structural, so the core never imports React Navigation.
 */
export type NavigationContainerRefLike = {
  isReady(): boolean;
  getRootState(): State | undefined;
  navigate(...args: never[]): void;
  addListener(type: 'state', listener: () => void): () => void;
};

/** A container ref, or a ref object holding one (`createRef`, `useRef`). */
export type NavigationRef =
  | NavigationContainerRefLike
  | { readonly current: NavigationContainerRefLike | null };

/**
 * Connects a tour to React Navigation 6 or 7. Name the screen a step is on;
 * nested screens are found in mounted navigators, so `'Settings'` works
 * whether it sits in a tab, a stack or both.
 *
 * With a ref object, the container is read on every call, so a container
 * that mounts late or remounts (for example on a `key` change) keeps working.
 */
export function reactNavigation(ref: NavigationRef): WalkaboutNavigation {
  const listeners = new Set<() => void>();
  const attached: {
    container: NavigationContainerRefLike | null;
    off: (() => void) | null;
  } = { container: null, off: null };

  const notify = () => listeners.forEach((listener) => listener());

  /** The ready container, after moving the state listener onto it if it changed. */
  const current = (): NavigationContainerRefLike | null => {
    const container = 'isReady' in ref ? ref : ref.current;
    const unwired = attached.off === null && listeners.size > 0;
    if (container !== attached.container || unwired) {
      attached.off?.();
      attached.container = container;
      attached.off =
        container && listeners.size > 0
          ? container.addListener('state', notify)
          : null;
    }
    return container?.isReady() ? container : null;
  };

  return {
    navigate(screen) {
      const container = current();
      if (!container) return;
      const name = nameOf(screen);
      const params = typeof screen === 'string' ? undefined : screen.params;
      const chain = [...(find(container.getRootState(), name) ?? []), name];
      const [root, ...rest] = chain;
      if (!root) return;
      // `pop` makes v7 go back to a screen already in a stack, as v6 always does.
      (container.navigate as Navigate)(root, nest(rest, params), {
        pop: true,
      });
    },
    focused(screen) {
      const container = current();
      return (
        container !== null &&
        focusedPath(container.getRootState()).includes(nameOf(screen))
      );
    },
    ready() {
      return current() !== null;
    },
    subscribe(listener) {
      listeners.add(listener);
      current();
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        attached.off?.();
        attached.off = null;
      };
    },
  };
}

function nameOf(screen: Screen): string {
  return typeof screen === 'string' ? screen : screen.name;
}

/** Route names leading to the navigator that declares `name`, focused branch first. */
function find(state: State | undefined, name: string): string[] | null {
  if (!state) return null;
  if (state.routeNames?.includes(name)) return [];
  const focused = state.routes[state.index ?? 0];
  const routes = focused
    ? [focused, ...state.routes.filter((route) => route !== focused)]
    : state.routes;
  for (const route of routes) {
    const path = find(route.state, name);
    if (path) return [route.name, ...path];
  }
  return null;
}

function nest(
  names: readonly string[],
  params: object | undefined
): object | undefined {
  const [first, ...rest] = names;
  return first ? { screen: first, params: nest(rest, params) } : params;
}

function focusedPath(state: State | undefined): string[] {
  const route = state?.routes[state.index ?? 0];
  return route ? [route.name, ...focusedPath(route.state)] : [];
}
