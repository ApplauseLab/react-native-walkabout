import { createContext } from 'react';
import type { Engine } from './engine/engine';
import type { Hosts } from './hosts/hosts';
import type { Targets } from './targets/targets';
import type {
  ShowOffButton,
  ShowOffInsets,
  ShowOffLabels,
  ShowOffMotion,
  ShowOffTheme,
  ShowOffTooltip,
} from './types';

/** Created once per provider and never replaced, so targets never re-render. */
export type Core = { engine: Engine; targets: Targets; hosts: Hosts };

/** What the overlay draws with. Changes with the provider's props. */
export type Look = {
  theme: ShowOffTheme;
  labels: ShowOffLabels;
  tooltip: ShowOffTooltip;
  /** Undefined draws the built-in buttons. */
  button: ShowOffButton | undefined;
  insets: ShowOffInsets;
  motion: ShowOffMotion;
};

export const CoreContext = createContext<Core | null>(null);
export const LookContext = createContext<Look | null>(null);
