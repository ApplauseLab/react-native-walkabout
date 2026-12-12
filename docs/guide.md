# Guide

## Setup

Wrap the app once. Two rules decide where:

- **Outside anything that renders sheets or overlays through a portal**, such
  as `BottomSheetModalProvider`, so the tour draws above them.
- **Inside `SafeAreaProvider`**, so you can pass the insets.

Its position relative to the navigation container does not matter: the
navigation adapter only uses the container's ref.

```tsx
<GestureHandlerRootView style={{ flex: 1 }}>
  <SafeAreaProvider>
    <Tours>
      <BottomSheetModalProvider>
        <NavigationContainer ref={navigationRef}>
          <RootStack />
        </NavigationContainer>
      </BottomSheetModalProvider>
    </Tours>
  </SafeAreaProvider>
</GestureHandlerRootView>
```

```tsx
const navigation = reactNavigation(navigationRef);

function Tours({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ShowOffProvider tours={tours} navigation={navigation} insets={insets}>
      {children}
    </ShowOffProvider>
  );
}
```

`navigationRef` can be the container ref (`createNavigationContainerRef()`)
or a ref object holding it (`createRef()`, `useRef()`).

Pass the safe-area insets (`useSafeAreaInsets()` in a component above the
provider) so tooltips stay clear of the notch and home indicator.

## Expo Router

Install Show-Off and use the Expo CLI to install SDK-compatible native
dependencies:

```sh
npm install @applauselab/show-off
npx expo install react-native-reanimated react-native-worklets react-native-svg
```

For Expo SDK 58, add the provider in `app/_layout.tsx` around Expo Router's
`Stack` or `Slot`. Keep the navigator mounted on the first render. There is no
extra `NavigationContainer` to create.

```tsx
import { Stack } from 'expo-router/stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { defineTour, ShowOffProvider } from '@applauselab/show-off';
import { useExpoRouterNavigation } from '@applauselab/show-off/expo-router';

const welcome = defineTour({
  id: 'welcome',
  version: 1,
  steps: [
    { id: 'home', screen: '/', target: 'home-card', title: 'Welcome' },
    {
      id: 'profile',
      screen: { name: '/users/[id]', params: { id: 'me' } },
      target: 'profile-card',
      title: 'Your profile',
    },
  ],
});

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <TourLayout />
    </SafeAreaProvider>
  );
}

function TourLayout() {
  const navigation = useExpoRouterNavigation();
  const insets = useSafeAreaInsets();

  return (
    <ShowOffProvider tours={[welcome]} navigation={navigation} insets={insets}>
      <Stack />
    </ShowOffProvider>
  );
}
```

Register each target in its route file with `useShowOffTarget`. Use absolute
paths: `/` identifies the root `index.tsx`, `/settings` identifies a Settings
route, and `/(admin)/settings` selects a specific branch if two route groups
share the same path. For a route presented as a native modal, wrap the
route's content in `ShowOffHost`.

To save progress with Expo SQLite, install `expo-sqlite` with `npx expo install
expo-sqlite`, then pass this object as the provider's `storage` prop:

```ts
import Storage from 'expo-sqlite/kv-store';
import type { ShowOffStorage } from '@applauselab/show-off';

const storage: ShowOffStorage = {
  get: (key) => Storage.getItem(key),
  set: (key, value) => Storage.setItem(key, value),
};
```

See the [Expo example](../example-expo) for storage, haptics, and bottom sheets
in a complete app. Expo apps using React Navigation directly can use
[`reactNavigation(ref)`](#steps-on-other-screens).

## Targets

Attach `useShowOffTarget(id)` to a host view: `View`, `Pressable`, `Text`.
A custom component needs to forward the ref to one of these.

```tsx
const ref = useShowOffTarget('upload');
return <Pressable ref={ref} onPress={upload} />;
```

Ids are global. If two mounted views use the same id (a tab screen that stays
mounted, for example), the newest one wins and a development warning is shown.
Give shared components an id per screen.

Outside a provider both hooks are inactive: targets are not registered and
`useShowOff()` returns controls that do nothing (`start` warns in
development). Screens therefore render in their own tests.

## Steps on other screens

Give a step a `screen`. The tour navigates there, waits until it is focused,
then waits until the target's position is the same on two frames in a row, so
transitions of any length are covered. While the step is shown, the tour
keeps checking the target, so the highlight follows layout that moves later
(a header inset, a sheet finishing its slide, data loading above it). It
checks every 250 ms, then less often while nothing moves, down to every two
seconds.

With React Navigation, name the screen. Screens nested in mounted tab or stack
navigators are found automatically. Pass params with `{ name, params }`.

```ts
{ id: 'records', screen: 'Timeline', target: 'upload', title: 'Upload a record' }
```

Back goes to the previous step, and to its screen. A screen that is already in
the stack is returned to rather than pushed again (`pop: true` on v7).

If the user leaves a step's screen another way, the step waits for the screen
to come back. If the screen never comes back within four seconds, the tour
stops and keeps its progress.

A tour started at launch may run before the first navigator renders. The
tour waits up to 30 seconds for navigation to be ready before its four second
wait for the screen begins, so starting a tour from the root of the app is
safe.

Other navigation libraries need an object with `navigate`, `focused` and
`subscribe`, and optionally `ready`; see `ShowOffNavigation` in the
[API](./api.md).

## Steps only some users have

Use `when` when you can decide whether a step applies **before** navigation:

```ts
{
  id: 'invite',
  title: 'Invite a teammate',
  screen: '/invite',
  target: 'invite-button',
  when: () => permissions.current.canInvite,
}
```

Return a boolean synchronously and keep the predicate free of side effects.
Use current app state, such as a ref or store getter, so the callback can
read the latest permissions. An excluded step never opens its route or runs
`before`. Use `when` for tour eligibility; protect the underlying screen with
your app's usual permission checks.

Show-Off checks eligibility on start, Next, Back, and resume. If a saved step
no longer applies, it resumes at the next eligible step or, if there is none
ahead, the last eligible step. If none apply, `start()` returns `false` and
leaves saved progress alone. Tooltip progress counts eligible steps; saved
progress, analytics, and `useShowOff().index` keep the authored index.

Use `optional` when a step applies but its target may be absent *after*
navigation. Optional steps count in the tooltip until their targets are
checked.

A target smaller than 8 points in either direction counts as missing: a card
with no data that collapses to a sliver is not worth pointing at.

Mark a step `optional` when its control may not be there: a card the user
removed from Home, a feature only some accounts have. If its target does not
appear within a second, the step is skipped in the direction the user is
moving, and a `missing` event is still reported. Without `optional`, a
missing target is waited for four seconds and the step is shown centred.

```ts
{ id: 'journal', target: 'quick-journal', title: 'Log how you feel', optional: true }
```

The built-in progress label counts every step, skipped or not. Build the
steps for each user (the provider reads `tours` on every `start`) when the
count should match exactly.

## Lists

Pass the list's ref so the tour can scroll a target into view:

```tsx
const list = useRef<FlatList<Item>>(null);
const ref = useShowOffTarget('first-task', { scroll: list });
```

The row must be rendered. For a virtualized list, target a row near the top
or raise `initialNumToRender`.

## Bottom sheets

Sheets that render through a portal, such as `@gorhom/bottom-sheet`'s
`BottomSheetModal`, need nothing extra as long as their provider is inside
`ShowOffProvider`. Open the sheet in the step's `before`:

```ts
{ id: 'filters', screen: 'Feed', target: 'filters-apply', title: 'Filters', before: () => sheet.current?.present() }
```

`before` runs once the step's screen is focused. It may return a promise. Its
signal is aborted if the user moves on first; a rejection ends the tour.

## Native modals

A React Native `<Modal>` or a native-stack screen with `presentation: 'modal'`
renders above the provider. Wrap its content in `ShowOffHost` so the tour
draws there while it is open:

```tsx
function ShareScreen() {
  return (
    <ShowOffHost>
      <ShareContent />
    </ShowOffHost>
  );
}
```

## Steps that need an action

`advance: 'press'` cuts a real hole: the highlighted control works, everything
else stays blocked, and the step moves on after the press. If the press
navigates away from the step's screen, that counts too.

A function is checked every 100 ms and moves on when it returns true:

```ts
{ id: 'log', target: 'mood', title: 'Log your mood', advance: () => store.getState().moodLogged }
```

Neither kind shows a Next button; Back and Skip stay available. If a press
step's control is not on screen (it never appeared, or could not be scrolled
to), the step shows Next instead, so the user is never stuck.

## Ending with a next step

The last eligible manual step shows **Done**. If the tour ends with a press or
condition, that action completes it automatically. To require a separate
confirmation after an action, append a manual step such as
`{ id: 'finished', title: 'You’re all set' }`.

Give a step an `action` to offer the obvious next move. The built-in tooltip
shows it as a full-width main button; Next or Done stays as a plain button.
Pressing it ends the tour as completed, emits an `action` event, then runs
`onPress`, so it can navigate or start another tour:

```ts
{
  id: 'done',
  title: 'You are set',
  action: { label: 'Next: your data', onPress: () => start('your-data') },
}
```

A custom tooltip receives `act()` to run it.

## Saving progress

Pass a storage with `get` and `set`, synchronous or asynchronous:

```ts
const storage: ShowOffStorage = {
  get: (key) => mmkv.getString(key),
  set: (key, value) => mmkv.set(key, value),
};
```

Each tour saves its version, its status and the current step under
`show-off:<tour id>`. Then:

- `start(id)` resumes an unfinished tour at its step.
- `start(id, { once: true })` does nothing if the tour was completed or skipped.
- `start(id, { restart: true })` starts from the first step, for a "Replay" button.
- Raising a tour's `version` resets its progress.

Storage can be remote, for example a user preference on your server, as long
as reads resolve quickly. Failed reads count as no progress; failed writes are
reported in development and never block the tour.
Keep the storage object stable across renders so Show-Off can order writes
for each tour and read the newest queued progress.

## Analytics

`onEvent` receives every event. Each has `tour`, `step` and `index`, so one
analytics call can handle them all:

| Event     | When                                                                                 |
| --------- | ------------------------------------------------------------------------------------ |
| `start`   | A tour starts. `resumed` is true when saved progress was used.                       |
| `step`    | A step is shown on a new visit. Remeasuring the current visit does not emit it again. |
| `missing` | A step's target never appeared; the step is shown centred, or skipped if `optional`. |
| `action`  | The user pressed a step's `action`. An `end` with `complete` follows.                |
| `end`     | The tour ended. `reason` is `complete`, `skip`, `stop` or `error`.                   |

`stop` and `error` keep progress, so the next start resumes.

For GA4, PostHog, Sentry, SigNoz, or a custom endpoint, see the
[analytics integrations](./analytics.md).

### Diagnose a stalled step

Pass `onDiagnostic={(event) => console.log(event)}` to the provider while
debugging. A navigator that never becomes ready reports `navigation-not-ready`;
a route that never focuses reports `screen-not-focused`. For a missing
highlight, `target-not-registered` means Show-Off did not see a registration
during the wait. `target-not-measurable` means it saw a registration but could
not get a usable view rectangle. Check the target ID first, then whether its
ref reaches a laid-out host view.

The callback includes the tour ID, step ID, authored step index, elapsed wait
in milliseconds, and target ID when relevant. It omits route parameters and
view content. Diagnostics do not replace the existing `onEvent` events.

## Theming

```tsx
<ShowOffProvider
  theme={{
    backdrop: 'rgba(0, 14, 27, 0.72)',
    surface: '#141933',
    text: '#FFFFFF',
    accent: '#4764FF',
    fonts: {
      title: 'Manrope-SemiBold',
      body: 'Manrope-Regular',
      button: 'Manrope-SemiBold',
    },
  }}
  labels={{
    next: 'Continue',
    progress: (index, count) => `${index + 1}/${count}`,
  }}
/>
```

On a dark app, a target can be as dark as the backdrop around it. Set
`ring` to draw a thin outline around the highlight:
`theme={{ ring: 'rgba(255, 255, 255, 0.7)' }}`.

Fonts are used as given. On Android each weight is its own family name (the
font file's name), so pass the bold face for the title and buttons rather
than relying on `fontWeight`.

To match your design system, draw the tooltip's buttons with your own
component. It gets each button's `role` (`next`, `back`, `skip`, `action`),
`variant` (`primary` or `secondary`), `label`, `onPress` and `testID`:

```tsx
function TourButton({ variant, label, onPress, testID }: ShowOffButtonProps) {
  return (
    <Button
      kind={variant === 'primary' ? 'filled' : 'text'}
      title={label}
      onPress={onPress}
      testID={testID}
    />
  );
}

<ShowOffProvider button={TourButton} />;
```

Or replace the tooltip entirely with `tooltip={MyTooltip}`; it receives
`TooltipProps`. A custom tooltip should move screen-reader focus to its title
when it mounts, as the built-in one does.

## Motion and haptics

The highlight glides between targets, the tooltip springs in from the side of
its target, and both fade out when the tour moves on or ends. Change any part
with `motion`, or turn it all off with `motion={false}`:

```tsx
<ShowOffProvider motion={{ enter: 400, offset: 16, scale: 0.9 }} />
```

Durations are in milliseconds, and 0 turns that part off. Reanimated makes
every animation instant when the system asks for reduced motion.

Haptics are off unless you pass `haptics`. It is called with `'step'` when a
step is shown, and `'complete'` or `'skip'` when the user ends the tour, so you
can play them with the library you already use:

```tsx
import * as Haptics from 'expo-haptics';

<ShowOffProvider
  haptics={(kind) =>
    kind === 'step'
      ? Haptics.selectionAsync()
      : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }
/>;
```

## Accessibility

While a step is shown, the app behind it is hidden from screen readers and the
built-in tooltip takes focus. Steps that need an action leave the app
reachable. Animations follow the system reduce-motion setting. The Android
back button goes to the previous step, or skips on the first.

## Testing

### Jest

The package ships ES modules, so Jest must transform it. Add it to
`transformIgnorePatterns`, next to `react-native`:

```js
transformIgnorePatterns: [
  'node_modules/(?!(react-native|@react-native|@applauselab/show-off)/)',
],
```

The library uses Reanimated and react-native-svg; your existing mocks for
them are enough. Outside a provider, `useShowOffTarget` does nothing, so
screens can be tested on their own.

### End to end

The built-in tooltip's buttons have the test IDs `show-off-next`,
`show-off-back` and `show-off-skip`. While a step is shown the app behind it
is hidden from accessibility, so assert on the tooltip's text rather than on
the app. The example app's [Maestro flow](../example/e2e/tour.yaml) shows a
full tour under test.
