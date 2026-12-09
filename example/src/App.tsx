import { useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  BottomSheetModalProvider,
  type BottomSheetModal,
} from '@gorhom/bottom-sheet';
import {
  WalkaboutProvider,
  defineTour,
  type WalkaboutStorage,
} from 'react-native-walkabout';
import { reactNavigation } from 'react-native-walkabout/react-navigation';
import { HomeScreen } from './screens/HomeScreen';
import { FeedScreen } from './screens/FeedScreen';
import { DetailsScreen } from './screens/DetailsScreen';
import { ModalScreen } from './screens/ModalScreen';
import { SheetContext } from './screens/Sheet';

export type RootStack = {
  Tabs: undefined;
  Details: undefined;
  Modal: undefined;
};

const Stack = createNativeStackNavigator<RootStack>();
const Tabs = createBottomTabNavigator();
const navigationRef = createNavigationContainerRef<RootStack>();
const navigation = reactNavigation(navigationRef);

/** In memory, so every launch starts fresh. Use MMKV or AsyncStorage in an app. */
const memory = new Map<string, string>();
const storage: WalkaboutStorage = {
  get: (key) => memory.get(key),
  set: (key, value) => {
    memory.set(key, value);
  },
};

function TabsScreen() {
  return (
    <Tabs.Navigator>
      <Tabs.Screen name="Home" component={HomeScreen} />
      <Tabs.Screen name="Feed" component={FeedScreen} />
    </Tabs.Navigator>
  );
}

function Tour({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheetModal>(null);
  const tours = useMemo(
    () => [
      defineTour({
        id: 'welcome',
        version: 1,
        steps: [
          {
            id: 'hello',
            screen: 'Home',
            title: 'Welcome to Walkabout',
            body: 'This tour crosses tabs, a stack, a bottom sheet and a native modal.',
          },
          {
            id: 'create',
            screen: 'Home',
            target: 'create',
            shape: 'circle',
            title: 'Create',
            body: 'A round highlight for a round button.',
          },
          {
            id: 'row',
            screen: 'Feed',
            target: 'row-18',
            title: 'Far down a list',
            body: 'The tour switched tabs and scrolled this row into view.',
          },
          {
            id: 'open',
            screen: 'Home',
            target: 'open-details',
            shape: 'pill',
            advance: 'press',
            title: 'Your turn',
            body: 'Press the button to open the details screen.',
          },
          {
            id: 'details',
            screen: 'Details',
            target: 'details-card',
            title: 'A pushed screen',
            body: 'Back from here returns to the Home tab.',
          },
          {
            id: 'sheet',
            screen: 'Home',
            target: 'sheet-action',
            title: 'Inside a bottom sheet',
            body: 'The step opened the sheet before highlighting it.',
            before: () => sheet.current?.present(),
          },
          {
            id: 'modal',
            screen: 'Modal',
            target: 'modal-action',
            title: 'Inside a native modal',
            body: 'WalkaboutHost draws the tour above the modal.',
            before: () => sheet.current?.dismiss(),
          },
          {
            id: 'done',
            screen: 'Home',
            title: 'That is the tour',
            body: 'Replay it any time from the Home tab.',
          },
        ],
      }),
    ],
    []
  );

  return (
    <SheetContext.Provider value={sheet}>
      <WalkaboutProvider
        tours={tours}
        navigation={navigation}
        storage={storage}
        insets={insets}
        onEvent={(event) => console.log('[walkabout]', event)}
      >
        <BottomSheetModalProvider>{children}</BottomSheetModalProvider>
      </WalkaboutProvider>
    </SheetContext.Provider>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <NavigationContainer ref={navigationRef}>
          <Tour>
            <Stack.Navigator>
              <Stack.Screen
                name="Tabs"
                component={TabsScreen}
                options={{ headerShown: false }}
              />
              <Stack.Screen name="Details" component={DetailsScreen} />
              <Stack.Screen
                name="Modal"
                component={ModalScreen}
                options={{ presentation: 'modal' }}
              />
            </Stack.Navigator>
          </Tour>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
