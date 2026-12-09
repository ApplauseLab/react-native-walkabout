# API

## `react-native-walkabout`

### `<WalkaboutProvider>`

| Prop         | Type                              |                                       |
| ------------ | --------------------------------- | ------------------------------------- |
| `tours`      | `readonly Tour[]`                 | Required.                             |
| `navigation` | `WalkaboutNavigation`             | Needed for steps with a `screen`.     |
| `storage`    | `WalkaboutStorage`                | Saves progress. In memory without it. |
| `onEvent`    | `(event: WalkaboutEvent) => void` | Analytics.                            |
| `theme`      | `Partial<WalkaboutTheme>`         |                                       |
| `labels`     | `Partial<WalkaboutLabels>`        | Texts of the built-in tooltip.        |
| `tooltip`    | `ComponentType<TooltipProps>`     | Replaces the built-in tooltip.        |
| `insets`     | `Partial<WalkaboutInsets>`        | Usually the safe-area insets.         |

### `<WalkaboutHost>`

Wraps the content of a native modal so the tour can draw above it.

### `useWalkaboutTarget(id, options?)`

Returns a callback ref (`WalkaboutTargetRef`) for a host view, `Animated.View`, or a component that forwards its ref to one. It is stable
across renders. To combine it with a ref of your own, call both from one
callback. `options.scroll` is the ref of the ScrollView or FlatList that
contains the view.

### `useWalkabout()`

| Member                  |                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `start(id, { once? })`  | Resolves whether the tour started. Resumes saved progress.                         |
| `next()`, `back()`      |                                                                                    |
| `skip()`                | Ends and marks the tour skipped.                                                   |
| `stop()`                | Ends and keeps progress.                                                           |
| `tour`, `step`, `index` | The running tour's id, its current step and index; `null`, `null`, `-1` when idle. |

### `defineTour(tour)`

Returns the tour unchanged, typed.

### Types

```ts
type Tour = { id: string; version: number; steps: readonly Step[] };

type Step = {
  id: string;
  target?: string;
  screen?: string | { name: string; params?: object };
  title: string;
  body?: string;
  placement?: 'top' | 'bottom' | 'auto';
  shape?: 'rounded' | 'circle' | 'pill';
  advance?: 'button' | 'press' | (() => boolean);
  before?: (signal: AbortSignal) => void | Promise<void>;
};

type WalkaboutEvent =
  | { type: 'start'; tour: string; index: number; resumed: boolean }
  | { type: 'step'; tour: string; step: string; index: number }
  | { type: 'missing'; tour: string; step: string; index: number }
  | {
      type: 'end';
      tour: string;
      step: string;
      index: number;
      reason: 'complete' | 'skip' | 'stop';
    }
  | {
      type: 'end';
      tour: string;
      step: string;
      index: number;
      reason: 'error';
      error: unknown;
    };

type WalkaboutStorage = {
  get(
    key: string
  ): string | null | undefined | Promise<string | null | undefined>;
  set(key: string, value: string): void | Promise<void>;
};

type WalkaboutNavigation = {
  navigate(screen: Screen): void;
  focused(screen: Screen): boolean;
  subscribe(listener: () => void): () => void;
  ready?(): boolean;
};

type TooltipProps = {
  step: Step;
  index: number;
  count: number;
  next(): void;
  back(): void;
  skip(): void;
};

type WalkaboutTheme = {
  backdrop: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  onAccent: string;
  radius: number;
  spotlightRadius: number;
  spotlightPadding: number;
  fontFamily?: string;
};

type WalkaboutLabels = {
  next: string;
  done: string;
  back: string;
  skip: string;
  progress(index: number, count: number): string;
};
```

## `react-native-walkabout/react-navigation`

### `reactNavigation(ref)`

Returns a `WalkaboutNavigation` for React Navigation 6 or 7. `ref` is the
container ref (`createNavigationContainerRef()`, `useNavigationContainerRef()`)
or a ref object holding one (`createRef()`, `useRef()`). A ref object is read
on every call, so a container that mounts late or remounts keeps working.
