import { describe, expect, it } from "vitest";
import { PATTERNS, gridTiles, orderTiles, resolvePattern } from "../src";

const width = 1600;
const height = 900;
const tileSize = 96;
const tiles = gridTiles(width, height, tileSize, { x: 800, y: 0 });
const origin = { x: 1340, y: 28 };

describe("gridTiles", () => {
  it("covers the whole viewport, lined up with the offset", () => {
    expect(Math.min(...tiles.map((t) => t.x))).toBeLessThanOrEqual(0);
    expect(Math.min(...tiles.map((t) => t.y))).toBeLessThanOrEqual(0);
    expect(Math.max(...tiles.map((t) => t.x + tileSize))).toBeGreaterThanOrEqual(width);
    expect(Math.max(...tiles.map((t) => t.y + tileSize))).toBeGreaterThanOrEqual(height);
    // A vertical grid line runs through x = 800.
    expect(tiles.some((t) => t.x === 800)).toBe(true);
  });

  it("handles negative and oversized offsets", () => {
    const shifted = gridTiles(300, 200, 100, { x: -30, y: 470 });
    expect(shifted.some((t) => t.x === 70)).toBe(true);
    expect(shifted.some((t) => t.y === 70)).toBe(true);
  });
});

describe("orderTiles", () => {
  it.each(PATTERNS)("%s gives every box a start time from 0 to 1", (pattern) => {
    const ordered = orderTiles(pattern, tiles, origin, { width, height }, tileSize);
    const orders = ordered.map((t) => t.order);
    expect(ordered).toHaveLength(tiles.length);
    expect(orders.every((o) => Number.isFinite(o) && o >= 0 && o <= 1)).toBe(true);
    expect(Math.min(...orders)).toBe(0);
    expect(Math.max(...orders)).toBe(1);
  });

  const first = (pattern: (typeof PATTERNS)[number]) =>
    orderTiles(pattern, tiles, origin, { width, height }, tileSize).reduce((a, b) => (b.order < a.order ? b : a));

  it("starts each wave in the right place", () => {
    const corner = { col: 0, row: 0 };
    expect(first("diagonal")).toMatchObject(corner);
    expect(first("scanline")).toMatchObject(corner);

    const nearOrigin = first("switch");
    expect(Math.abs(nearOrigin.x + tileSize / 2 - origin.x)).toBeLessThanOrEqual(tileSize);

    const nearCentre = first("center");
    expect(Math.abs(nearCentre.x + tileSize / 2 - width / 2)).toBeLessThanOrEqual(tileSize);
    expect(Math.abs(nearCentre.y + tileSize / 2 - height / 2)).toBeLessThanOrEqual(tileSize);
  });

  it("returns nothing for an empty grid", () => {
    expect(orderTiles("center", [], origin, { width, height }, tileSize)).toEqual([]);
  });
});

describe("resolvePattern", () => {
  it("keeps a fixed pattern", () => {
    expect(resolvePattern("spiral")).toBe("spiral");
  });

  it("never repeats the same surprise twice in a row", () => {
    const picks = Array.from({ length: 50 }, () => resolvePattern("surprise"));
    expect(picks.every((p) => PATTERNS.includes(p))).toBe(true);
    expect(picks.some((p, i) => i > 0 && p === picks[i - 1])).toBe(false);
  });
});
