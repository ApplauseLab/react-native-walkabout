import { useLayoutEffect, useState } from 'react';
import {
  useGlobalSearchParams,
  useNavigationContainerRef,
  useRouter,
  useSegments,
  type Href,
} from 'expo-router';
import type { Screen, ShowOffNavigation } from '../types';

type Segment = { value: string; group: boolean };

/**
 * Connects tours to Expo Router. Call once in the root layout and pass the
 * result to ShowOffProvider. Use absolute app paths for the steps' screens.
 */
export function useExpoRouterNavigation(): ShowOffNavigation {
  const router = useRouter();
  const ref = useNavigationContainerRef();
  const segments = useSegments();
  const params = useGlobalSearchParams();
  const [adapter] = useState(createAdapter);

  useLayoutEffect(() => {
    adapter.update(
      resolveSegments(segments, params, false),
      () => ref.isReady(),
      (href) => router.navigate(href)
    );
  }, [adapter, params, ref, router, segments]);

  return adapter.navigation;
}

function createAdapter() {
  let route: Segment[] | null = null;
  let isReady = () => false;
  let navigate: (href: Href) => void;
  const listeners = new Set<() => void>();
  const ready = () => isReady();

  const navigation: ShowOffNavigation = {
    navigate(screen) {
      if (ready() && screenSegments(screen) !== null) {
        const href =
          typeof screen === 'string'
            ? screen
            : { pathname: screen.name, params: screen.params };
        // Screen names are supplied by the app. Expo's generated route types
        // cannot describe the routes of an app consuming this package.
        navigate(href as Href);
      }
    },
    focused(screen) {
      const expected = screenSegments(screen);
      return (
        ready() &&
        route !== null &&
        expected !== null &&
        matchesRoute(route, expected)
      );
    },
    ready,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };

  return {
    navigation,
    update(
      next: Segment[] | null,
      getReady: () => boolean,
      go: (href: Href) => void
    ) {
      isReady = getReady;
      navigate = go;
      const changed =
        route === null || next === null
          ? route !== next
          : route.length !== next.length ||
            route.some((segment, i) => !sameSegment(segment, next[i]));
      route = next;
      if (changed) listeners.forEach((listen) => listen());
    },
  };
}

function screenSegments(screen: Screen): Segment[] | null {
  const name = typeof screen === 'string' ? screen : screen.name;
  const pathname = name.split(/[?#]/, 1)[0] ?? '';
  if (!pathname.startsWith('/') || pathname.startsWith('//')) return null;
  const params = typeof screen === 'string' ? undefined : screen.params;
  return resolveSegments(pathname.split('/').filter(Boolean), params, true);
}

function resolveSegments(
  segments: readonly string[],
  params: object | undefined,
  decode: boolean
): Segment[] | null {
  const values = (params ?? {}) as Record<string, unknown>;
  const route: Segment[] = [];
  for (const segment of segments) {
    const dynamic = /^\[(\.\.\.)?([^\]]+)\]$/.exec(segment);
    if (dynamic?.[2]) {
      const key = dynamic[2];
      const value = Object.hasOwn(values, key) ? values[key] : undefined;
      const parts = dynamic[1] && Array.isArray(value) ? value : [value];
      if (parts.length === 0) return null;
      for (const part of parts) {
        if (typeof part !== 'string' && typeof part !== 'number') return null;
        if (part === '') return null;
        route.push({ value: String(part), group: false });
      }
    } else {
      const group = segment.startsWith('(') && segment.endsWith(')');
      try {
        const value = decode ? decodeURIComponent(segment) : segment;
        route.push({ value, group });
      } catch {
        return null;
      }
    }
  }
  return route;
}

function sameSegment(segment: Segment, other: Segment | undefined): boolean {
  return other?.value === segment.value && other.group === segment.group;
}

/** Unqualified hrefs may omit groups; qualified hrefs must be in that branch. */
function matchesRoute(route: Segment[], expected: Segment[]): boolean {
  let index = 0;
  for (const segment of route) {
    if (sameSegment(segment, expected[index])) index++;
    else if (!segment.group) return false;
  }
  return index === expected.length;
}
