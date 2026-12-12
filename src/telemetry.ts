import type { EndReason, ShowOffDiagnostic, ShowOffEvent } from './types';

const END_NAMES = {
  complete: 'show_off_tour_completed',
  skip: 'show_off_tour_skipped',
  stop: 'show_off_tour_stopped',
  error: 'show_off_tour_failed',
} as const satisfies Record<EndReason, string>;

const EVENT_NAMES = {
  start: 'show_off_tour_started',
  step: 'show_off_step_viewed',
  missing: 'show_off_target_missing',
  action: 'show_off_action_pressed',
} as const;

/** JSON-safe event for analytics tools and log collectors. */
export type ShowOffTelemetry = {
  name:
    | (typeof EVENT_NAMES)[keyof typeof EVENT_NAMES]
    | (typeof END_NAMES)[EndReason]
    | 'show_off_diagnostic';
  properties: {
    schema_version: 1;
    tour_id: string;
    step_id: string;
    step_index: number;
    resumed?: 0 | 1;
    reason?: EndReason | ShowOffDiagnostic['reason'];
    target_id?: string;
    elapsed_ms?: number;
  };
};

/** Formats lifecycle events and diagnostics without copying errors or app data. */
export function formatShowOffEvent(
  event: ShowOffEvent | ShowOffDiagnostic
): ShowOffTelemetry {
  const properties: ShowOffTelemetry['properties'] = {
    schema_version: 1,
    tour_id: event.tour,
    step_id: event.step,
    step_index: event.index,
  };
  if ('elapsedMs' in event) {
    properties.reason = event.reason;
    properties.elapsed_ms = event.elapsedMs;
    if ('target' in event) properties.target_id = event.target;
    return { name: 'show_off_diagnostic', properties };
  }
  if (event.type === 'end') {
    properties.reason = event.reason;
    return { name: END_NAMES[event.reason], properties };
  }
  if (event.type === 'start') properties.resumed = event.resumed ? 1 : 0;
  return { name: EVENT_NAMES[event.type], properties };
}

export type ShowOffTelemetrySink = (
  event: ShowOffTelemetry
) => void | PromiseLike<unknown>;

/**
 * Adapts one or more app-owned sinks to `onEvent` and `onDiagnostic`.
 * Delivery is best effort; a throwing or rejecting sink cannot block another.
 */
export function createShowOffReporter(...sinks: ShowOffTelemetrySink[]) {
  return (input: ShowOffEvent | ShowOffDiagnostic): void => {
    const { name, properties } = formatShowOffEvent(input);
    for (const sink of sinks) {
      Promise.resolve()
        .then(() => sink({ name, properties: { ...properties } }))
        .catch(() => {});
    }
  };
}
