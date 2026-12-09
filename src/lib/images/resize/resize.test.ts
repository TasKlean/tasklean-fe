// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { IMAGE_TOO_LARGE, maxEdgeFor, resizeImage } from "@/lib/images/resize/resize";

describe("resizeImage", () => {
  it("refuses a file past the cap before trying to decode it", async () => {
    const huge = { size: 26 * 1024 * 1024, type: "image/jpeg" } as Blob;

    await expect(resizeImage(huge, "USER_PHOTO")).resolves.toEqual({
      ok: false,
      message: IMAGE_TOO_LARGE,
    });
  });

  it("names the cap in the line it shows", () => {
    expect(IMAGE_TOO_LARGE).toContain("25 MB");
  });
});

describe("maxEdgeFor", () => {
  it("stores a picture drawn in a circle smaller than one opened full screen", () => {
    expect(maxEdgeFor("USER_PHOTO")).toBeLessThan(maxEdgeFor("TASK_PHOTO"));
    expect(maxEdgeFor("GROUP_PHOTO")).toBeLessThan(maxEdgeFor("COMPLETION_PHOTO"));
  });

  it("covers the largest an avatar is drawn at three times the pixel density", () => {
    for (const purpose of ["USER_PHOTO", "GROUP_PHOTO"] as const) {
      expect(maxEdgeFor(purpose)).toBeGreaterThanOrEqual(96 * 3);
    }
  });

  it("covers a phone's own screen for a photo the lightbox opens", () => {
    for (const purpose of ["TASK_PHOTO", "COMPLETION_PHOTO"] as const) {
      expect(maxEdgeFor(purpose)).toBeGreaterThanOrEqual(430 * 3);
    }
  });
});
