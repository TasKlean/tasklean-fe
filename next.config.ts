import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a self-contained server bundle for small Docker images.
  output: "standalone",
  images: {
    // Google is the only source of a photoUrl today, and it serves avatars from
    // lh3 through lh6, so the subdomain is wildcarded and the domain is not:
    // allowing any host would make the optimizer an open image proxy.
    remotePatterns: [{ protocol: "https", hostname: "**.googleusercontent.com" }],
  },
  /**
   * Keeps the service worker out of the HTTP cache.
   *
   * @returns The one rule. A worker served from cache is a worker that goes on
   * running after it has been replaced, and the suppression rule inside it is
   * the kind of thing we will want to be able to correct within the hour.
   */
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }],
      },
    ];
  },
};

export default nextConfig;
