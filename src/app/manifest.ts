import type { MetadataRoute } from "next";

// Literal colours, deliberately, where every other one is a token: a manifest
// is read by the operating system, which cannot resolve a CSS variable. This
// is light `--background` in `globals.css`, and the pair cannot be kept in step
// by the compiler.
const SURFACE = "#f9faf2";

/**
 * Describes the installed app, which is what lets a phone add it to its home
 * screen.
 *
 * @returns The manifest served at `/manifest.webmanifest`. `id` is fixed rather
 * than derived from `start_url`, so moving the signed-in home later does not
 * orphan everybody's existing install.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "TasKlean",
    short_name: "TasKlean",
    description: "Clean tasks, clear minds. Group task management web application.",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    background_color: SURFACE,
    theme_color: SURFACE,
    // `any` and not `maskable`: the mark carries its own rounded field, so a
    // maskable crop would cut its corners away rather than pad them.
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
