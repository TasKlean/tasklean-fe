/**
 * Any picture, opened over the page on a press. A wrapper rather than a picture
 * of its own: it is handed whatever is already drawn as `children`, so a
 * thumbnail keeps its own markup and stays rendered on the server, and anything
 * with a picture in it earns a lightbox by being wrapped.
 *
 * A real `<dialog>` opened with `showModal`, which is the only cheap way to get
 * a correct focus trap and an inert page behind it. It also puts the overlay in
 * the top layer, so it covers the header and the side panel without joining
 * their z-index ladder.
 */

"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

type ImageLightboxProps = {
  // Where the picture is read from, which is the same source the thumbnail
  // inside this press is drawn from.
  src: string;
  // A second address to try where the first fails, which is how a signed URL
  // that expired before this was opened still shows the picture.
  fallback?: string | null;
  // What the picture is, as a noun phrase: it names the press and the picture
  // the press opens.
  label: string;
  children: ReactNode;
};

const PRESS =
  "focus-visible:ring-ring block w-full cursor-zoom-in rounded-xl focus-visible:ring-2 focus-visible:outline-none";

// The surround as well as the window, so its own `::backdrop` is left alone.
// It sets no `display`: that is the browser's, or a closed dialog still paints.
const FRAME = "bg-scrim/95 fixed inset-0 m-0 h-full max-h-none w-full max-w-none border-0 p-0";

// Fills the dialog, and is the containing block for the press behind the
// picture.
const INSIDE = "p-space-md relative flex h-full w-full items-center justify-center";

// The press that shuts it from beside the picture, which is a real button
// rather than a handler on the surround.
const SCRIM = "absolute inset-0 cursor-zoom-out";

const CLOSE =
  "text-scrim-foreground hover:bg-scrim-foreground/15 focus-visible:ring-scrim-foreground absolute top-4 right-4 flex size-11 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none";

// Its own size, capped by the screen, and over the press behind it, so a wide
// picture fills it, a small one is not blown up, and neither shuts it.
const PICTURE = "relative max-h-full max-w-full object-contain";

/** Renders a press around a picture, and the picture over the page. */
export function ImageLightbox({ src, fallback, label, children }: Readonly<ImageLightboxProps>) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const frame = useRef<HTMLDialogElement>(null);

  // `showModal` is a method rather than an attribute, so there is no prop that
  // says it: the state is React's and the modality is the browser's.
  useEffect(() => {
    const dialog = frame.current;
    if (!dialog) return;

    if (open) dialog.showModal();
    else dialog.close();
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open ${label}`}
        className={PRESS}
      >
        {children}
      </button>

      <dialog
        ref={frame}
        // Escape closes the dialog itself, so React is told rather than asked.
        onClose={() => setOpen(false)}
        className={FRAME}
      >
        {open ? (
          <div className={INSIDE}>
            {/* Hidden and out of the tab order: it repeats the close press for
                a pointer nowhere near it, and Escape serves a keyboard. */}
            <button
              type="button"
              onClick={() => setOpen(false)}
              tabIndex={-1}
              aria-hidden
              className={SCRIM}
            />

            {/* eslint-disable-next-line @next/next/no-img-element -- the optimizer may not fetch our session-guarded route */}
            <img
              src={failed && fallback ? fallback : src}
              alt={label}
              // The picture is mounted on the press, so a signed `src` may have
              // expired since the page was drawn: our own route re-signs it.
              onError={() => setFailed(true)}
              className={PICTURE}
            />

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className={CLOSE}
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        ) : null}
      </dialog>
    </>
  );
}
