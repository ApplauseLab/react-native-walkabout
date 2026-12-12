import type { ReactNode } from 'react';
import { Surface } from './hosts/Surface';
import type { Tour } from './types';

export { ShowOffProvider, type ShowOffProviderProps } from './ShowOffProvider';
export {
  useShowOff,
  useShowOffTarget,
  type ShowOffControls,
  type ShowOffTargetRef,
} from './hooks';
export type { Measurable, Scrollable } from './targets/targets';
export {
  createShowOffReporter,
  formatShowOffEvent,
  type ShowOffTelemetry,
  type ShowOffTelemetrySink,
} from './telemetry';
export type {
  EndReason,
  Rect,
  Screen,
  Step,
  TooltipProps,
  Tour,
  ShowOffButton,
  ShowOffButtonProps,
  ShowOffDiagnostic,
  ShowOffEvent,
  ShowOffEventBase,
  ShowOffFonts,
  ShowOffHaptic,
  ShowOffInsets,
  ShowOffLabels,
  ShowOffMotion,
  ShowOffNavigation,
  ShowOffStorage,
  ShowOffTheme,
  ShowOffTooltip,
} from './types';

/**
 * Draws tours inside a native modal (a `<Modal>` or a native-stack screen with
 * `presentation: 'modal'`), which renders above the provider. Wrap the modal's content.
 */
export function ShowOffHost({ children }: { children: ReactNode }) {
  return <Surface root={false}>{children}</Surface>;
}

/** Declares a tour with full type checking. Returns it unchanged. */
export function defineTour<const T extends Tour>(tour: T): T {
  return tour;
}
