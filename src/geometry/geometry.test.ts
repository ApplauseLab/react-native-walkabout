import {
  backdropPath,
  holePath,
  overlaps,
  contains,
  hole,
  inside,
  place,
  same,
} from './geometry';

const bounds = { x: 0, y: 0, width: 400, height: 800 };
const tooltip = { width: 300, height: 120 };

describe('hole', () => {
  const target = { x: 100, y: 100, width: 80, height: 40 };

  it('pads a rounded hole and caps its radius at half the short side', () => {
    expect(hole(target, 'rounded', 8, 12)).toEqual({
      x: 92,
      y: 92,
      width: 96,
      height: 56,
      radius: 12,
    });
    expect(hole(target, 'rounded', 0, 99).radius).toBe(20);
  });

  it('rounds a pill fully', () => {
    expect(hole(target, 'pill', 4, 12).radius).toBe(24);
  });

  it('centres a circle on the target', () => {
    expect(hole(target, 'circle', 10, 12)).toEqual({
      x: 90,
      y: 70,
      width: 100,
      height: 100,
      radius: 50,
    });
  });
});

describe('backdropPath', () => {
  it('draws the layer and the hole as two closed sub-paths', () => {
    const path = backdropPath(
      { width: 400, height: 800 },
      { x: 10, y: 20, width: 30, height: 40, radius: 0 }
    );
    expect(path.startsWith('M0 0H400V800H0Z M10 20')).toBe(true);
    expect(path.match(/Z/g)).toHaveLength(2);
  });

  it('never uses a radius larger than the hole', () => {
    const path = backdropPath(
      { width: 400, height: 800 },
      { x: 0, y: 0, width: 10, height: 10, radius: 50 }
    );
    expect(path).toContain('A5 5');
  });
});

describe('holePath', () => {
  it('is the backdrop without the outer rectangle', () => {
    const cut = { x: 10, y: 20, width: 30, height: 40, radius: 6 };
    const size = { width: 400, height: 800 };
    expect(backdropPath(size, cut)).toBe(`M0 0H400V800H0Z ${holePath(cut)}`);
    expect(holePath(cut).match(/Z/g)).toHaveLength(1);
  });
});

describe('place', () => {
  it('centres the tooltip without a hole', () => {
    expect(place(null, tooltip, bounds, 'auto')).toEqual({
      x: 50,
      y: 340,
      side: null,
      caret: 0,
    });
  });

  it('prefers below, then above', () => {
    const cut = { x: 150, y: 100, width: 100, height: 50 };
    expect(place(cut, tooltip, bounds, 'auto')).toEqual({
      x: 50,
      y: 162,
      side: 'bottom',
      caret: 150,
    });
    const low = { x: 150, y: 700, width: 100, height: 50 };
    expect(place(low, tooltip, bounds, 'auto').y).toBe(700 - 12 - 120);
  });

  it('honours a preferred side that fits', () => {
    const cut = { x: 150, y: 400, width: 100, height: 50 };
    expect(place(cut, tooltip, bounds, 'top').y).toBe(400 - 12 - 120);
    expect(place(cut, tooltip, bounds, 'bottom').y).toBe(462);
  });

  it('falls back when the preferred side does not fit', () => {
    const cut = { x: 150, y: 20, width: 100, height: 50 };
    expect(place(cut, tooltip, bounds, 'top').y).toBe(82);
  });

  it('keeps the tooltip inside the bounds horizontally and vertically', () => {
    const edge = { x: 380, y: 10, width: 20, height: 780 };
    const point = place(edge, tooltip, bounds, 'auto');
    expect(point.x).toBe(100);
    expect(point.y).toBeGreaterThanOrEqual(0);
    expect(point.y).toBeLessThanOrEqual(800 - 120);
  });
});

describe('caret', () => {
  it('points at a target near the edge, clear of the rounded corners', () => {
    const tab = { x: 340, y: 700, width: 50, height: 50 };
    const point = place(tab, tooltip, bounds, 'auto');
    expect(point.side).toBe('top');
    expect(point.caret).toBe(265);
    const left = place({ ...tab, x: 0 }, tooltip, bounds, 'auto');
    expect(left.caret).toBe(25);
  });

  it('is dropped when the tooltip has to overlap the target', () => {
    const tall = { x: 150, y: 50, width: 100, height: 700 };
    expect(place(tall, tooltip, bounds, 'auto').side).toBeNull();
  });
});

describe('overlaps', () => {
  it('is true for any shared area and false for touching edges', () => {
    const a = { x: 0, y: 0, width: 10, height: 10 };
    expect(overlaps(a, { x: 5, y: 5, width: 10, height: 10 })).toBe(true);
    expect(overlaps(a, { x: 10, y: 0, width: 5, height: 5 })).toBe(false);
    expect(overlaps(a, { x: 0, y: -50, width: 10, height: 20 })).toBe(false);
  });
});

describe('helpers', () => {
  it('compare, contain and bound rects', () => {
    expect(
      same(
        { x: 0, y: 0, width: 10, height: 10 },
        { x: 0.2, y: 0, width: 10, height: 10.4 }
      )
    ).toBe(true);
    expect(
      same(
        { x: 0, y: 0, width: 10, height: 10 },
        { x: 1, y: 0, width: 10, height: 10 }
      )
    ).toBe(false);
    expect(
      contains({ x: 0, y: 0, width: 10, height: 10 }, { x: 10, y: 5 })
    ).toBe(true);
    expect(inside({ x: 0, y: 790, width: 10, height: 20 }, bounds)).toBe(false);
  });
});
