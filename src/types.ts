export interface Point {
  x: number;
  y: number;
}

/** A box of the grid, in viewport pixels. */
export interface GridTile {
  x: number;
  y: number;
  col: number;
  row: number;
}

/** A box with its start time: 0 (appears first) to 1 (appears last). */
export interface Tile extends GridTile {
  order: number;
}

/** x, y, width, height in viewport pixels. */
export type Rect = [number, number, number, number];
