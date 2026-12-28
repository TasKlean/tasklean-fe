// @vitest-environment jsdom

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SignedOutBroadcast } from "@/components/common/signed-out-broadcast/signed-out-broadcast";
import { onSignedOut } from "@/lib/auth/signed-out-channel/signed-out-channel";

describe("SignedOutBroadcast", () => {
  it("tells the other tabs as soon as it mounts", async () => {
    let stop = () => {};
    let heard = 0;

    const told = new Promise<void>((resolve) => {
      stop = onSignedOut(() => {
        heard += 1;
        resolve();
      });
    });

    render(<SignedOutBroadcast />);

    await told;
    stop();

    expect(heard).toBe(1);
  }, 15_000);
});
