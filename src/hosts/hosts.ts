import type { Point, Size } from '../geometry/geometry';
import { measure, type Measurable } from '../targets/targets';

export type Layer = { key: number; origin: Point; size: Size };

/**
 * Views the tour can be drawn in: the provider's own, always at the bottom,
 * and any `WalkaboutHost` inside a native modal. The last one mounted draws.
 */
export class Hosts {
  #layers: readonly Layer[] = [];
  #nodes = new Map<number, () => Measurable | null>();
  #listeners = new Set<() => void>();

  getSnapshot = (): readonly Layer[] => this.#layers;

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  active(): Layer | undefined {
    return this.#layers.at(-1);
  }

  add(key: number, root: boolean, node: () => Measurable | null): () => void {
    const layer: Layer = {
      key,
      origin: { x: 0, y: 0 },
      size: { width: 0, height: 0 },
    };
    this.#nodes.set(key, node);
    this.#set(root ? [layer, ...this.#layers] : [...this.#layers, layer]);
    return () => {
      this.#nodes.delete(key);
      this.#set(this.#layers.filter((item) => item.key !== key));
    };
  }

  /**
   * Measures the active layer again. Called with every target measurement,
   * because a modal's layer can move (slide in) without a layout event.
   */
  async measure(): Promise<Layer | undefined> {
    const layer = this.active();
    if (!layer) return undefined;
    const rect = await measure(this.#nodes.get(layer.key)?.());
    if (rect)
      this.update(
        layer.key,
        { x: rect.x, y: rect.y },
        { width: rect.width, height: rect.height }
      );
    return this.#layers.find((item) => item.key === layer.key);
  }

  update(key: number, origin: Point, size: Size): void {
    const current = this.#layers.find((layer) => layer.key === key);
    if (
      !current ||
      (current.origin.x === origin.x &&
        current.origin.y === origin.y &&
        current.size.width === size.width &&
        current.size.height === size.height)
    ) {
      return;
    }
    this.#set(
      this.#layers.map((layer) =>
        layer.key === key ? { key, origin, size } : layer
      )
    );
  }

  #set(layers: readonly Layer[]): void {
    this.#layers = layers;
    this.#listeners.forEach((listener) => listener());
  }
}
