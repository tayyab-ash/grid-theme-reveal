import type { GridTile, Rect } from "./types.js";

/** How a single box appears. */
export type RevealStyle =
  | "grow" // grows from its centre
  | "corner" // grows from its top-left corner
  | "flip"; // widens from a thin line, like a card turning over

export const STYLES: readonly RevealStyle[] = ["grow", "corner", "flip"];

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** The area a box covers at `progress` (0 to 1), or null while it is still hidden. */
export function boxShape(style: RevealStyle, tile: GridTile, progress: number, tileSize: number): Rect | null {
  if (progress <= 0) return null;
  // Slightly oversized when done, so neighbouring boxes leave no hairline gaps.
  if (progress >= 1) return [tile.x - 0.5, tile.y - 0.5, tileSize + 1, tileSize + 1];
  const eased = easeOutCubic(progress);

  switch (style) {
    case "grow": {
      const size = tileSize * eased;
      return [tile.x + (tileSize - size) / 2, tile.y + (tileSize - size) / 2, size, size];
    }
    case "corner": {
      const size = tileSize * eased;
      return [tile.x, tile.y, size, size];
    }
    case "flip": {
      const width = tileSize * eased;
      return [tile.x + (tileSize - width) / 2, tile.y, width, tileSize];
    }
  }
}
