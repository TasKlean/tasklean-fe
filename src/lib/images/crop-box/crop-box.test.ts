import { describe, expect, it } from "vitest";

import {
  clampView,
  coverScale,
  cropRegion,
  initialView,
  zoomTo,
} from "@/lib/images/crop-box/crop-box";

const WIDE = { side: 200, width: 400, height: 200 };
const TALL = { side: 200, width: 200, height: 400 };

describe("coverScale", () => {
  it("fills the window from the shorter edge", () => {
    expect(coverScale(WIDE)).toBe(1);
    expect(coverScale(TALL)).toBe(1);
  });

  it("scales a picture smaller than the window up until it covers", () => {
    expect(coverScale({ side: 200, width: 100, height: 100 })).toBe(2);
  });

  it("answers zero for a picture with no usable size", () => {
    expect(coverScale({ side: 200, width: 0, height: 100 })).toBe(0);
    expect(coverScale({ side: 0, width: 100, height: 100 })).toBe(0);
  });
});

describe("initialView", () => {
  it("centres what overhangs", () => {
    expect(initialView(WIDE)).toEqual({ scale: 1, x: -100, y: 0 });
    expect(initialView(TALL)).toEqual({ scale: 1, x: 0, y: -100 });
  });
});

describe("clampView", () => {
  it("refuses a scale that would leave a gap", () => {
    expect(clampView(WIDE, { scale: 0.25, x: 0, y: 0 }).scale).toBe(1);
  });

  it("stops the picture being dragged off either edge", () => {
    expect(clampView(WIDE, { scale: 1, x: 80, y: 0 }).x).toBe(0);
    expect(clampView(WIDE, { scale: 1, x: -500, y: 0 }).x).toBe(-200);
    expect(clampView(TALL, { scale: 1, x: 0, y: 40 }).y).toBe(0);
    expect(clampView(TALL, { scale: 1, x: 0, y: -900 }).y).toBe(-200);
  });
});

describe("zoomTo", () => {
  it("keeps the point under the middle of the window where it was", () => {
    expect(zoomTo(WIDE, initialView(WIDE), 2)).toEqual({ scale: 2, x: -300, y: -100 });
  });

  it("floors the scale at cover", () => {
    expect(zoomTo(WIDE, initialView(WIDE), 0.1).scale).toBe(1);
  });
});

describe("cropRegion", () => {
  it("takes the middle square of a picture that has not been moved", () => {
    expect(cropRegion(WIDE, initialView(WIDE))).toEqual({ sx: 100, sy: 0, size: 200 });
    expect(cropRegion(TALL, initialView(TALL))).toEqual({ sx: 0, sy: 100, size: 200 });
  });

  it("follows the picture as it is dragged", () => {
    expect(cropRegion(WIDE, { scale: 1, x: -50, y: 0 }).sx).toBe(50);
    expect(cropRegion(WIDE, { scale: 1, x: 999, y: 0 }).sx).toBe(0);
  });

  it("takes a smaller square as the picture is zoomed in", () => {
    expect(cropRegion(WIDE, zoomTo(WIDE, initialView(WIDE), 2))).toEqual({
      sx: 150,
      sy: 50,
      size: 100,
    });
  });

  it("never asks for a pixel the picture has not got", () => {
    const frame = { side: 133, width: 300, height: 300 };
    const region = cropRegion(frame, { scale: 2, x: -467, y: -467 });

    expect(region.sx + region.size).toBeLessThanOrEqual(frame.width);
    expect(region.sy + region.size).toBeLessThanOrEqual(frame.height);
  });

  it("takes nothing from a picture with no usable size", () => {
    expect(cropRegion({ side: 200, width: 0, height: 0 }, { scale: 1, x: 0, y: 0 })).toEqual({
      sx: 0,
      sy: 0,
      size: 0,
    });
  });
});
