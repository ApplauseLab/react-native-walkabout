import {
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  StyleSheet,
  View,
  type GestureResponderEvent,
  type HostInstance,
} from 'react-native';
import { CoreContext, LookContext, type Core, type Look } from '../context';
import { contains, type Point } from '../geometry/geometry';
import { Overlay } from '../overlay/Overlay';

const keys = { last: 0 };

/**
 * Wraps content and draws the tour above it when this is the newest layer.
 * Wrapping, rather than sitting beside the content, lets it see presses on
 * the highlighted control for `advance: 'press'` steps.
 */
export function Surface({
  root,
  children,
}: {
  root: boolean;
  children: ReactNode;
}) {
  const core = useContext(CoreContext);
  const look = useContext(LookContext);
  if (!core || !look) {
    if (__DEV__)
      console.warn(
        '[walkabout] WalkaboutHost must be inside WalkaboutProvider'
      );
    return children;
  }
  return (
    <Layer root={root} core={core} look={look}>
      {children}
    </Layer>
  );
}

function Layer({
  root,
  core,
  look,
  children,
}: {
  root: boolean;
  core: Core;
  look: Look;
  children: ReactNode;
}) {
  const { engine, hosts } = core;
  const [key] = useState(() => ++keys.last);
  const view = useRef<HostInstance>(null);
  const touch = useRef<Point | null>(null);
  const layers = useSyncExternalStore(hosts.subscribe, hosts.getSnapshot);
  const phase = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const layer = layers.find((item) => item.key === key);
  const active = layers.at(-1)?.key === key && phase.status !== 'idle';
  const step =
    phase.status === 'idle' ? undefined : phase.tour.steps[phase.index];
  const blocking =
    active &&
    (phase.status === 'moving' || !step?.advance || step.advance === 'button');
  // Only a shown press step needs to see touches; otherwise the app's touches
  // never reach tour code.
  const listening =
    active && phase.status === 'shown' && step?.advance === 'press';

  useLayoutEffect(
    () => hosts.add(key, root, () => view.current),
    [hosts, key, root]
  );

  const measure = () =>
    view.current?.measureInWindow((x, y, width, height) =>
      hosts.update(key, { x, y }, { width, height })
    );

  const point = (event: GestureResponderEvent): Point | null =>
    layer
      ? {
          x: event.nativeEvent.pageX - layer.origin.x,
          y: event.nativeEvent.pageY - layer.origin.y,
        }
      : null;

  const ended = (event: GestureResponderEvent) => {
    const start = touch.current;
    const end = point(event);
    touch.current = null;
    if (phase.status !== 'shown' || !phase.rect || step?.advance !== 'press')
      return;
    if (
      !start ||
      !end ||
      !contains(phase.rect, start) ||
      !contains(phase.rect, end)
    )
      return;
    const index = phase.index;
    // After the control's own onPress, which handles the same touch.
    setTimeout(() => engine.advanceFrom(index), 0);
  };

  return (
    <View
      ref={view}
      style={styles.fill}
      collapsable={false}
      testID={root ? 'walkabout-root' : 'walkabout-host'}
      onLayout={measure}
      {...(listening
        ? {
            onTouchStart: (event: GestureResponderEvent) => {
              touch.current = point(event);
            },
            onTouchEnd: ended,
          }
        : null)}
    >
      <View
        style={styles.fill}
        importantForAccessibility={blocking ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={blocking}
      >
        {children}
      </View>
      {active && layer && layer.size.width > 0 ? (
        <Overlay phase={phase} size={layer.size} core={core} look={look} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
