// @vitest-environment jsdom

import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Theme } from "@/lib/preferences/preferences.types";

const syncThemeAction = vi.fn<() => Promise<Theme | null>>(async () => null);

vi.mock("@/app/(app)/actions/actions", () => ({ syncThemeAction: () => syncThemeAction() }));

import { ThemeProbe } from "@/components/common/theme-probe/theme-probe";

beforeEach(() => {
  syncThemeAction.mockClear();
  document.documentElement.dataset.theme = "light";
});

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe("ThemeProbe", () => {
  it("paints the theme the account turns out to be on", async () => {
    syncThemeAction.mockResolvedValueOnce("DARK");

    render(<ThemeProbe />);

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
  });

  it("leaves the painted scheme alone where the cache already agrees", async () => {
    render(<ThemeProbe />);

    await waitFor(() => expect(syncThemeAction).toHaveBeenCalled());
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("keeps the cached colour when the read fails", async () => {
    syncThemeAction.mockRejectedValueOnce(new Error("offline"));

    render(<ThemeProbe />);

    await waitFor(() => expect(syncThemeAction).toHaveBeenCalled());
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("asks once per document", async () => {
    render(<ThemeProbe />);

    await waitFor(() => expect(syncThemeAction).toHaveBeenCalledTimes(1));
  });

  it("renders nothing", () => {
    const { container } = render(<ThemeProbe />);

    expect(container).toBeEmptyDOMElement();
  });
});
