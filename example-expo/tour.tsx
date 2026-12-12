import {
  createContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BottomSheetModalProvider,
  type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import * as Haptics from 'expo-haptics';
import Storage from 'expo-sqlite/kv-store';
import {
  createShowOffReporter,
  defineTour,
  ShowOffProvider,
  type ShowOffStorage,
  type ShowOffTelemetry,
} from '@applauselab/show-off';
import { useExpoRouterNavigation } from '@applauselab/show-off/expo-router';

export const SheetContext =
  createContext<RefObject<BottomSheetModal | null> | null>(null);

export type DemoRole = 'admin' | 'member';
export const RoleContext = createContext<RefObject<DemoRole> | null>(null);

type Entry = { id: number; event: ShowOffTelemetry };
export const TelemetryContext = createContext<readonly Entry[]>([]);

const diagnosticTour = defineTour({
  id: 'diagnostic-demo',
  version: 1,
  steps: [
    {
      id: 'missing',
      target: 'intentionally-missing',
      title: 'The target is missing',
      body: 'Tap Done, then open Tour events to see why the highlight was missing.',
    },
  ],
});

const storage: ShowOffStorage = {
  get: (key) => Storage.getItem(key),
  set: (key, value) => Storage.setItem(key, value),
};

export function TourProvider({ children }: { children: ReactNode }) {
  const navigation = useExpoRouterNavigation();
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheetModal>(null);
  const role = useRef<DemoRole>('member');
  const [events, setEvents] = useState<Entry[]>([]);
  const sequence = useRef(0);
  const report = useMemo(
    () =>
      createShowOffReporter((event) => {
        const id = ++sequence.current;
        setEvents((previous) => [{ id, event }, ...previous].slice(0, 50));
      }),
    []
  );
  const tours = useMemo(
    () => [
      defineTour({
        id: 'welcome',
        version: 1,
        steps: [
          {
            id: 'home',
            screen: '/(tabs)',
            target: 'home-card',
            title: 'Welcome to Show-Off',
          },
          {
            id: 'feed',
            screen: '/feed',
            target: 'feed-card',
            title: 'Another tab',
          },
          {
            id: 'details',
            screen: { name: '/details/[id]', params: { id: '42' } },
            target: 'details-card',
            title: 'A dynamic route',
          },
          {
            id: 'sheet',
            screen: '/(tabs)',
            target: 'sheet-card',
            title: 'Inside a bottom sheet',
            before: () => sheet.current?.present(),
          },
          {
            id: 'modal',
            screen: '/modal',
            target: 'modal-card',
            title: 'Inside a native modal',
            before: () => sheet.current?.dismiss(),
          },
        ],
      }),
      diagnosticTour,
      defineTour({
        id: 'roles',
        version: 1,
        steps: [
          {
            id: 'intro',
            screen: '/(tabs)',
            title: 'Welcome to your workspace',
            body: 'This tour adapts to your workspace role.',
          },
          {
            id: 'invite',
            screen: '/invite',
            title: 'Invite a teammate',
            target: 'invite-card',
            when: () => role.current === 'admin',
          },
        ],
      }),
    ],
    []
  );

  return (
    <SheetContext.Provider value={sheet}>
      <TelemetryContext.Provider value={events}>
        <ShowOffProvider
          tours={tours}
          navigation={navigation}
          storage={storage}
          insets={insets}
          onEvent={report}
          onDiagnostic={report}
          haptics={(kind) => {
            if (kind === 'step') Haptics.selectionAsync().catch(() => {});
          }}
        >
          <RoleContext.Provider value={role}>
            <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
          </RoleContext.Provider>
        </ShowOffProvider>
      </TelemetryContext.Provider>
    </SheetContext.Provider>
  );
}
