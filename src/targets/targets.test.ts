import { Targets, type Measurable } from './targets';

function view(width: number, height: number): Measurable {
  return {
    measureInWindow: (callback) => callback(10, 20, width, height),
    measureLayout: () => {},
  };
}

describe('Targets', () => {
  it('measures a registered view in window coordinates', async () => {
    const targets = new Targets();
    targets.add('card', {
      ref: { current: view(300, 120) },
      scroll: undefined,
    });
    expect(await targets.measure('card')).toEqual({
      x: 10,
      y: 20,
      width: 300,
      height: 120,
    });
  });

  it.each([
    ['not laid out', 0, 0],
    ['collapsed to a sliver', 300, 4],
    ['too narrow to see', 3, 120],
  ])('treats a view %s as missing', async (_name, width, height) => {
    const targets = new Targets();
    targets.add('card', {
      ref: { current: view(width, height) },
      scroll: undefined,
    });
    expect(await targets.measure('card')).toBeNull();
  });

  it('treats an unregistered or unmounted target as missing', async () => {
    const targets = new Targets();
    expect(await targets.measure('ghost')).toBeNull();
    targets.add('gone', { ref: { current: null }, scroll: undefined });
    expect(await targets.measure('gone')).toBeNull();
  });
});
