# Show-Off

Guided tours for React Native that move between screens, modals and bottom sheets.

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

## Quick start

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
- Highlights inside bottom sheets and native modals.
- Steps that wait for the user to press the real control, or for any condition.
- Saved progress: resume after the app closes, show a tour once per version.
- Screen reader focus, reduced motion and the Android back button handled.
- Springy tooltips and a gliding highlight, haptics through your own library;
  both configurable or off.
- Typed events for analytics, a theme, your own buttons, or your own tooltip.

## Documentation

- [Guide](https://github.com/ApplauseLab/show-off/blob/main/docs/guide.md): navigation, lists, sheets and modals, actions, saving, analytics, theming.
- [API reference](https://github.com/ApplauseLab/show-off/blob/main/docs/api.md)
- [Example app](https://github.com/ApplauseLab/show-off/tree/main/example) with a Maestro flow covering every feature.

## Credits

Made by [Kalin Stoev](https://github.com/ddxkalin) at [ApplauseLab](https://applauselab.ai).

## License

MIT
