// @vitest-environment jsdom

import { render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ZONE_COOKIE_NAME } from "@/lib/time/zone/zone";
import type { SettingsSync } from "@/app/(app)/actions/actions";

const NOTHING: SettingsSync = { theme: null, zone: null };

const syncSettingsAction = vi.fn<(zone?: string) => Promise<SettingsSync>>(async () => NOTHING);
const refresh = vi.fn();

vi.mock("@/app/(app)/actions/actions", () => ({
  syncSettingsAction: (zone?: string) => syncSettingsAction(zone),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { SettingsProbe } from "@/components/common/settings-probe/settings-probe";

beforeEach(() => {
  syncSettingsAction.mockClear();
  refresh.mockClear();
  document.documentElement.dataset.theme = "light";
  document.cookie = `${ZONE_COOKIE_NAME}=; path=/; max-age=0`;
});

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe("SettingsProbe", () => {
  it("paints the theme the account turns out to be on", async () => {
    syncSettingsAction.mockResolvedValueOnce({ theme: "DARK", zone: null });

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
    expect(refresh).not.toHaveBeenCalled();
  });

  it("sends this browser's own zone, which is the only party that knows it", async () => {
    render(<SettingsProbe />);

    await waitFor(() => expect(syncSettingsAction).toHaveBeenCalledWith("Europe/Ljubljana"));
  });

  it("asks for the page again where the zone it is drawn in has moved", async () => {
    syncSettingsAction.mockImplementationOnce(async () => {
      document.cookie = `${ZONE_COOKIE_NAME}=Pacific/Auckland; path=/`;
      return { theme: null, zone: "Pacific/Auckland" };
    });

    render(<SettingsProbe />);

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it("never asks again where the zone did not move", async () => {
    render(<SettingsProbe />);

    await waitFor(() => expect(syncSettingsAction).toHaveBeenCalled());
    expect(refresh).not.toHaveBeenCalled();
  });

  it("never asks again where the browser refused the cookie", async () => {
    syncSettingsAction.mockResolvedValueOnce({ theme: null, zone: "Pacific/Auckland" });

    render(<SettingsProbe />);

    await waitFor(() => expect(syncSettingsAction).toHaveBeenCalled());
    expect(refresh).not.toHaveBeenCalled();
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
