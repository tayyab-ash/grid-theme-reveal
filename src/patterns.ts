import type { GridTile, Point, Tile } from "./types.js";

/** The order the boxes appear in. */
export type RevealPattern =
  | "switch" // a round wave from the origin (usually the theme button)
  | "center" // a round wave from the middle of the screen
  | "diamond" // a diamond-shaped wave from the origin, measured in grid steps
  | "diagonal" // a sweep from the top-left corner to the bottom-right
  | "scanline" // row by row from the top, left to right, like a printer
  | "rain" // each column fills top to bottom, starting at random moments
  | "spiral" // a square spiral winding out from the centre
  | "checkerboard" // every other box first, then the gaps
  | "clusters" // patches that spread from a few random points
  | "random"; // boxes pop in anywhere

export const PATTERNS: readonly RevealPattern[] = [
  "switch",
  "center",
  "diamond",
  "diagonal",
  "scanline",
  "rain",
  "spiral",
  "checkerboard",
  "clusters",
  "random",
];

/**
 * Gives every box a start time from 0 (first) to 1 (last) for a pattern.
 * Pure apart from the randomness some patterns use, so it can be tested without a browser.
 */
export function orderTiles(
  pattern: RevealPattern,
  tiles: readonly GridTile[],
  origin: Point,
  viewport: { width: number; height: number },
  tileSize: number,
): Tile[] {
  if (tiles.length === 0) return [];
  const cols = Math.max(...tiles.map((t) => t.col)) + 1;
  const rows = Math.max(...tiles.map((t) => t.row)) + 1;
  const center = { x: viewport.width / 2, y: viewport.height / 2 };
  const centerOf = (t: GridTile) => ({ x: t.x + tileSize / 2, y: t.y + tileSize / 2 });
  const tileAt = (p: Point) => ({
    col: tiles.reduce((best, t) => (Math.abs(centerOf(t).x - p.x) < Math.abs(centerOf(best).x - p.x) ? t : best)).col,
    row: tiles.reduce((best, t) => (Math.abs(centerOf(t).y - p.y) < Math.abs(centerOf(best).y - p.y) ? t : best)).row,
  });

  // Each pattern gives a raw value per box; they are scaled to 0–1 at the end.
  let raw: (t: GridTile) => number;
  switch (pattern) {
    case "switch":
    case "center": {
      const from = pattern === "center" ? center : origin;
      raw = (t) => Math.hypot(centerOf(t).x - from.x, centerOf(t).y - from.y);
      break;
    }
    case "diamond": {
      const from = tileAt(origin);
      raw = (t) => Math.abs(t.col - from.col) + Math.abs(t.row - from.row);
      break;
    }
    case "diagonal":
      raw = (t) => t.col + t.row;
      break;
    case "scanline":
      raw = (t) => t.row * cols + t.col;
      break;
    case "rain": {
      const columnStart = Array.from({ length: cols }, () => Math.random() * rows);
      raw = (t) => columnStart[t.col] + t.row;
      break;
    }
    case "spiral": {
      const from = tileAt(center);
      raw = (t) => {
        const dc = t.col - from.col;
        const dr = t.row - from.row;
        const ring = Math.max(Math.abs(dc), Math.abs(dr));
        const turn = (Math.atan2(dr, dc) + Math.PI) / (2 * Math.PI);
        return ring + turn;
      };
      break;
    }
    case "checkerboard":
      raw = (t) => ((t.col + t.row) % 2) * 2 + Math.random() * 0.8;
      break;
    case "clusters": {
      const seeds = Array.from({ length: Math.max(4, Math.round((cols * rows) / 30)) }, () => ({
        col: Math.random() * cols,
        row: Math.random() * rows,
        start: Math.random() * 4,
      }));
      raw = (t) => Math.min(...seeds.map((s) => s.start + Math.hypot(t.col - s.col, t.row - s.row)));
      break;
    }
    case "random":
      raw = () => Math.random();
      break;
  }

  const values = tiles.map((t) => raw(t));
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  return tiles.map((t, i) => ({ ...t, order: (values[i] - min) / range }));
}
