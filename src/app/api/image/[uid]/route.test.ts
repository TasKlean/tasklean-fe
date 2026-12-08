import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { server } from "@/test/msw";

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));
vi.mock("@/lib/auth/session/session", () => ({ getSession }));

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => ({ name, value: "dev-1" }) }),
  headers: async () => new Headers({ "user-agent": "Vitest UA" }),
}));

import { GET } from "@/app/api/image/[uid]/route";

const BASE = "http://api.test";
const OBJECT = "https://bucket.test/group-photo/up-1.webp";
const SIGNED = `${OBJECT}?X-Amz-Signature=secret`;

beforeAll(() => {
  process.env.API_BASE_URL = BASE;
  process.env.SESSION_SECRET = "a".repeat(32);
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID = "test-client-id";
});

beforeEach(() => {
  getSession.mockResolvedValue({ accessToken: "at-1", refreshToken: "rt-1", userUid: "u1" });
});

function call(uid: string) {
  return GET(new Request(`http://app.test/api/image/${uid}`), {
    params: Promise.resolve({ uid }),
  });
}

function signsTheRead() {
  return http.get(`${BASE}/api/uploads/up-1`, () =>
    HttpResponse.json({
      success: true,
      message: null,
      data: { url: SIGNED, expiresInSeconds: 900 },
    }),
  );
}

describe("image route", () => {
  it("sends the caller to the bucket, so no byte of an image passes through us", async () => {
    server.use(signsTheRead());

    const response = await call("up-1");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(SIGNED);
  });

  it("caches the redirect no longer than the signature it points at", async () => {
    server.use(signsTheRead());

    expect((await call("up-1")).headers.get("cache-control")).toBe("private, max-age=450");
  });

  it("answers 401 when there is no session, without reaching the API", async () => {
    getSession.mockResolvedValue(null);

    expect((await call("up-1")).status).toBe(401);
  });

  it("answers 404 when the backend refuses, so a refusal and a miss look alike", async () => {
    server.use(
      http.get(`${BASE}/api/uploads/up-1`, () =>
        HttpResponse.json({ success: false, message: "Forbidden" }, { status: 403 }),
      ),
    );

    expect((await call("up-1")).status).toBe(404);
  });

  it("answers 404 for a uid the rule rejects, without reaching the API", async () => {
    expect((await call("")).status).toBe(404);
  });
});
