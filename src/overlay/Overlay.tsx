import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import type { Core, Look } from '../context';
import { Tooltip } from './Tooltip';
import type { Phase } from '../engine/engine';
import {
  backdropPath,
  holePath,
  bounds,
  hole,
  overlaps,
  place,
  type Hole,
  type Size,
} from '../geometry/geometry';
import type { Rect, Step, ShowOffMotion } from '../types';

/**
 * Built on first use rather than at import, so an app's tests can import
 * screens with tour targets under any Reanimated mock: nothing here runs until
 * a tour is actually drawn.
 */
const lazy: {
  path?: ReturnType<typeof Animated.createAnimatedComponent<typeof Path>>;
  easing?: ReturnType<typeof Easing.out>;
} = {};

function animatedPath() {
  lazy.path ??= Animated.createAnimatedComponent(Path);
  return lazy.path;
}

// Reanimated follows the system reduce-motion setting by default, so every
// animation here becomes instant when it is on.
function easing() {
  lazy.easing ??= Easing.out(Easing.cubic);
  return lazy.easing;
}

/** Fades out and shrinks a view as it unmounts. None when `exit` is 0. */
function leave(motion: ShowOffMotion) {
  const { exit, scale } = motion;
  if (!exit) return undefined;
  return () => {
    'worklet';
    const timing = { duration: exit };
    return {
      initialValues: { opacity: 1, transform: [{ scale: 1 }] },
      animations: {
        opacity: withTiming(0, timing),
        transform: [{ scale: withTiming(scale, timing) }],
      },
    };
  };
}
const MAX_WIDTH = 360;
const CARET = 14;
const RING_WIDTH = 2;

export type Active = Exclude<Phase, { status: 'idle' }>;

type Props = { phase: Active; size: Size; core: Core; look: Look };

/** Backdrop, highlight, touch blocking and tooltip for the current step. */
export function Overlay({ phase, size, core, look }: Props) {
  const authored = phase.tour.steps[phase.index];
  const rect = phase.status === 'shown' ? phase.rect : null;
  const shape = authored?.shape ?? 'rounded';
  const { spotlightPadding, spotlightRadius } = look.theme;
  // Memoised on the rect's identity, which only changes when a step is shown.
  const cut = useMemo(
    () => (rect ? hole(rect, shape, spotlightPadding, spotlightRadius) : null),
    [rect, shape, spotlightPadding, spotlightRadius]
  );
  const empty = useMemo(() => closed(size), [size]);
  if (!authored) return null;
  // A press step whose control is not on screen (it never appeared, or could
  // not be scrolled to) has nothing to press, so it falls back to Next.
  const reachable =
    cut !== null &&
    overlaps(cut, { x: 0, y: 0, width: size.width, height: size.height });
  const step: Step =
    authored.advance === 'press' && !reachable
      ? { ...authored, advance: 'button' }
      : authored;
  const shown = phase.status === 'shown';
  const open = shown && cut !== null && opensHole(step);

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
      accessibilityViewIsModal={!open}
    >
      <Spotlight
        cut={shown ? (cut ?? empty) : undefined}
        size={size}
        color={look.theme.backdrop}
        ring={look.theme.ring}
        motion={look.motion}
      />
      {open ? (
        <Bands cut={cut} size={size} />
      ) : (
        <View style={StyleSheet.absoluteFill} testID="show-off-blocker" />
      )}
      {shown ? (
        <Placed
          key={`${phase.tour.id}:${phase.index}`}
          step={step}
          index={phase.eligible.indexOf(phase.index)}
          count={phase.eligible.length}
          cut={cut}
          area={bounds(size, look.insets)}
          core={core}
          look={look}
        />
      ) : null}
    </View>
  );
}

function opensHole(step: Step): boolean {
  return step.advance === 'press' || typeof step.advance === 'function';
}

/** A hole with no area in the middle, for steps without a target. */
function closed(size: Size): Hole {
  return {
    x: size.width / 2,
    y: size.height / 2,
    width: 0,
    height: 0,
    radius: 0,
  };
}

/**
 * The dimmed backdrop with the hole, animated on the UI thread. `cut` is
 * undefined while moving between steps, so the last highlight stays put.
 */
function Spotlight({
  cut,
  size,
  color,
  ring,
  motion,
}: {
  cut: Hole | undefined;
  size: Size;
  color: string;
  ring: string | undefined;
  motion: ShowOffMotion;
}) {
  const AnimatedPath = animatedPath();
  const start = cut ?? closed(size);
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const width = useSharedValue(start.width);
  const height = useSharedValue(start.height);
  const radius = useSharedValue(start.radius);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!cut) return;
    const timing = { duration: motion.move, easing: easing() };
    x.value = withTiming(cut.x, timing);
    y.value = withTiming(cut.y, timing);
    width.value = withTiming(cut.width, timing);
    height.value = withTiming(cut.height, timing);
    radius.value = withTiming(cut.radius, timing);
    opacity.value = withTiming(1, { duration: motion.enter });
  }, [cut, motion, x, y, width, height, radius, opacity]);
  const exiting = useMemo(() => leave({ ...motion, scale: 1 }), [motion]);

  const path = useAnimatedProps(() => ({
    d: backdropPath(size, {
      x: x.value,
      y: y.value,
      width: width.value,
      height: height.value,
      radius: radius.value,
    }),
  }));
  const outline = useAnimatedProps(() => ({
    d: holePath({
      x: x.value,
      y: y.value,
      width: width.value,
      height: height.value,
      radius: radius.value,
    }),
  }));
  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, fade]}
      pointerEvents="none"
      {...(exiting && { exiting })}
    >
      <Svg width={size.width} height={size.height}>
        <AnimatedPath animatedProps={path} fill={color} fillRule="evenodd" />
        {ring ? (
          <AnimatedPath
            testID="show-off-ring"
            animatedProps={outline}
            fill="none"
            stroke={ring}
            strokeWidth={RING_WIDTH}
          />
        ) : null}
      </Svg>
    </Animated.View>
  );
}

/** Four views around the hole block touches everywhere except the target. */
function Bands({ cut, size }: { cut: Hole; size: Size }) {
  const bottom = cut.y + cut.height;
  const right = cut.x + cut.width;
  const bands: Rect[] = [
    { x: 0, y: 0, width: size.width, height: cut.y },
    { x: 0, y: bottom, width: size.width, height: size.height - bottom },
    { x: 0, y: cut.y, width: cut.x, height: cut.height },
    { x: right, y: cut.y, width: size.width - right, height: cut.height },
  ];
  return bands.map((band, index) => (
    <View
      key={index}
      testID="show-off-band"
      style={[
        styles.band,
        {
          left: band.x,
          top: band.y,
          width: Math.max(0, band.width),
          height: Math.max(0, band.height),
        },
      ]}
    />
  ));
}

/** Measures the tooltip, then places it beside the hole and fades it in. */
function Placed({
  step,
  index,
  count,
  cut,
  area,
  core,
  look,
}: {
  step: Step;
  index: number;
  count: number;
  cut: Hole | null;
  area: Rect;
  core: Core;
  look: Look;
}) {
  const [measured, setMeasured] = useState<Size | null>(null);
  const { motion } = look;
  const width = Math.min(area.width, MAX_WIDTH);
  const Component = look.tooltip;
  const point = measured
    ? place(cut, measured, area, step.placement ?? 'auto')
    : null;
  // Slides in from the target: down onto it from above, up from below.
  const from =
    point?.side === 'top'
      ? motion.offset
      : point?.side === 'bottom'
        ? -motion.offset
        : 0;
  const opacity = useSharedValue(0);
  const grow = useSharedValue(0);
  const appear = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: (1 - grow.value) * from },
      { scale: motion.scale + (1 - motion.scale) * grow.value },
    ],
  }));
  const exiting = useMemo(() => leave(motion), [motion]);

  useEffect(() => {
    if (!measured) return;
    opacity.value = withTiming(1, { duration: motion.enter });
    grow.value = motion.enter
      ? withSpring(1, { duration: motion.enter, dampingRatio: 0.8 })
      : 1;
  }, [measured, motion, opacity, grow]);

  // Only the built-in card has a known shape and colour to grow a caret from.
  const caret = point?.side && Component === Tooltip ? point : null;
  const onLayout = (event: LayoutChangeEvent) => {
    const layout = event.nativeEvent.layout;
    // onLayout also fires when the tooltip moves; only a new size matters.
    setMeasured((current) =>
      current &&
      current.width === layout.width &&
      current.height === layout.height
        ? current
        : { width: layout.width, height: layout.height }
    );
  };

  return (
    <Animated.View
      onLayout={onLayout}
      style={[
        styles.tooltip,
        { width, left: point?.x ?? area.x, top: point?.y ?? area.y },
        appear,
      ]}
      {...(exiting && { exiting })}
    >
      {caret ? (
        <View
          testID="show-off-caret"
          style={[
            styles.caret,
            {
              backgroundColor: look.theme.surface,
              left: caret.caret - CARET / 2,
            },
            caret.side === 'bottom'
              ? { top: -CARET / 2 }
              : { bottom: -CARET / 2 },
          ]}
        />
      ) : null}
      <Component
        step={step}
        index={index}
        count={count}
        next={core.engine.next}
        back={core.engine.back}
        skip={core.engine.skip}
        act={core.engine.act}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute' },
  tooltip: { position: 'absolute' },
  // A square turned 45 degrees; the card covers its inner half.
  caret: {
    position: 'absolute',
    width: CARET,
    height: CARET,
    borderRadius: 2,
    transform: [{ rotate: '45deg' }],
  },
});
