// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { paintTheme } from "@/lib/preferences/theme-paint/theme-paint";

beforeEach(() => {
  delete document.documentElement.dataset.theme;
});

describe("paintTheme", () => {
  it("writes the attribute for an explicit scheme", () => {
    paintTheme("DARK");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("takes the attribute away for SYSTEM, leaving the media query in charge", () => {
    paintTheme("LIGHT");
    paintTheme("SYSTEM");

    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
  });
});
