import type { Rect, Step, WalkaboutInsets } from '../types';

export type Hole = Rect & { radius: number };
export type Size = { width: number; height: number };
export type Point = { x: number; y: number };

const GAP = 12;
const MARGIN = 12;

/** The area a tooltip may use: the layer minus insets and a margin. */
export function bounds(size: Size, insets: WalkaboutInsets): Rect {
  return {
    x: insets.left + MARGIN,
    y: insets.top + MARGIN,
    width: Math.max(0, size.width - insets.left - insets.right - MARGIN * 2),
    height: Math.max(0, size.height - insets.top - insets.bottom - MARGIN * 2),
  };
}

/** The highlight drawn around a target. */
export function hole(
  target: Rect,
  shape: NonNullable<Step['shape']>,
  padding: number,
  radius: number
): Hole {
  if (shape === 'circle') {
    const side = Math.max(target.width, target.height) + padding * 2;
    return {
      x: target.x + target.width / 2 - side / 2,
      y: target.y + target.height / 2 - side / 2,
      width: side,
      height: side,
      radius: side / 2,
    };
  }
  const width = target.width + padding * 2;
  const height = target.height + padding * 2;
  const half = Math.min(width, height) / 2;
  return {
    x: target.x - padding,
    y: target.y - padding,
    width,
    height,
    radius: shape === 'pill' ? half : Math.min(radius, half),
  };
}

/**
 * The backdrop: the whole layer with the hole cut out, drawn with the even-odd
 * rule. It runs on the UI thread, so it has the same commands every frame.
 */
export function backdropPath(size: Size, cut: Hole): string {
  'worklet';
  const r = Math.max(0, Math.min(cut.radius, cut.width / 2, cut.height / 2));
  const { x, y, width: w, height: h } = cut;
  return (
    `M0 0H${size.width}V${size.height}H0Z ` +
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}` +
    `V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
    `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  );
}

/**
 * Where the tooltip goes: below or above the hole, whichever is asked for and
 * fits, else the roomier side; centred when there is no hole. Always inside bounds.
 */
export function place(
  cut: Rect | null,
  size: Size,
  area: Rect,
  placement: NonNullable<Step['placement']>
): Point {
  const left = clamp(
    cut
      ? cut.x + cut.width / 2 - size.width / 2
      : area.x + (area.width - size.width) / 2,
    area.x,
    area.x + area.width - size.width
  );
  if (!cut) {
    return { x: left, y: area.y + (area.height - size.height) / 2 };
  }
  const above = cut.y - area.y - GAP;
  const below = area.y + area.height - (cut.y + cut.height) - GAP;
  const fitsAbove = above >= size.height;
  const fitsBelow = below >= size.height;
  const side =
    placement === 'top' && fitsAbove
      ? 'top'
      : placement === 'bottom' && fitsBelow
        ? 'bottom'
        : fitsBelow
          ? 'bottom'
          : fitsAbove
            ? 'top'
            : below >= above
              ? 'bottom'
              : 'top';
  const top =
    side === 'bottom' ? cut.y + cut.height + GAP : cut.y - GAP - size.height;
  return {
    x: left,
    y: clamp(top, area.y, area.y + area.height - size.height),
  };
}

/** True when the rect is fully inside the area. */
export function inside(rect: Rect, area: Rect): boolean {
  return (
    rect.x >= area.x &&
    rect.y >= area.y &&
    rect.x + rect.width <= area.x + area.width &&
    rect.y + rect.height <= area.y + area.height
  );
}

export function contains(rect: Rect, point: Point): boolean {
  return (
    point.x >= rect.x &&
    point.y >= rect.y &&
    point.x <= rect.x + rect.width &&
    point.y <= rect.y + rect.height
  );
}

/** Same within half a point, so sub-pixel layout noise counts as settled. */
export function same(a: Rect, b: Rect): boolean {
  return (
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}
