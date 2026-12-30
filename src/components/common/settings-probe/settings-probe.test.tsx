// @vitest-environment jsdom

import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Theme } from "@/lib/preferences/preferences.types";

const syncSettingsAction = vi.fn<() => Promise<Theme | null>>(async () => null);

vi.mock("@/app/(app)/actions/actions", () => ({ syncSettingsAction: () => syncSettingsAction() }));

import { SettingsProbe } from "@/components/common/settings-probe/settings-probe";

beforeEach(() => {
  syncSettingsAction.mockClear();
  document.documentElement.dataset.theme = "light";
});

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe("SettingsProbe", () => {
  it("paints the theme the account turns out to be on", async () => {
    syncSettingsAction.mockResolvedValueOnce("DARK");

    render(<SettingsProbe />);

    await waitFor(() => expect(document.documentElement.dataset.theme).toBe("dark"));
  });

  it("leaves the painted scheme alone where the cache already agrees", async () => {
    render(<SettingsProbe />);

    await waitFor(() => expect(syncSettingsAction).toHaveBeenCalled());
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("keeps the cached colour when the read fails", async () => {
    syncSettingsAction.mockRejectedValueOnce(new Error("offline"));

    render(<SettingsProbe />);

    await waitFor(() => expect(syncSettingsAction).toHaveBeenCalled());
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("asks once per document", async () => {
    render(<SettingsProbe />);

    await waitFor(() => expect(syncSettingsAction).toHaveBeenCalledTimes(1));
  });

  it("renders nothing", () => {
    const { container } = render(<SettingsProbe />);

    expect(container).toBeEmptyDOMElement();
  });
});
