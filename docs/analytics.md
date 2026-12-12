# Tour analytics

Show-Off emits events in your app. Your destination stores the data and shows
the reports. Nothing is collected until you attach a callback to the provider.

```tsx
import { createShowOffReporter, ShowOffProvider } from '@applauselab/show-off';

const report = createShowOffReporter(googleAnalytics, sentry);

<ShowOffProvider tours={tours} onEvent={report} onDiagnostic={report}>
  {children}
</ShowOffProvider>;
```

Use any combination of the sinks below. The reporter starts delivery to each
sink independently and catches thrown errors and rejected promises. It doesn't
queue or retry events, or guarantee that asynchronous requests finish in order.
Use your SDK's queue or add your own batching and retry policy as needed. To
handle delivery failures, catch and report them inside the relevant sink. Pass
an error handler to your transport if you need delivery confirmation.

The [Expo example](../example-expo) has a local **Tour events** viewer. Run the
welcome tour and tap **Done** to see a single completion. Run **Run diagnostics
demo** to see a `target-not-registered` diagnostic. The viewer keeps the latest
50 events for that app session and makes no network requests.

## What the events look like

```json
{
  "name": "show_off_tour_completed",
  "properties": {
    "schema_version": 1,
    "tour_id": "welcome",
    "step_id": "modal",
    "step_index": 4,
    "reason": "complete"
  }
}
```

The lifecycle event names are `show_off_tour_started`, `show_off_step_viewed`,
`show_off_target_missing`, `show_off_action_pressed`, `show_off_tour_completed`,
`show_off_tour_skipped`, `show_off_tour_stopped`, and `show_off_tour_failed`.
`show_off_diagnostic` includes `elapsed_ms`, `reason`, and `target_id` for a
target failure. A tour start includes `resumed` (`1` or `0`). If you attach
both callbacks, a missing target may produce a lifecycle event and a
diagnostic; count only the lifecycle event when measuring missing targets.

Build a funnel from `show_off_tour_started` to `show_off_tour_completed`,
filtering both by `tour_id`. Use `show_off_step_viewed` to investigate
drop-off, and report skips separately. For a first-start funnel, filter the
start event to `resumed = 0`. If you need per-attempt funnels across replay or
resume, add your own attempt identifier at the app's analytics boundary.

Use static tour, step, and target IDs. The formatter omits raw errors, route
parameters, and view content. Use your app's existing consent and identity
settings before forwarding events.

## Google Analytics 4 via Firebase Analytics

Add Firebase Analytics to your app and connect it to your GA4 property.
React Native Firebase needs a development or production build, because its
native modules are not available in Expo Go.

```ts
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import type { ShowOffTelemetrySink } from '@applauselab/show-off';

const googleAnalytics: ShowOffTelemetrySink = ({ name, properties }) => {
  if (name === 'show_off_diagnostic') return;
  return logEvent(getAnalytics(), name, properties);
};
```

Enable Firebase Analytics debug mode on your device. In GA4, open
**DebugView**, tap Done in the tour, and look for `show_off_tour_completed`.
Register `tour_id` as an event-scoped custom dimension to use it in
**Explore → Funnel exploration**. Register `step_id` if you want to filter
individual steps. Custom dimensions can take time to appear in reports.

## PostHog

Use the PostHog client already configured in your React Native app.

```ts
import type { ShowOffTelemetrySink } from '@applauselab/show-off';

const posthogTourEvents: ShowOffTelemetrySink = ({ name, properties }) => {
  posthog.capture(name, properties);
};
```

Open **Activity** and verify `show_off_tour_completed`. In **Insights**, create a
**Funnel** from `show_off_tour_started` to `show_off_tour_completed`, filtered
by `tour_id` on both steps. Break down by tour if you track several.

## Sentry

Initialize Sentry in your app before wiring the sink. This example captures
navigation failures and failed tours. Ordinary skips and missing targets are
breadcrumbs, which avoids creating issues for expected behavior.

```ts
import * as Sentry from '@sentry/react-native';
import type { ShowOffTelemetrySink } from '@applauselab/show-off';

const sentry: ShowOffTelemetrySink = ({ name, properties }) => {
  const reason = properties.reason;
  if (
    name === 'show_off_tour_failed' ||
    (name === 'show_off_diagnostic' &&
      (reason === 'navigation-not-ready' || reason === 'screen-not-focused'))
  ) {
    Sentry.captureMessage(`Show-Off: ${reason}`, {
      level: 'warning',
      tags: { show_off_tour: properties.tour_id },
      extra: properties,
    });
    return;
  }
  Sentry.addBreadcrumb({ category: 'show-off', message: name, data: properties });
};
```

In a test build, point a tour step at a route that will never focus. Open
**Issues**, select the warning, and inspect its **Breadcrumbs** and extra
data. Filter issues by the `show_off_tour` tag. Use GA4 or PostHog alongside
Sentry if you also want a completion funnel.

## SigNoz via OpenTelemetry

Send the event to your app backend using the custom endpoint recipe below.
Configure an OpenTelemetry LoggerProvider on the server to export logs over
OTLP to your SigNoz instance or collector. Keep ingestion credentials on the
server. After authenticating the request and validating the payload:

```ts
import { logs } from '@opentelemetry/api-logs';
import type { ShowOffTelemetry } from '@applauselab/show-off';

const logger = logs.getLogger('show-off');

function recordTourEvent(event: ShowOffTelemetry) {
  logger.emit({ body: event.name, attributes: event.properties });
}
```

In **Logs Explorer**, find `show_off_tour_completed` by filtering the log
body. For a stalled-step view, filter the body to `show_off_diagnostic` and
group by the `reason` attribute. Inspect `elapsed_ms` on a log to see how
long the step waited.

## Custom endpoint

Use your app's authenticated HTTP client and post the formatter's output
unchanged. This example assumes that `fetchWithSession` adds the app's
credentials and that the server accepts JSON.

```ts
import type { ShowOffTelemetrySink } from '@applauselab/show-off';

const sendToBackend: ShowOffTelemetrySink = async (event) => {
  const response = await fetchWithSession('/analytics/tour-events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event),
  });
  if (!response.ok) throw new Error(`Tour event failed: ${response.status}`);
};
```

Validate `schema_version`, `name`, and the properties on the server. Tap Done
and check that the receiving service records one `show_off_tour_completed`
event. For example, if you store the fields as columns:

```sql
SELECT tour_id, COUNT(*) AS completions
FROM tour_events
WHERE name = 'show_off_tour_completed'
GROUP BY tour_id;
```
