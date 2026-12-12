import { Engine, TIMEOUT, type Platform } from './engine';
import type {
  Rect,
  Screen,
  Tour,
  ShowOffEvent,
  ShowOffDiagnostic,
  ShowOffNavigation,
} from '../types';

const box: Rect = { x: 10, y: 20, width: 100, height: 40 };

const tour: Tour = {
  id: 'welcome',
  version: 1,
  steps: [
    { id: 'intro', title: 'Hi' },
    { id: 'fab', target: 'fab', title: 'Create' },
    { id: 'list', target: 'list', screen: 'List', title: 'Your list' },
  ],
};

const engines: Engine[] = [];
afterEach(() => engines.splice(0).forEach((engine) => engine.dispose()));

function setup(
  options: { tours?: Tour[]; saved?: Record<string, string> } = {}
) {
  const clock = { now: 0 };
  const targets = new Map<string, Rect>([['fab', box]]);
  const storage = new Map(Object.entries(options.saved ?? {}));
  const events: ShowOffEvent[] = [];
  const diagnostics: ShowOffDiagnostic[] = [];
  const registered = new Set<string>();
  const listeners = new Set<() => void>();
  const route = { current: 'Home' };
  const waits: number[] = [];
  const name = (screen: Screen) =>
    typeof screen === 'string' ? screen : screen.name;
  const navigation: ShowOffNavigation = {
    navigate: (screen) => {
      route.current = name(screen);
      listeners.forEach((listener) => listener());
    },
    focused: (screen) => route.current === name(screen),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const platform: Platform = {
    // Frames yield to the event loop like real ones, so a test can change
    // state between them.
    frame: () =>
      new Promise((resolve) =>
        setImmediate(() => {
          clock.now += 16;
          resolve();
        })
      ),
    // A real timer, so a condition that stays false does not starve the test.
    wait: (ms) =>
      new Promise((resolve) => {
        waits.push(ms);
        setImmediate(() => {
          clock.now += ms;
          resolve();
        });
      }),
    now: () => clock.now,
    probe: async (id) => targets.get(id) ?? null,
    visible: () => true,
    reveal: async () => false,
    registered: (id) => registered.has(id) || targets.has(id),
    diagnostics: () => (event) => diagnostics.push(event),
    navigation: () => navigation,
    storage: () => ({
      get: (key) => storage.get(key),
      set: (key, value) => {
        storage.set(key, value);
      },
    }),
    emit: (event) => events.push(event),
  };
  const engine = new Engine(() => options.tours ?? [tour], platform);
  engines.push(engine);
  return {
    engine,
    events,
    diagnostics,
    registered,
    storage,
    targets,
    route,
    navigation,
    waits,
  };
}

/** Lets every pending promise and simulated frame run. */
const settle = () =>
  new Promise<void>((resolve) => setImmediate(() => resolve()));

/** Runs simulated frames until the engine shows a step or goes idle. */
async function shown(engine: Engine) {
  await settle();
  for (
    let tick = 0;
    engine.getSnapshot().status === 'moving' && tick < 5000;
    tick++
  ) {
    await settle();
  }
  const phase = engine.getSnapshot();
  if (phase.status !== 'shown')
    throw new Error(`Expected a shown step, got ${phase.status}`);
  return phase;
}

/** Runs simulated frames until the check passes. */
async function eventually(check: () => boolean) {
  for (let tick = 0; !check() && tick < 5000; tick++) await settle();
  expect(check()).toBe(true);
}

describe('Engine', () => {
  describe('conditional steps', () => {
    const gated: Tour = {
      id: 'welcome',
      version: 1,
      steps: [
        { id: 'first', title: 'First' },
        { id: 'admin', title: 'Admin', screen: 'Admin', when: () => false },
        { id: 'last', title: 'Last' },
      ],
    };

    it('passes excluded steps in both directions without navigating or preparing them', async () => {
      const before = jest.fn();
      const tours = [
        {
          ...gated,
          steps: gated.steps.map((step) =>
            step.id === 'admin' ? { ...step, before } : step
          ),
        },
      ];
      const { engine, events, navigation } = setup({ tours });
      const navigate = jest.spyOn(navigation, 'navigate');
      await engine.start('welcome');
      expect((await shown(engine)).index).toBe(0);
      engine.next();
      expect(await shown(engine)).toMatchObject({ index: 2, eligible: [0, 2] });
      engine.back();
      expect((await shown(engine)).index).toBe(0);
      expect(navigate).not.toHaveBeenCalled();
      expect(before).not.toHaveBeenCalled();
      expect(
        events.filter(({ type }) => type === 'step').map(({ index }) => index)
      ).toEqual([0, 2, 0]);
    });

    it.each([
      [1, 2],
      [3, 2],
    ])(
      'resumes saved index %s at eligible index %s',
      async (savedIndex, expected) => {
        const { engine, events, storage } = setup({
          tours: [
            {
              ...gated,
              steps: [
                ...gated.steps,
                { id: 'tail', title: 'Tail', when: () => false },
              ],
            },
          ],
          saved: {
            'show-off:welcome': JSON.stringify({
              status: 'active',
              index: savedIndex,
              version: 1,
            }),
          },
        });
        expect(await engine.start('welcome')).toBe(true);
        expect((await shown(engine)).index).toBe(expected);
        expect(events[0]).toMatchObject({
          type: 'start',
          index: expected,
          resumed: true,
        });
        expect(JSON.parse(storage.get('show-off:welcome') ?? '{}').index).toBe(
          expected
        );
      }
    );

    it('leaves saved progress untouched when no steps qualify', async () => {
      const record = JSON.stringify({ status: 'active', index: 1, version: 1 });
      const { engine, events, storage } = setup({
        tours: [
          {
            ...gated,
            steps: gated.steps.map((step) => ({ ...step, when: () => false })),
          },
        ],
        saved: { 'show-off:welcome': record },
      });
      expect(await engine.start('welcome')).toBe(false);
      expect(engine.getSnapshot()).toEqual({ status: 'idle' });
      expect(storage.get('show-off:welcome')).toBe(record);
      expect(events).toEqual([]);
    });

    it('rechecks eligibility before moving and retains optional target behavior', async () => {
      let isAdmin = true;
      const tourWithOptional: Tour = {
        ...gated,
        steps: [
          { ...gated.steps[0]! },
          { ...gated.steps[1]!, when: () => isAdmin },
          {
            id: 'optional',
            title: 'Optional',
            optional: true,
            target: 'missing',
          },
          { ...gated.steps[2]! },
        ],
      };
      const { engine, events, navigation } = setup({
        tours: [tourWithOptional],
      });
      const navigate = jest.spyOn(navigation, 'navigate');
      await engine.start('welcome');
      await shown(engine);
      isAdmin = false;
      engine.next();
      expect((await shown(engine)).index).toBe(3);
      expect(navigate).not.toHaveBeenCalled();
      expect(events).toContainEqual({
        type: 'missing',
        tour: 'welcome',
        step: 'optional',
        index: 2,
      });
      engine.next();
      engine.next();
      expect(events.filter(({ type }) => type === 'end')).toEqual([
        {
          type: 'end',
          reason: 'complete',
          tour: 'welcome',
          step: 'last',
          index: 3,
        },
      ]);
    });
  });

  it.each([
    ['never becomes ready', 'navigation-not-ready'],
    ['never arrives', 'screen-not-focused'],
  ] as const)('reports when navigation %s', async (scenario, reason) => {
    const { engine, diagnostics, events, navigation } = setup({
      tours: [{ ...tour, steps: [tour.steps[2]!] }],
    });
    navigation.navigate = () => {};
    if (scenario === 'never becomes ready') navigation.ready = () => false;
    await engine.start('welcome');
    await eventually(() => engine.getSnapshot().status === 'idle');
    expect(diagnostics).toEqual([
      {
        tour: 'welcome',
        step: 'list',
        index: 0,
        reason,
        elapsedMs: reason === 'screen-not-focused' ? TIMEOUT : 30000,
      },
    ]);
    expect(events.at(-1)).toMatchObject({ type: 'end', reason: 'stop' });
  });

  it.each([false, true])(
    'reports a missing optional target (registered: %s)',
    async (mounted) => {
      const { engine, diagnostics, registered, events } = setup({
        tours: [
          {
            ...tour,
            steps: [
              {
                id: 'target',
                title: 'Target',
                target: 'missing',
                optional: true,
              },
              { id: 'next', title: 'Next' },
            ],
          },
        ],
      });
      if (mounted) registered.add('missing');
      await engine.start('welcome');
      expect((await shown(engine)).index).toBe(1);
      expect(diagnostics).toEqual([
        {
          tour: 'welcome',
          step: 'target',
          index: 0,
          target: 'missing',
          reason: mounted ? 'target-not-measurable' : 'target-not-registered',
          elapsedMs: expect.any(Number),
        },
      ]);
      expect(events.map((event) => event.type)).toEqual([
        'start',
        'missing',
        'step',
      ]);
    }
  );

  it('does not report a canceled wait', async () => {
    const { engine, diagnostics, navigation } = setup({
      tours: [{ ...tour, steps: [tour.steps[2]!] }],
    });
    navigation.ready = () => false;
    await engine.start('welcome');
    engine.stop();
    await settle();
    expect(diagnostics).toEqual([]);
  });

  it('runs a tour from start to completion', async () => {
    const { engine, events, storage } = setup();
    await engine.start('welcome');
    expect((await shown(engine)).index).toBe(0);
    engine.next();
    const second = await shown(engine);
    expect(second).toMatchObject({ index: 1, rect: box });
    engine.next();
    expect((await shown(engine)).index).toBe(2);
    engine.next();
    expect(engine.getSnapshot()).toEqual({ status: 'idle' });
    expect(events.map((event) => event.type)).toEqual([
      'start',
      'step',
      'step',
      'missing',
      'step',
      'end',
    ]);
    expect(events.at(-1)).toMatchObject({ reason: 'complete', step: 'list' });
    await settle();
    expect(JSON.parse(storage.get('show-off:welcome') ?? '')).toEqual({
      status: 'complete',
      index: 2,
      version: 1,
    });
  });

  it('navigates to the step screen and waits until it is focused', async () => {
    const { engine, route, targets } = setup();
    targets.set('list', box);
    await engine.start('welcome');
    await shown(engine);
    engine.next();
    await shown(engine);
    engine.next();
    const phase = await shown(engine);
    expect(route.current).toBe('List');
    expect(phase.rect).toEqual(box);
  });

  it('goes back to the previous screen with the previous step', async () => {
    const { engine, route } = setup({
      tours: [
        {
          id: 'tabs',
          version: 1,
          steps: [
            { id: 'home', screen: 'Home', title: 'Home' },
            { id: 'list', screen: 'List', title: 'List' },
          ],
        },
      ],
    });
    await engine.start('tabs');
    await shown(engine);
    engine.next();
    await shown(engine);
    expect(route.current).toBe('List');
    engine.back();
    expect((await shown(engine)).index).toBe(0);
    expect(route.current).toBe('Home');
  });

  it('follows a target that moves after it is shown', async () => {
    const { engine, targets } = setup();
    await engine.start('welcome');
    await shown(engine);
    engine.next();
    expect((await shown(engine)).rect).toEqual(box);
    const moved = { ...box, y: 140 };
    targets.set('fab', moved);
    await settle();
    expect((await shown(engine)).rect).toEqual(moved);
  });

  it('remeasures a step without reporting a visit, then reports Back and Replay', async () => {
    const { engine, events, targets } = setup();
    await engine.start('welcome');
    await shown(engine);
    engine.next();
    await shown(engine);
    const moved = { ...box, y: 170 };
    targets.set('fab', moved);
    engine.refresh();
    expect((await shown(engine)).rect).toEqual(moved);
    expect(
      events.filter(({ type }) => type === 'step').map(({ step }) => step)
    ).toEqual(['intro', 'fab']);

    engine.back();
    await shown(engine);
    await engine.start('welcome', { restart: true });
    await shown(engine);
    expect(
      events.filter(({ type }) => type === 'step').map(({ step }) => step)
    ).toEqual(['intro', 'fab', 'intro', 'intro']);
  });

  it('measures a still target less and less often, and quickly again after it moves', async () => {
    const { engine, targets, waits } = setup();
    await engine.start('welcome');
    await shown(engine);
    engine.next();
    await shown(engine);
    await eventually(() => waits.length >= 5);
    expect(waits.slice(0, 5)).toEqual([250, 500, 1000, 2000, 2000]);
    targets.set('fab', { ...box, y: 300 });
    const seen = waits.length;
    await eventually(() => waits.length >= seen + 2);
    expect(waits.slice(seen, seen + 2)).toEqual([250, 500]);
  });

  describe('optional steps', () => {
    const optional: Tour = {
      id: 'optional',
      version: 1,
      steps: [
        { id: 'a', title: 'A' },
        { id: 'gone', target: 'gone', title: 'Gone', optional: true },
        { id: 'fab', target: 'fab', title: 'Fab' },
        { id: 'tail', target: 'gone', title: 'Tail', optional: true },
      ],
    };

    it('skips a missing optional step going forward, and reports it', async () => {
      const { engine, events } = setup({ tours: [optional] });
      await engine.start('optional');
      await shown(engine);
      engine.next();
      expect((await shown(engine)).index).toBe(2);
      expect(events).toContainEqual({
        type: 'missing',
        tour: 'optional',
        step: 'gone',
        index: 1,
      });
    });

    it('skips it going back too', async () => {
      const { engine } = setup({ tours: [optional] });
      await engine.start('optional');
      await shown(engine);
      engine.next();
      await shown(engine);
      engine.back();
      expect((await shown(engine)).index).toBe(0);
    });

    it('completes the tour when the missing optional step is the last', async () => {
      const { engine, events } = setup({ tours: [optional] });
      await engine.start('optional');
      await shown(engine);
      engine.next();
      await shown(engine);
      engine.next();
      await eventually(() => engine.getSnapshot().status === 'idle');
      expect(events.at(-1)).toMatchObject({
        type: 'end',
        reason: 'complete',
        step: 'tail',
      });
    });

    it('skips a missing optional first step in either direction', async () => {
      const first: Tour = {
        id: 'first',
        version: 1,
        steps: [
          { id: 'gone', target: 'gone', title: 'Gone', optional: true },
          { id: 'a', title: 'A' },
          { id: 'b', title: 'B' },
        ],
      };
      const { engine } = setup({ tours: [first] });
      await engine.start('first');
      expect((await shown(engine)).index).toBe(1);
      engine.back();
      expect((await shown(engine)).index).toBe(1);
      engine.next();
      expect((await shown(engine)).index).toBe(2);
      engine.back();
      expect((await shown(engine)).index).toBe(1);
    });
  });

  it('shows the step without a highlight when the target never appears', async () => {
    const { engine, events } = setup();
    await engine.start('welcome');
    await shown(engine);
    engine.next();
    engine.next();
    const phase = await shown(engine);
    expect(phase).toMatchObject({ index: 2, rect: null });
    expect(events).toContainEqual({
      type: 'missing',
      tour: 'welcome',
      step: 'list',
      index: 2,
    });
  });

  it('resumes saved progress and reports it', async () => {
    const { engine, events } = setup({
      saved: {
        'show-off:welcome': JSON.stringify({
          status: 'active',
          index: 1,
          version: 1,
        }),
      },
    });
    await engine.start('welcome');
    expect((await shown(engine)).index).toBe(1);
    expect(events[0]).toEqual({
      type: 'start',
      tour: 'welcome',
      step: 'fab',
      index: 1,
      resumed: true,
    });
  });

  it('starts from the first step with restart, whatever was saved', async () => {
    const { engine, events } = setup({
      saved: {
        'show-off:welcome': JSON.stringify({
          status: 'active',
          index: 2,
          version: 1,
        }),
      },
    });
    await engine.start('welcome', { restart: true });
    expect((await shown(engine)).index).toBe(0);
    expect(events[0]).toMatchObject({
      type: 'start',
      index: 0,
      resumed: false,
    });
  });

  it('ignores progress saved by another version', async () => {
    const { engine } = setup({
      saved: {
        'show-off:welcome': JSON.stringify({
          status: 'active',
          index: 1,
          version: 0,
        }),
      },
    });
    await engine.start('welcome');
    expect((await shown(engine)).index).toBe(0);
  });

  it('does not start a finished tour with once, but replays it without', async () => {
    const { engine } = setup({
      saved: {
        'show-off:welcome': JSON.stringify({
          status: 'skip',
          index: 1,
          version: 1,
        }),
      },
    });
    expect(await engine.start('welcome', { once: true })).toBe(false);
    expect(engine.getSnapshot().status).toBe('idle');
    expect(await engine.start('welcome')).toBe(true);
    expect((await shown(engine)).index).toBe(0);
  });

  it('saves a skip and keeps progress on stop', async () => {
    const { engine, storage, events } = setup();
    await engine.start('welcome');
    await shown(engine);
    engine.next();
    await shown(engine);
    engine.stop();
    await settle();
    expect(JSON.parse(storage.get('show-off:welcome') ?? '')).toMatchObject({
      status: 'active',
      index: 1,
    });
    await engine.start('welcome');
    await shown(engine);
    engine.skip();
    await settle();
    expect(JSON.parse(storage.get('show-off:welcome') ?? '')).toMatchObject({
      status: 'skip',
      index: 1,
    });
    expect(
      events
        .filter((event) => event.type === 'end')
        .map((event) => event.type === 'end' && event.reason)
    ).toEqual(['stop', 'skip']);
  });

  it('ends with an error when before rejects', async () => {
    const failure = new Error('sheet');
    const { engine, events } = setup({
      tours: [
        {
          id: 'sheet',
          version: 1,
          steps: [
            {
              id: 'open',
              title: 'Open',
              before: () => Promise.reject(failure),
            },
          ],
        },
      ],
    });
    await engine.start('sheet');
    await settle();
    expect(engine.getSnapshot().status).toBe('idle');
    expect(events.at(-1)).toEqual({
      type: 'end',
      tour: 'sheet',
      step: 'open',
      index: 0,
      reason: 'error',
      error: failure,
    });
  });

  it('aborts the previous step when the user moves on during before', async () => {
    const seen: AbortSignal[] = [];
    const { engine } = setup({
      tours: [
        {
          id: 'slow',
          version: 1,
          steps: [
            {
              id: 'a',
              title: 'A',
              before: (signal) => {
                seen.push(signal);
                return new Promise(() => {});
              },
            },
            { id: 'b', title: 'B' },
          ],
        },
      ],
    });
    await engine.start('slow');
    await settle();
    engine.skip();
    expect(seen[0]?.aborted).toBe(true);
  });

  it('moves on from a press step once, even when navigation also reports it', async () => {
    const { engine, navigation } = setup({
      tours: [
        {
          id: 'press',
          version: 1,
          steps: [
            { id: 'tap', screen: 'Home', title: 'Tap', advance: 'press' },
            { id: 'details', screen: 'Details', title: 'Details' },
            { id: 'last', title: 'Last' },
          ],
        },
      ],
    });
    await engine.start('press');
    await shown(engine);
    navigation.navigate('Details');
    engine.advanceFrom(0);
    expect((await shown(engine)).index).toBe(1);
  });

  it('moves on when a condition becomes true', async () => {
    const flag = { open: false };
    const { engine } = setup({
      tours: [
        {
          id: 'wait',
          version: 1,
          steps: [
            { id: 'open', title: 'Open it', advance: () => flag.open },
            { id: 'done', title: 'Done' },
          ],
        },
      ],
    });
    await engine.start('wait');
    await shown(engine);
    flag.open = true;
    expect((await shown(engine)).index).toBe(1);
  });

  it('waits for navigation to be ready before its screen timeout starts', async () => {
    const { engine, route, navigation } = setup({
      tours: [
        {
          id: 'late',
          version: 1,
          steps: [{ id: 'a', screen: 'List', title: 'A' }],
        },
      ],
    });
    const state = { ready: false };
    navigation.ready = () => state.ready;
    const navigate = navigation.navigate;
    navigation.navigate = (screen) => {
      if (state.ready) navigate(screen);
    };
    await engine.start('late');
    await settle();
    expect(engine.getSnapshot().status).toBe('moving');
    state.ready = true;
    expect((await shown(engine)).index).toBe(0);
    expect(route.current).toBe('List');
  });

  it('stops when navigation is never ready', async () => {
    const { engine, events, navigation } = setup({
      tours: [
        {
          id: 'never',
          version: 1,
          steps: [{ id: 'a', screen: 'List', title: 'A' }],
        },
      ],
    });
    navigation.ready = () => false;
    await engine.start('never');
    await eventually(() => engine.getSnapshot().status === 'idle');
    expect(events.at(-1)).toMatchObject({ type: 'end', reason: 'stop' });
  });

  it('stops when the step screen never becomes focused', async () => {
    const { engine, events, navigation } = setup({
      tours: [
        {
          id: 'away',
          version: 1,
          steps: [{ id: 'a', screen: 'Ghost', title: 'A' }],
        },
      ],
    });
    navigation.navigate = () => {};
    await engine.start('away');
    await eventually(() => engine.getSnapshot().status === 'idle');
    expect(events.at(-1)).toMatchObject({ type: 'end', reason: 'stop' });
    expect(TIMEOUT).toBeGreaterThan(0);
  });
});
