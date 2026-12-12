import { createShowOffReporter, formatShowOffEvent } from './telemetry';
import type { ShowOffEvent } from './types';

const step = { tour: 'welcome', step: 'finish', index: 4 };

it.each([
  ['complete', 'show_off_tour_completed'],
  ['skip', 'show_off_tour_skipped'],
  ['stop', 'show_off_tour_stopped'],
] as const)('maps %s to a distinct event', (reason, name) => {
  expect(formatShowOffEvent({ ...step, type: 'end', reason })).toEqual({
    name,
    properties: {
      schema_version: 1,
      tour_id: 'welcome',
      step_id: 'finish',
      step_index: 4,
      reason,
    },
  });
});

it('formats a diagnostic and drops extra app and error data', () => {
  const diagnostic = {
    ...step,
    reason: 'target-not-registered' as const,
    target: 'invite-button',
    elapsedMs: 1000,
    params: { token: 'private' },
  };
  expect(formatShowOffEvent(diagnostic)).toEqual({
    name: 'show_off_diagnostic',
    properties: {
      schema_version: 1,
      tour_id: 'welcome',
      step_id: 'finish',
      step_index: 4,
      reason: 'target-not-registered',
      elapsed_ms: 1000,
      target_id: 'invite-button',
    },
  });
  expect(
    formatShowOffEvent({
      ...step,
      type: 'end',
      reason: 'error',
      error: new Error('private'),
    }).properties
  ).not.toHaveProperty('error');
});

it('isolates rejecting and throwing sinks and delivers events in order', async () => {
  const receive = jest.fn();
  const reporter = createShowOffReporter(
    (event) => {
      event.properties.tour_id = 'changed';
      throw new Error('offline');
    },
    async () => {
      throw new Error('offline');
    },
    receive
  );
  const input: ShowOffEvent[] = [
    { ...step, type: 'start', resumed: true },
    { ...step, type: 'step' },
    { ...step, type: 'end', reason: 'complete' },
  ];
  input.forEach(reporter);
  expect(receive).not.toHaveBeenCalled();
  await Promise.resolve();
  expect(receive.mock.calls).toEqual(
    input.map((event) => [formatShowOffEvent(event)])
  );
  expect(receive.mock.calls[0]?.[0].properties.resumed).toBe(1);
});
