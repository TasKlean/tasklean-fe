import { describe, expect, it } from "vitest";
import { PUSH_ENDPOINT_MAX_LENGTH, PUSH_KEY_MAX_LENGTH } from "@/lib/validation/rules/rules";
import { parsePushSubscription } from "@/lib/validation/forms/push-subscription.schema/push-subscription.schema";

const VALID = { endpoint: "https://push.test/x", p256dh: "k1", auth: "k2" };

describe("parsePushSubscription", () => {
  it("takes what a browser's own subscription hands over", () => {
    const parsed = parsePushSubscription(VALID);

    expect(parsed.ok && parsed.values).toEqual(VALID);
  });

  it("refuses an endpoint past what the column holds", () => {
    const parsed = parsePushSubscription({
      ...VALID,
      endpoint: "h".repeat(PUSH_ENDPOINT_MAX_LENGTH + 1),
    });

    expect(parsed.ok).toBe(false);
  });

  it("refuses a key past what the column holds", () => {
    const parsed = parsePushSubscription({ ...VALID, p256dh: "k".repeat(PUSH_KEY_MAX_LENGTH + 1) });

    expect(parsed.ok).toBe(false);
  });

  it("refuses a subscription missing either key", () => {
    expect(parsePushSubscription({ endpoint: "https://push.test/x", p256dh: "k1" }).ok).toBe(false);
    expect(parsePushSubscription({ endpoint: "https://push.test/x", auth: "k2" }).ok).toBe(false);
  });

  it("refuses an empty endpoint, which the backend takes and then cannot use", () => {
    expect(parsePushSubscription({ ...VALID, endpoint: "" }).ok).toBe(false);
  });
});
