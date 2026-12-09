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

/**
 * Connects a tour to React Navigation 6 or 7. Name the screen a step is on;
 * nested screens are found in mounted navigators, so `'Settings'` works
 * whether it sits in a tab, a stack or both.
 */
export function reactNavigation(
  ref: NavigationContainerRefLike
): WalkaboutNavigation {
  return {
    navigate(screen) {
      if (!ref.isReady()) return;
      const name = nameOf(screen);
      const params = typeof screen === 'string' ? undefined : screen.params;
      const chain = [...(find(ref.getRootState(), name) ?? []), name];
      const [root, ...rest] = chain;
      if (!root) return;
      // `pop` makes v7 go back to a screen already in a stack, as v6 always does.
      (ref.navigate as Navigate)(root, nest(rest, params), { pop: true });
    },
    focused(screen) {
      return (
        ref.isReady() &&
        focusedPath(ref.getRootState()).includes(nameOf(screen))
      );
    },
    subscribe(listener) {
      return ref.addListener('state', listener);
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
