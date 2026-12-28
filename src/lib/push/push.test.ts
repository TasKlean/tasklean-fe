import { HttpResponse, http } from "msw";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => ({ name, value: "dev-1" }) }),
  headers: async () => new Headers({ "user-agent": "Vitest UA" }),
}));

vi.mock("@/lib/auth/session/session", () => ({
  getSession: async () => ({ accessToken: "at-1", refreshToken: "rt-1", userUid: "u1" }),
}));

import { getVapidKey, removePushSubscription, savePushSubscription } from "@/lib/push/push";

const BASE = "http://api.test";

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "push-test-secret-at-least-32-characters";
  process.env.BFF_HOP_SECRET = "push-test-hop-secret-at-least-32-chars";
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "client-id.apps.googleusercontent.com";
});

describe("getVapidKey", () => {
  it("throws when the response carries no key", async () => {
    server.use(
      http.get(`${BASE}/api/push/vapid-key`, () =>
        HttpResponse.json({ success: true, message: "ok", data: {} }),
      ),
    );

    await expect(getVapidKey()).rejects.toBeInstanceOf(TypeError);
  });

  it("answers with the key", async () => {
    server.use(
      http.get(`${BASE}/api/push/vapid-key`, () =>
        HttpResponse.json({ success: true, message: "ok", data: { publicKey: "BPk-123" } }),
      ),
    );

    await expect(getVapidKey()).resolves.toBe("BPk-123");
  });
});

describe("savePushSubscription", () => {
  it("nests the two keys the way the endpoint takes them", async () => {
    let sent: unknown = null;

    server.use(
      http.put(`${BASE}/api/devices/d1/push-subscription`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ success: true, message: "ok", data: null });
      }),
    );

    await savePushSubscription("d1", { endpoint: "https://push.test/x", p256dh: "k1", auth: "k2" });

    expect(sent).toEqual({
      endpoint: "https://push.test/x",
      keys: { p256dh: "k1", auth: "k2" },
    });
  });

  it("escapes a uid on its way into the path", async () => {
    let path = "";

    server.use(
      http.put(`${BASE}/api/devices/:uid/push-subscription`, ({ request }) => {
        path = new URL(request.url).pathname;
        return HttpResponse.json({ success: true, message: "ok", data: null });
      }),
    );

    await savePushSubscription("a/b", { endpoint: "e", p256dh: "k1", auth: "k2" });

    expect(path).toBe("/api/devices/a%2Fb/push-subscription");
  });
});

describe("removePushSubscription", () => {
  it("deletes the address for one device", async () => {
    let method = "";

    server.use(
      http.delete(`${BASE}/api/devices/d1/push-subscription`, ({ request }) => {
        method = request.method;
        return HttpResponse.json({ success: true, message: "ok", data: null });
      }),
    );

    await removePushSubscription("d1");

    expect(method).toBe("DELETE");
  });
});
