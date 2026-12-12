# API

## `@applauselab/show-off`

### `<ShowOffProvider>`

| Prop         | Type                                  |                                                  |
| ------------ | ------------------------------------- | ------------------------------------------------ |
| `tours`      | `readonly Tour[]`                     | Required.                                        |
| `navigation` | `ShowOffNavigation`                 | Needed for steps with a `screen`.                |
| `storage`    | `ShowOffStorage`                    | Saves progress. In memory without it.            |
| `onEvent`    | `(event: ShowOffEvent) => void`     | Analytics.                                       |
| `onDiagnostic` | `(event: ShowOffDiagnostic) => void` | Opt-in details about expired navigation or target waits. |
| `theme`      | `Partial<ShowOffTheme>`             |                                                  |
| `labels`     | `Partial<ShowOffLabels>`            | Texts of the built-in tooltip.                   |
| `tooltip`    | `ComponentType<TooltipProps>`         | Replaces the built-in tooltip.                   |
| `button`     | `ComponentType<ShowOffButtonProps>` | Draws the built-in tooltip's buttons.            |
| `motion`     | `boolean \| Partial<ShowOffMotion>` | `true` by default; `false` turns it off.         |
| `haptics`    | `(kind: ShowOffHaptic) => void`     | Plays haptics with your library. Off without it. |
| `insets`     | `Partial<ShowOffInsets>`            | Usually the safe-area insets.                    |

### `<ShowOffHost>`

Wraps the content of a native modal so the tour can draw above it.

### `useShowOffTarget(id, options?)`

Returns a callback ref (`ShowOffTargetRef`) for a host view, `Animated.View`, or a component that forwards its ref to one. It is stable
across renders. To combine it with a ref of your own, call both from one
callback. `options.scroll` is the ref of the ScrollView or FlatList that
contains the view.

### `useShowOff()`

| Member                           |                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| `start(id, { once?, restart? })` | Resolves whether the tour started. Resumes saved progress unless `restart`.        |
| `next()`, `back()`               |                                                                                    |
| `skip()`                         | Ends and marks the tour skipped.                                                   |
| `stop()`                         | Ends and keeps progress.                                                           |
| `tour`, `step`, `index`          | The running tour's id, its current step and index; `null`, `null`, `-1` when idle. |

### `defineTour(tour)`

Returns the tour unchanged, typed.

### `formatShowOffEvent(event)`

Converts a `ShowOffEvent` or `ShowOffDiagnostic` into `ShowOffTelemetry`:
an event `name` and flat JSON `properties`, including `schema_version`.
The original events and their indices are unchanged.

### `createShowOffReporter(...sinks)`

Returns a callback for both `onEvent` and `onDiagnostic`. Each
`ShowOffTelemetrySink` receives the formatted event, independently of
whether any other sink throws or rejects. See [analytics integrations](./analytics.md).

### Types

```ts
type Tour = { id: string; version: number; steps: readonly Step[] };

type Step = {
  id: string;
  when?: () => boolean;
  target?: string;
  optional?: boolean;
  screen?: string | { name: string; params?: object };
  title: string;
  body?: string;
  placement?: 'top' | 'bottom' | 'auto';
  shape?: 'rounded' | 'circle' | 'pill';
  advance?: 'button' | 'press' | (() => boolean);
  action?: { label: string; onPress(): void };
  before?: (signal: AbortSignal) => void | Promise<void>;
};

// Every event has the tour, the step it is on and that step's index.
type ShowOffEventBase = { tour: string; step: string; index: number };

type ShowOffEvent = ShowOffEventBase &
  (
    | { type: 'start'; resumed: boolean }
    | { type: 'step' }
    | { type: 'missing' }
    | { type: 'action' }
    | { type: 'end'; reason: 'complete' | 'skip' | 'stop' }
    | { type: 'end'; reason: 'error'; error: unknown }
  );

type ShowOffDiagnostic = ShowOffEventBase &
  { elapsedMs: number } &
  (
    | { reason: 'navigation-not-ready' | 'screen-not-focused' }
    | {
        reason: 'target-not-registered' | 'target-not-measurable';
        target: string;
      }
  );

type ShowOffStorage = {
  get(
    key: string
  ): string | null | undefined | Promise<string | null | undefined>;
  set(key: string, value: string): void | Promise<void>;
};

type ShowOffNavigation = {
  navigate(screen: Screen): void;
  focused(screen: Screen): boolean;
  subscribe(listener: () => void): () => void;
  ready?(): boolean;
};

type TooltipProps = {
  step: Step;
  index: number; // Position among eligible steps, starting at zero.
  count: number; // Number of eligible steps, including optional targets.
  next(): void;
  back(): void;
  skip(): void;
  act(): void;
};

type ShowOffTheme = {
  backdrop: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  radius: number;
  spotlightRadius: number;
  spotlightPadding: number;
  ring?: string;
  fonts?: { title?: string; body?: string; button?: string };
};

type ShowOffButtonProps = {
  role: 'next' | 'back' | 'skip' | 'action'; // 'next' is also the last step's Done
  variant: 'primary' | 'secondary';
  label: string;
  onPress(): void;
  testID: string;
};

// Milliseconds; 0 turns that part off. Defaults: 280, 260, 160, 8, 0.96.
type ShowOffMotion = {
  move: number; // the highlight moving to the next target
  enter: number; // the tooltip and backdrop appearing
  exit: number; // the tooltip and backdrop leaving
  offset: number; // points the tooltip slides in from the target's side
  scale: number; // scale the tooltip grows from and shrinks to
};

type ShowOffHaptic = 'step' | 'complete' | 'skip';

type ShowOffLabels = {
  next: string;
  done: string;
  back: string;
  skip: string;
  progress(index: number, count: number): string;
};
```

## `@applauselab/show-off/react-navigation`

### `reactNavigation(ref)`

Returns a `ShowOffNavigation` for React Navigation 6 or 7. `ref` is the
container ref (`createNavigationContainerRef()`, `useNavigationContainerRef()`)
or a ref object holding one (`createRef()`, `useRef()`). A ref object is read
on every call, so a container that mounts late or remounts keeps working.

## `@applauselab/show-off/expo-router`

### `useExpoRouterNavigation()`

Returns a stable `ShowOffNavigation` for Expo Router 58 on iOS and Android.
Call it in the root layout and pass its result to `ShowOffProvider`.

- `screen: '/settings'` uses the public path. Specify `/(group)/settings`
  when the group matters, and `/` for the index route.
- `screen: { name: '/users/[id]', params: { id: '42' } }` supplies dynamic
  segments. For a catch-all segment such as `[...parts]`, pass an array of
  strings. Different path parameter values identify different screens.
- Search parameters and fragments are forwarded when navigating. They do
  not affect focus: a step on an already focused path does not navigate
  again just to change its query or fragment.
