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
});
