<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/ApplauseLab/show-off/main/docs/logo/show-off-logo-dark.png">
    <img src="https://raw.githubusercontent.com/ApplauseLab/show-off/main/docs/logo/show-off-logo-light.png" width="360" alt="Show-Off">
  </picture>
</h1>

<p align="center">Guided tours for React Native that move between screens, modals and bottom sheets.</p>

<p>
  <img src="https://raw.githubusercontent.com/ApplauseLab/show-off/main/docs/images/home-card.png" width="200" alt="A Home card highlighted, with a tooltip below it" />
  <img src="https://raw.githubusercontent.com/ApplauseLab/show-off/main/docs/images/plus-menu.png" width="200" alt="A menu opened by the tour and highlighted" />
  <img src="https://raw.githubusercontent.com/ApplauseLab/show-off/main/docs/images/press-step.png" width="200" alt="A step asking the user to press the real control" />
  <img src="https://raw.githubusercontent.com/ApplauseLab/show-off/main/docs/images/other-screen.png" width="200" alt="A step on another screen the tour navigated to" />
</p>

<sub>Running in <a href="https://xheal.ai">xHeal</a>, by <a href="https://applauselab.ai">ApplauseLab</a>.</sub>

## Why

Most tour libraries highlight controls on one screen. Real onboarding crosses
tabs, pushed screens, sheets and modals, and waits for the user to try things.
Show-Off navigates to each step's screen, waits until the control has
settled, scrolls it into view and keeps the highlight on it as the layout moves.

## Install

```sh
npm install @applauselab/show-off
# or
yarn add @applauselab/show-off
# or
bun add @applauselab/show-off
```

Requires React Native 0.76 or later with the New Architecture,
`react-native-reanimated` 3.16 or later and `react-native-svg` 15 or later.
Tested with React Native 0.85, Reanimated 4.4 and React Navigation 6 and 7.

### Expo

Expo Router support is available in Show-Off 0.4.0 and later. The example runs
in Expo Go on iOS and Android with Expo SDK 58. Show-Off needs no config plugin.

Let Expo choose native dependency versions for your SDK:

```sh
npm install @applauselab/show-off
npx expo install react-native-reanimated react-native-worklets react-native-svg
```

In an Expo Router app, wrap the navigator in `app/_layout.tsx`:

```tsx
import { Stack } from 'expo-router/stack';
import { defineTour, ShowOffProvider } from '@applauselab/show-off';
import { useExpoRouterNavigation } from '@applauselab/show-off/expo-router';

const welcome = defineTour({
  id: 'welcome',
  version: 1,
  steps: [{ id: 'settings', screen: '/settings', title: 'Your settings' }],
});

export default function RootLayout() {
  const navigation = useExpoRouterNavigation();

  return (
    <ShowOffProvider tours={[welcome]} navigation={navigation}>
      <Stack />
    </ShowOffProvider>
  );
}
```

In a route, call `useShowOff().start('welcome')` from an event handler to start
the tour. See the [Expo guide](https://github.com/ApplauseLab/show-off/blob/main/docs/guide.md#expo-router)
for dynamic routes, safe-area insets, native modals, and saving progress.

## React Navigation quick start

```tsx
import {
  ShowOffProvider,
  defineTour,
  useShowOff,
  useShowOffTarget,
} from '@applauselab/show-off';
import { reactNavigation } from '@applauselab/show-off/react-navigation';

const welcome = defineTour({
  id: 'welcome',
  version: 1,
  steps: [
    { id: 'hello', title: 'Welcome', body: 'A quick look around.' },
    {
      id: 'create',
      screen: 'Home',
      target: 'create',
      shape: 'circle',
      title: 'Create anything',
    },
    {
      id: 'settings',
      screen: 'Settings',
      target: 'profile',
      title: 'Your profile',
      advance: 'press',
    },
  ],
});

<SafeAreaProvider>
  <ShowOffProvider
    tours={[welcome]}
    navigation={reactNavigation(navigationRef)}
    insets={insets}
  >
    <NavigationContainer ref={navigationRef}>
      <RootStack />
    </NavigationContainer>
  </ShowOffProvider>
</SafeAreaProvider>;

function HomeScreen() {
  const create = useShowOffTarget('create');
  const { start } = useShowOff();
  useEffect(() => void start('welcome', { once: true }), [start]);
  return <Pressable ref={create} onPress={onCreate} />;
}
```

## Features

- Steps on any screen: the tour navigates there and waits for the control.
- Conditional steps: use `when` to skip screens that don't apply to the user.
- Highlights inside bottom sheets and native modals.
- Steps that wait for the user to press the real control, or for any condition.
- Saved progress: resume after the app closes, show a tour once per version.
- Screen reader focus, reduced motion and the Android back button handled.
- Springy tooltips and a gliding highlight, haptics through your own library;
  both configurable or off.
- Typed events for analytics, a theme, your own buttons, or your own tooltip.

## Analytics and diagnostics

Send tour starts, step views, skips, and completions to your own analytics
tools. Enable diagnostics to see whether a route failed to focus or a target
could not be found or measured. Show-Off doesn't send data unless you connect
it to a destination.

The [analytics guide](https://github.com/ApplauseLab/show-off/blob/main/docs/analytics.md)
has recipes for **Google Analytics 4 (Firebase Analytics), PostHog, Sentry,
SigNoz (OpenTelemetry), and custom endpoints**. You can forward to more than
one destination with `createShowOffReporter`, or inspect payloads locally in
the Expo example's **Tour events** viewer.

## Documentation

- [Guide](https://github.com/ApplauseLab/show-off/blob/main/docs/guide.md): navigation, lists, sheets and modals, actions, saving, analytics, theming.
- [API reference](https://github.com/ApplauseLab/show-off/blob/main/docs/api.md)
- [Example app](https://github.com/ApplauseLab/show-off/tree/main/example) with a Maestro flow covering every feature.
- [Expo Router example](https://github.com/ApplauseLab/show-off/tree/main/example-expo)
  with a tour across tabs, a dynamic route, a bottom sheet, and a native modal.

## Credits

Made by [Kalin Stoev](https://github.com/ddxkalin) at [ApplauseLab](https://applauselab.ai).

## License

MIT
