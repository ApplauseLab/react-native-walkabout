import type { ReactNode } from 'react';
import { Surface } from './hosts/Surface';
import type { Tour } from './types';

export {
  WalkaboutProvider,
  type WalkaboutProviderProps,
} from './WalkaboutProvider';
export {
  useWalkabout,
  useWalkaboutTarget,
  type WalkaboutControls,
  type WalkaboutTargetRef,
} from './hooks';
export type { Measurable, Scrollable } from './targets/targets';
export type {
  EndReason,
  Rect,
  Screen,
  Step,
  TooltipProps,
  Tour,
  WalkaboutButton,
  WalkaboutButtonProps,
  WalkaboutEvent,
  WalkaboutEventBase,
  WalkaboutFonts,
  WalkaboutHaptic,
  WalkaboutInsets,
  WalkaboutLabels,
  WalkaboutMotion,
  WalkaboutNavigation,
  WalkaboutStorage,
  WalkaboutTheme,
  WalkaboutTooltip,
} from './types';

/**
 * Draws tours inside a native modal (a `<Modal>` or a native-stack screen with
 * `presentation: 'modal'`), which renders above the provider. Wrap the modal's content.
 */
export function WalkaboutHost({ children }: { children: ReactNode }) {
  return <Surface root={false}>{children}</Surface>;
}

/** Declares a tour with full type checking. Returns it unchanged. */
export function defineTour<const T extends Tour>(tour: T): T {
  return tour;
}
