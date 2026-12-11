import { renderHook } from '@testing-library/react-native';
import { useExpoRouterNavigation } from './expo-router';

const mockNavigate = jest.fn();
const mockRouter = { navigate: mockNavigate };
const mockRef = { isReady: jest.fn() };
let mockSegments: string[];
let mockParams: Record<string, string | string[]>;

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useNavigationContainerRef: () => mockRef,
  useSegments: () => mockSegments,
  useGlobalSearchParams: () => mockParams,
}));

beforeEach(() => {
  mockNavigate.mockClear();
  mockRef.isReady.mockReturnValue(true);
  mockSegments = ['(tabs)'];
  mockParams = {};
});

it('waits for the root navigator and recognizes the grouped index route', () => {
  mockRef.isReady.mockReturnValue(false);
  const { result } = renderHook(useExpoRouterNavigation);

  expect(result.current.ready?.()).toBe(false);
  expect(result.current.focused('/')).toBe(false);
  result.current.navigate('/feed');
  expect(mockNavigate).not.toHaveBeenCalled();

  mockRef.isReady.mockReturnValue(true);
  expect(result.current.ready?.()).toBe(true);
  expect(result.current.focused('/')).toBe(true);
  expect(result.current.focused('/(tabs)')).toBe(true);
  expect(result.current.focused('/(other)')).toBe(false);
});

it('compares dynamic parameter values and forwards the original href', () => {
  mockSegments = ['(tabs)', 'details', '[id]'];
  mockParams = { id: 'a/b', filter: 'recent' };
  const { result } = renderHook(useExpoRouterNavigation);
  const screen = {
    name: '/(tabs)/details/[id]',
    params: { id: 2, filter: 'all' },
  };

  expect(result.current.focused('/details/a%2Fb')).toBe(true);
  expect(result.current.focused('/details/a/b')).toBe(false);
  expect(result.current.focused(screen)).toBe(false);
  result.current.navigate(screen);
  expect(mockNavigate).toHaveBeenLastCalledWith({
    pathname: screen.name,
    params: screen.params,
  });
  result.current.navigate('/modal?from=tour');
  expect(mockNavigate).toHaveBeenLastCalledWith('/modal?from=tour');
});

it('matches catch-all segments without confusing route groups or query strings', () => {
  mockSegments = ['(tabs)', 'files', '[...parts]'];
  mockParams = { parts: ['(private)', 'hello world'] };
  const { result } = renderHook(useExpoRouterNavigation);

  expect(result.current.focused('/files/%28private%29/hello%20world?q=1')).toBe(
    true
  );
  expect(result.current.focused('/files/(private)/hello%20world')).toBe(false);
  expect(
    result.current.focused({
      name: '/(tabs)/files/[...parts]',
      params: mockParams,
    })
  ).toBe(true);
  result.current.navigate('//outside.example/path');
  result.current.navigate('/files/[...parts]');
  expect(mockNavigate).not.toHaveBeenCalled();
});

it('notifies subscribers after committing focus and preserves adapter identity', () => {
  const { result, rerender } = renderHook(useExpoRouterNavigation);
  const navigation = result.current;
  const listener = jest.fn(() => navigation.focused('/modal'));
  const off = navigation.subscribe(listener);

  mockSegments = ['modal'];
  rerender(undefined);
  expect(listener).toHaveReturnedWith(true);
  expect(result.current).toBe(navigation);

  mockSegments = ['modal'];
  rerender(undefined);
  expect(listener).toHaveBeenCalledTimes(1);

  off();
  mockSegments = ['(tabs)', 'feed'];
  rerender(undefined);
  expect(listener).toHaveBeenCalledTimes(1);
  expect(navigation.focused('/feed')).toBe(true);
});
