import { Pressable, Text, View } from 'react-native';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import {
  ShowOffProvider,
  defineTour,
  useShowOff,
  useShowOffTarget,
  type TooltipProps,
  type Tour,
  type ShowOffButtonProps,
  type ShowOffProviderProps,
  type ShowOffEvent,
  type ShowOffTheme,
} from './index';

const tour = defineTour({
  id: 'welcome',
  version: 1,
  steps: [
    { id: 'hello', title: 'Welcome', body: 'A short tour.' },
    {
      id: 'create',
      target: 'create',
      title: 'Create',
      body: 'Start anything here.',
    },
  ],
});

const press = defineTour({
  id: 'press',
  version: 1,
  steps: [
    { id: 'tap', target: 'create', title: 'Tap it', advance: 'press' },
    { id: 'after', title: 'Nice' },
  ],
});

type Box = [number, number, number, number];

/**
 * The test renderer has no native views: refs point at the mocked View class,
 * whose measureInWindow never calls back. Give it a fixed box instead.
 */
function place(testID: string, box: Box) {
  const mock = screen.getByTestId(testID).parent?.instance as {
    measureInWindow: (callback: (...values: Box) => void) => void;
  };
  mock.measureInWindow = (callback) => callback(...box);
}

function Screen() {
  const target = useShowOffTarget('create');
  const controls = useShowOff();
  return (
    <View>
      <Pressable ref={target} testID="create" onPress={() => {}}>
        <Text>New</Text>
      </Pressable>
      <Text testID="current">{controls.step?.id ?? 'none'}</Text>
      <Pressable testID="start" onPress={() => controls.start('welcome')} />
      <Pressable testID="start-press" onPress={() => controls.start('press')} />
    </View>
  );
}

function setup(
  props: {
    tours?: Tour[];
    tooltip?: (props: TooltipProps) => React.ReactNode;
    theme?: Partial<ShowOffTheme>;
    extra?: Partial<ShowOffProviderProps>;
  } = {}
) {
  const events: ShowOffEvent[] = [];
  render(
    <ShowOffProvider
      tours={props.tours ?? [tour, press]}
      onEvent={(event) => events.push(event)}
      {...(props.tooltip ? { tooltip: props.tooltip } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      {...props.extra}
    >
      <Screen />
    </ShowOffProvider>
  );
  place('show-off-root', [0, 0, 400, 800]);
  place('create', [20, 100, 120, 44]);
  fireEvent(screen.getByTestId('show-off-root'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } },
  });
  return { events };
}

describe('ShowOffProvider', () => {
  it('shows Done and publishes one completion when the trailing step is excluded', async () => {
    const { events } = setup({
      tours: [
        {
          ...tour,
          steps: [
            { id: 'excluded-first', title: 'Hidden first', when: () => false },
            { id: 'eligible', title: 'You are all set' },
            { id: 'excluded-last', title: 'Hidden last', when: () => false },
          ],
        },
      ],
    });
    fireEvent.press(screen.getByTestId('start'));
    expect(await screen.findByText('Done')).toBeOnTheScreen();
    expect(screen.getByText('1 of 1')).toBeOnTheScreen();
    expect(screen.queryByTestId('show-off-back')).toBeNull();
    expect(screen.queryByTestId('show-off-skip')).toBeNull();
    fireEvent.press(screen.getByText('Done'));
    expect(events.filter(({ type }) => type === 'end')).toEqual([
      {
        type: 'end',
        reason: 'complete',
        tour: 'welcome',
        step: 'eligible',
        index: 1,
      },
    ]);
  });

  it('walks through a tour with the built-in tooltip', async () => {
    const { events } = setup();
    fireEvent.press(screen.getByTestId('start'));
    expect(await screen.findByText('Welcome')).toBeOnTheScreen();
    expect(screen.getByText('1 of 2')).toBeOnTheScreen();

    fireEvent.press(screen.getByTestId('show-off-next'));
    expect(await screen.findByText('Start anything here.')).toBeOnTheScreen();
    expect(
      screen.getByTestId('current', { includeHiddenElements: true })
    ).toHaveTextContent('create');

    fireEvent.press(screen.getByText('Done'));
    await waitFor(() =>
      expect(screen.queryByText('Create')).not.toBeOnTheScreen()
    );
    expect(events.map((event) => event.type)).toEqual([
      'start',
      'step',
      'step',
      'end',
    ]);
    expect(events.at(-1)).toMatchObject({ reason: 'complete' });
  });

  it('points the built-in tooltip at its target, and not on a centred step', async () => {
    setup();
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    fireEvent(screen.getByText('Welcome'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 120 } },
    });
    expect(screen.queryByTestId('show-off-caret')).toBeNull();
    fireEvent.press(screen.getByTestId('show-off-next'));
    await screen.findByText('Start anything here.');
    fireEvent(screen.getByText('Create'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 120 } },
    });
    expect(await screen.findByTestId('show-off-caret')).toBeTruthy();
  });

  it('blocks the app and hides it from screen readers during a step', async () => {
    setup();
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    expect(screen.getByTestId('show-off-blocker')).toBeOnTheScreen();
    expect(screen.queryByTestId('create')).toBeNull();
    expect(
      screen.getByTestId('create', { includeHiddenElements: true })
    ).toBeTruthy();
  });

  it('skips from the tooltip', async () => {
    const { events } = setup();
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    fireEvent.press(screen.getByTestId('show-off-skip'));
    await waitFor(() =>
      expect(screen.queryByText('Welcome')).not.toBeOnTheScreen()
    );
    expect(events.at(-1)).toMatchObject({
      type: 'end',
      reason: 'skip',
      step: 'hello',
    });
  });

  it('opens the hole and moves on when the highlighted control is pressed', async () => {
    setup();
    fireEvent.press(screen.getByTestId('start-press'));
    await screen.findByText('Tap it');
    expect(screen.queryByTestId('show-off-next')).not.toBeOnTheScreen();
    expect(screen.getAllByTestId('show-off-band')).toHaveLength(4);
    expect(screen.getByTestId('create')).toBeOnTheScreen();

    const root = screen.getByTestId('show-off-root');
    const touch = { nativeEvent: { pageX: 60, pageY: 120 } };
    fireEvent(root, 'touchStart', touch);
    fireEvent(root, 'touchEnd', touch);
    expect(await screen.findByText('Nice')).toBeOnTheScreen();
  });

  it('only listens to touches during a press step', async () => {
    setup();
    const root = () => screen.getByTestId('show-off-root');
    expect(root().props.onTouchEnd).toBeUndefined();
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    expect(root().props.onTouchEnd).toBeUndefined();
    fireEvent.press(screen.getByTestId('show-off-skip'));
    fireEvent.press(screen.getByTestId('start-press'));
    await screen.findByText('Tap it');
    expect(root().props.onTouchEnd).toEqual(expect.any(Function));
  });

  it('falls back to Next when a press step control is off screen', async () => {
    setup();
    place('create', [20, -400, 120, 44]);
    fireEvent.press(screen.getByTestId('start-press'));
    await screen.findByText('Tap it');
    fireEvent.press(screen.getByTestId('show-off-next'));
    expect(await screen.findByText('Nice')).toBeOnTheScreen();
  });

  it('ignores a press outside the highlighted control', async () => {
    setup();
    fireEvent.press(screen.getByTestId('start-press'));
    await screen.findByText('Tap it');
    const root = screen.getByTestId('show-off-root');
    const touch = { nativeEvent: { pageX: 300, pageY: 600 } };
    fireEvent(root, 'touchStart', touch);
    fireEvent(root, 'touchEnd', touch);
    await act(
      () => new Promise<void>((resolve) => setTimeout(() => resolve(), 20))
    );
    expect(screen.getByText('Tap it')).toBeOnTheScreen();
  });

  it('uses the system font with semibold titles by default', async () => {
    setup();
    fireEvent.press(screen.getByTestId('start'));
    expect(await screen.findByText('Welcome')).toHaveStyle({
      fontWeight: '600',
    });
    expect(screen.getByText('A short tour.')).not.toHaveStyle({
      fontWeight: '600',
    });
  });

  it('uses given fonts as they are', async () => {
    setup({
      theme: {
        fonts: {
          title: 'Brand-Bold',
          body: 'Brand-Regular',
          button: 'Brand-Medium',
        },
      },
    });
    fireEvent.press(screen.getByTestId('start'));
    const title = await screen.findByText('Welcome');
    expect(title).toHaveStyle({ fontFamily: 'Brand-Bold' });
    expect(title).not.toHaveStyle({ fontWeight: '600' });
    expect(screen.getByText('A short tour.')).toHaveStyle({
      fontFamily: 'Brand-Regular',
    });
    expect(screen.getByText('Next')).toHaveStyle({
      fontFamily: 'Brand-Medium',
    });
  });

  it('draws a ring around the highlight only when the theme asks for one', async () => {
    setup({ theme: { ring: '#FFFFFF' } });
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    expect(screen.getByTestId('show-off-ring')).toBeTruthy();
  });

  it('draws no ring by default', async () => {
    setup();
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    expect(screen.queryByTestId('show-off-ring')).toBeNull();
  });

  it('runs a step action after ending the tour as completed', async () => {
    const order: string[] = [];
    const finale = defineTour({
      id: 'welcome',
      version: 1,
      steps: [
        {
          id: 'last',
          title: 'All set',
          action: {
            label: 'Create my routine',
            onPress: () => order.push(`action, tour ${order.length}`),
          },
        },
      ],
    });
    const { events } = setup({ tours: [finale] });
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('All set');
    expect(screen.getByTestId('show-off-next')).toHaveTextContent('Done');
    fireEvent.press(screen.getByText('Create my routine'));
    await waitFor(() =>
      expect(screen.queryByText('All set')).not.toBeOnTheScreen()
    );
    expect(order).toEqual(['action, tour 0']);
    expect(events.map((event) => event.type)).toEqual([
      'start',
      'step',
      'action',
      'end',
    ]);
    expect(events.at(-1)).toMatchObject({ reason: 'complete' });
  });

  it('draws the built-in tooltip buttons with the app’s own button', async () => {
    const seen: string[] = [];
    function Button({ role, variant, label, onPress }: ShowOffButtonProps) {
      seen.push(`${role}:${variant}`);
      return (
        <Pressable testID={`app-${role}`} onPress={onPress}>
          <Text>{label.toUpperCase()}</Text>
        </Pressable>
      );
    }
    setup({ extra: { button: Button } });
    fireEvent.press(screen.getByTestId('start'));
    expect(await screen.findByText('NEXT')).toBeOnTheScreen();
    expect(seen).toEqual(
      expect.arrayContaining(['skip:secondary', 'next:primary'])
    );
    fireEvent.press(screen.getByTestId('app-next'));
    expect(await screen.findByText('BACK')).toBeOnTheScreen();
    expect(screen.getByText('DONE')).toBeOnTheScreen();
    expect(screen.queryByTestId('show-off-next')).toBeNull();
  });

  it('plays haptics for each step and for the end the user chose', async () => {
    const haptics = jest.fn();
    setup({ extra: { haptics } });
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    fireEvent.press(screen.getByTestId('show-off-next'));
    await screen.findByText('Start anything here.');
    fireEvent.press(screen.getByText('Done'));
    await waitFor(() => expect(haptics).toHaveBeenCalledTimes(3));
    expect(haptics.mock.calls.flat()).toEqual(['step', 'step', 'complete']);

    fireEvent.press(screen.getByTestId('start-press'));
    await screen.findByText('Tap it');
    fireEvent.press(screen.getByTestId('show-off-skip'));
    await waitFor(() => expect(haptics).toHaveBeenLastCalledWith('skip'));
  });

  it('still walks through a tour with motion turned off', async () => {
    setup({ extra: { motion: false } });
    fireEvent.press(screen.getByTestId('start'));
    await screen.findByText('Welcome');
    fireEvent.press(screen.getByTestId('show-off-next'));
    expect(await screen.findByText('Start anything here.')).toBeOnTheScreen();
  });

  it('renders a custom tooltip', async () => {
    setup({
      tooltip: ({ step, next }) => (
        <Pressable testID="custom" onPress={next}>
          <Text>{`custom ${step.title}`}</Text>
        </Pressable>
      ),
    });
    fireEvent.press(screen.getByTestId('start'));
    expect(await screen.findByText('custom Welcome')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('custom'));
    expect(await screen.findByText('custom Create')).toBeOnTheScreen();
  });
});

describe('hooks outside a provider', () => {
  it('lets targets render, so screens can be tested on their own', () => {
    function Lonely() {
      const ref = useShowOffTarget('alone');
      return <View ref={ref} testID="alone" />;
    }
    render(<Lonely />);
    expect(screen.getByTestId('alone')).toBeOnTheScreen();
  });

  it('warns when the target is not a host view', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    function Odd() {
      const ref = useShowOffTarget('odd');
      ref({ notAView: true });
      return null;
    }
    render(<Odd />);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('The target "odd" is not a host view')
    );
    warn.mockRestore();
  });

  it('gives inactive controls that warn when a tour is started', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const result: { started?: boolean } = {};
    function Replay() {
      const controls = useShowOff();
      return (
        <Pressable
          testID="replay"
          onPress={async () => {
            result.started = await controls.start('welcome');
          }}
        >
          <Text>{controls.tour ?? 'no tour'}</Text>
        </Pressable>
      );
    }
    render(<Replay />);
    expect(screen.getByText('no tour')).toBeOnTheScreen();
    fireEvent.press(screen.getByTestId('replay'));
    await waitFor(() => expect(result.started).toBe(false));
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('outside ShowOffProvider')
    );
    warn.mockRestore();
  });
});
