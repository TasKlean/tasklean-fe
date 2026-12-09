import { describe, expect, it } from "vitest";
import { photoSrc, uploadedImageSrc } from "@/lib/uploads/image-src/image-src";

describe("uploadedImageSrc", () => {
  it("points at our own route rather than at the bucket", () => {
    expect(uploadedImageSrc("up-1")).toBe("/api/image/up-1");
  });

  it("encodes a uid, which goes back out as a path segment", () => {
    expect(uploadedImageSrc("up/1")).toBe("/api/image/up%2F1");
  });

  it("answers with nothing where there is no picture", () => {
    expect(uploadedImageSrc(null)).toBeNull();
    expect(uploadedImageSrc(undefined)).toBeNull();
    expect(uploadedImageSrc("")).toBeNull();
    expect(uploadedImageSrc("   ")).toBeNull();
  });
});

describe("photoSrc", () => {
  it("takes the signed URL the read supplied, never the bucket through us", () => {
    expect(photoSrc("https://bucket.test/o?X-Amz-Signature=abc", "up-1")).toBe(
      "https://bucket.test/o?X-Amz-Signature=abc",
    );
  });

  it("falls back to our route for a uid the read would not sign", () => {
    expect(photoSrc(null, "up-1")).toBe("/api/image/up-1");
    expect(photoSrc(undefined, "up-1")).toBe("/api/image/up-1");
    expect(photoSrc("   ", "up-1")).toBe("/api/image/up-1");
  });

  it("answers with nothing where there is no picture", () => {
    expect(photoSrc(null, null)).toBeNull();
    expect(photoSrc(undefined, undefined)).toBeNull();
  });

  it("answers with nothing for a signed URL whose uid has been dropped", () => {
    expect(photoSrc("https://bucket.test/o?X-Amz-Signature=abc", null)).toBeNull();
  });
});
