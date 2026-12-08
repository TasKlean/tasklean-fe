/**
 * A task's picture on its card, and the second address to try where the first
 * will not load. A client leaf for that one handler: a lazy picture is fetched
 * on the scroll rather than on the render, so its signed URL may have expired
 * in between, and our own route re-signs where the bucket has stopped serving.
 */

"use client";

import { useState } from "react";

type CardPictureProps = {
  src: string;
  // Our own route, which signs the read again. Absent where there is nowhere
  // else to try, which leaves the picture broken and named, as it should be.
  fallback?: string | null;
  // Names the picture, so one that will not load says what is missing.
  alt: string;
};

// Rounds its own top corners, since the card deliberately clips nothing. Lazy
// buys nothing at a page of twenty, Chrome fetching 1250px past the fold: it is
// here for a page of a hundred.
const PICTURE = "absolute inset-0 size-full rounded-t-xl object-cover";

/** Renders a task's picture, falling back to our route where the bucket will not serve it. */
export function CardPicture({ src, fallback, alt }: Readonly<CardPictureProps>) {
  const [failed, setFailed] = useState(false);

  return (
    // eslint-disable-next-line @next/next/no-img-element -- a signed bucket URL must reach the browser unrewritten, and the optimizer would both rewrite it and defeat its own cache
    <img
      src={failed && fallback ? fallback : src}
      alt={alt}
      loading="lazy"
      decoding="async"
      // Fires once per address: a fallback that fails too leaves the broken
      // mark and the alt, which is what says the picture is really gone.
      onError={() => setFailed(true)}
      className={PICTURE}
    />
  );
}
