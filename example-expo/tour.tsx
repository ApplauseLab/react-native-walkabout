import {
  createContext,
  useMemo,
  useRef,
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
  defineTour,
  ShowOffProvider,
  type ShowOffStorage,
} from '@applauselab/show-off';
import { useExpoRouterNavigation } from '@applauselab/show-off/expo-router';

export const SheetContext =
  createContext<RefObject<BottomSheetModal | null> | null>(null);

const storage: ShowOffStorage = {
  get: (key) => Storage.getItem(key),
  set: (key, value) => Storage.setItem(key, value),
};

export function TourProvider({ children }: { children: ReactNode }) {
  const navigation = useExpoRouterNavigation();
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheetModal>(null);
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
    ],
    []
  );

  return (
    <SheetContext.Provider value={sheet}>
      <ShowOffProvider
        tours={tours}
        navigation={navigation}
        storage={storage}
        insets={insets}
        haptics={(kind) => {
          if (kind === 'step') Haptics.selectionAsync().catch(() => {});
        }}
      >
        <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
      </ShowOffProvider>
    </SheetContext.Provider>
  );
}
