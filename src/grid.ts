import type { GridTile, Point } from "./types.js";

/**
 * The grid boxes covering a viewport. `offset` is where any grid line crosses, in viewport
 * pixels, so the boxes can line up with a background grid. One extra row and column before
 * the offset makes sure the edges are covered.
 */
export function gridTiles(width: number, height: number, tileSize: number, offset: Point = { x: 0, y: 0 }) {
  const startX = (((offset.x % tileSize) + tileSize) % tileSize) - tileSize;
  const startY = (((offset.y % tileSize) + tileSize) % tileSize) - tileSize;

  const tiles: GridTile[] = [];
  let col = 0;
  for (let x = startX; x < width; x += tileSize, col++) {
    let row = 0;
    for (let y = startY; y < height; y += tileSize, row++) {
      tiles.push({ x, y, col, row });
    }
  }
  return tiles;
}
