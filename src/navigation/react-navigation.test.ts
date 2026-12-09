import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import {
  reactNavigation,
  type NavigationContainerRefLike,
} from './react-navigation';

const root = {
  index: 1,
  routeNames: ['Tabs', 'Details', 'Sheet'],
  routes: [
    {
      name: 'Tabs',
      state: {
        index: 0,
        routeNames: ['Home', 'Profile'],
        routes: [
          { name: 'Home' },
          {
            name: 'Profile',
            state: {
              index: 0,
              routeNames: ['Account', 'Privacy'],
              routes: [{ name: 'Account' }],
            },
          },
        ],
      },
    },
    { name: 'Details' },
  ],
};

function setup(ready = true) {
  const calls: unknown[][] = [];
  const listeners: (() => void)[] = [];
  const ref: NavigationContainerRefLike = {
    isReady: () => ready,
    getRootState: () => root,
    navigate: (...args: never[]) => {
      calls.push(args);
    },
    addListener: (_type, listener) => {
      listeners.push(listener);
      return () => {};
    },
  };
  return { navigation: reactNavigation(ref), calls, listeners };
}

function container(name: string, log: string[]): NavigationContainerRefLike {
  return {
    isReady: () => true,
    getRootState: () => root,
    navigate: () => log.push(`${name}:navigate`),
    addListener: (_type, listener) => {
      log.push(`${name}:on`);
      const wrapped = () => listener();
      wiring.set(name, wrapped);
      return () => {
        log.push(`${name}:off`);
        wiring.delete(name);
      };
    },
  };
}

const wiring = new Map<string, () => void>();

describe('reactNavigation', () => {
  it('navigates to a root screen directly', () => {
    const { navigation, calls } = setup();
    navigation.navigate('Details');
    expect(calls).toEqual([['Details', undefined, { pop: true }]]);
  });

  it('nests a navigate call for a screen inside mounted navigators', () => {
    const { navigation, calls } = setup();
    navigation.navigate({ name: 'Privacy', params: { from: 'tour' } });
    expect(calls).toEqual([
      [
        'Tabs',
        {
          screen: 'Profile',
          params: { screen: 'Privacy', params: { from: 'tour' } },
        },
        { pop: true },
      ],
    ]);
  });

  it('falls back to a plain navigate for a screen in an unmounted navigator', () => {
    const { navigation, calls } = setup();
    navigation.navigate('Checkout');
    expect(calls).toEqual([['Checkout', undefined, { pop: true }]]);
  });

  it('treats every route on the focused path as focused', () => {
    const { navigation } = setup();
    expect(navigation.focused('Details')).toBe(true);
    expect(navigation.focused('Home')).toBe(false);
  });

  it('does nothing before the container is ready', () => {
    const { navigation, calls } = setup(false);
    expect(navigation.ready?.()).toBe(false);
    navigation.navigate('Details');
    expect(calls).toEqual([]);
    expect(navigation.focused('Details')).toBe(false);
  });

  it('accepts a typed React Navigation ref', () => {
    // Compile-time check: a typed v7 container ref fits the structural type.
    const typed = setup as unknown as NavigationContainerRefWithCurrent<{
      Home: undefined;
    }>;
    const accepted: NavigationContainerRefLike = typed;
    expect(accepted).toBe(typed);
  });

  it('subscribes to state changes', () => {
    const { navigation, listeners } = setup();
    const listener = jest.fn();
    navigation.subscribe(listener);
    listeners.forEach((item) => item());
    expect(listener).toHaveBeenCalledTimes(1);
  });

  describe('with a ref object', () => {
    afterEach(() => wiring.clear());

    it('waits for a container that mounts later', () => {
      const log: string[] = [];
      const ref: { current: NavigationContainerRefLike | null } = {
        current: null,
      };
      const navigation = reactNavigation(ref);
      expect(navigation.focused('Details')).toBe(false);
      navigation.navigate('Details');
      ref.current = container('a', log);
      navigation.navigate('Details');
      expect(log).toEqual(['a:navigate']);
    });

    it('moves its state listener to a remounted container', () => {
      const log: string[] = [];
      const ref = { current: container('a', log) };
      const navigation = reactNavigation(ref);
      const listener = jest.fn();
      const unsubscribe = navigation.subscribe(listener);
      ref.current = container('b', log);
      expect(navigation.focused('Details')).toBe(true);
      wiring.get('b')?.();
      expect(listener).toHaveBeenCalledTimes(1);
      unsubscribe();
      expect(log).toEqual(['a:on', 'a:off', 'b:on', 'b:off']);
    });

    it('wires one listener per container, however many subscribe', () => {
      const log: string[] = [];
      const navigation = reactNavigation({ current: container('a', log) });
      const first = navigation.subscribe(() => {});
      const second = navigation.subscribe(() => {});
      first();
      second();
      expect(log).toEqual(['a:on', 'a:off']);
    });
  });
});
