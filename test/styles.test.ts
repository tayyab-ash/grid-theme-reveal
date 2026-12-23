import { describe, expect, it } from "vitest";
import { STYLES, boxShape, resolveStyle } from "../src";

const tile = { x: 100, y: 200, col: 1, row: 2 };

describe("boxShape", () => {
  it.each(STYLES)("%s starts hidden and ends covering the whole box", (style) => {
    expect(boxShape(style, tile, 0, 96)).toBeNull();
    expect(boxShape(style, tile, 1, 96)).toEqual([99.5, 199.5, 97, 97]);
  });

  it("grow stays centred on the box", () => {
    const [x, y, w, h] = boxShape("grow", tile, 0.5, 96)!;
    expect(x + w / 2).toBeCloseTo(148);
    expect(y + h / 2).toBeCloseTo(248);
  });

  it("corner grows from the top-left corner", () => {
    const [x, y] = boxShape("corner", tile, 0.5, 96)!;
    expect([x, y]).toEqual([100, 200]);
  });

  it("flip keeps the full height while widening", () => {
    const [, , w, h] = boxShape("flip", tile, 0.5, 96)!;
    expect(h).toBe(96);
    expect(w).toBeGreaterThan(0);
    expect(w).toBeLessThan(96);
  });
});

describe("resolveStyle", () => {
  it("never repeats the same surprise twice in a row", () => {
    const picks = Array.from({ length: 30 }, () => resolveStyle("surprise"));
    expect(picks.some((p, i) => i > 0 && p === picks[i - 1])).toBe(false);
  });
});
