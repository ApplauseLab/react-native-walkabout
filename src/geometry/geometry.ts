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

/** The hole's outline, a rounded rectangle. Runs on the UI thread. */
export function holePath(cut: Hole): string {
  'worklet';
  const r = Math.max(0, Math.min(cut.radius, cut.width / 2, cut.height / 2));
  const { x, y, width: w, height: h } = cut;
  return (
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}` +
    `V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
    `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  );
}

/**
 * The backdrop: the whole layer with the hole cut out, drawn with the even-odd
 * rule. It runs on the UI thread, so it has the same commands every frame.
 */
export function backdropPath(size: Size, cut: Hole): string {
  'worklet';
  return `M0 0H${size.width}V${size.height}H0Z ${holePath(cut)}`;
}

/** Where the tooltip goes, and where its caret points from, if anywhere. */
export type Placement = Point & {
  /** The tooltip's side of the hole, or null when it has no caret. */
  side: 'top' | 'bottom' | null;
  /** The caret's horizontal centre, from the tooltip's left edge. */
  caret: number;
};

/** Keeps the caret clear of the tooltip's rounded corners. */
const CARET_INSET = 24;

/**
 * Where the tooltip goes: below or above the hole, whichever is asked for and
 * fits, else the roomier side; centred when there is no hole. Always inside
 * the area. The caret is dropped when the tooltip had to overlap the hole.
 */
export function place(
  cut: Rect | null,
  size: Size,
  area: Rect,
  placement: NonNullable<Step['placement']>
): Placement {
  const left = clamp(
    cut
      ? cut.x + cut.width / 2 - size.width / 2
      : area.x + (area.width - size.width) / 2,
    area.x,
    area.x + area.width - size.width
  );
  if (!cut) {
    return {
      x: left,
      y: area.y + (area.height - size.height) / 2,
      side: null,
      caret: 0,
    };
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
  const top = clamp(
    side === 'bottom' ? cut.y + cut.height + GAP : cut.y - GAP - size.height,
    area.y,
    area.y + area.height - size.height
  );
  const clear =
    side === 'bottom' ? top >= cut.y + cut.height : top + size.height <= cut.y;
  return {
    x: left,
    y: top,
    side: clear ? side : null,
    caret: clamp(
      cut.x + cut.width / 2 - left,
      CARET_INSET,
      size.width - CARET_INSET
    ),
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

/** True when the rects share any area. */
export function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    b.x < a.x + a.width &&
    a.y < b.y + b.height &&
    b.y < a.y + a.height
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
