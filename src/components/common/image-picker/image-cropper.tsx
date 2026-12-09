/**
 * Choosing which square of a picked picture is kept, in place in the form. Drag
 * to move it, the slider, a wheel or a pinch to zoom, and the window wears the
 * shape the picture will be drawn in.
 *
 * It reports a square in the picture's own pixels and never touches a canvas:
 * `crop-box` holds the arithmetic and `resizeImage` does the drawing.
 */

"use client";

import { Check, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type SyntheticEvent as ReactSyntheticEvent,
} from "react";

import {
  QUIET_PRESS,
  USE_PRESS,
  type PickerShape,
} from "@/components/common/image-picker/image-picker.styles";
import {
  clampView,
  coverScale,
  cropRegion,
  initialView,
  zoomTo,
} from "@/lib/images/crop-box/crop-box";
import type { CropFrame, CropRegion, CropView } from "@/lib/images/crop-box/crop-box.types";

type ImageCropperProps = {
  // The picked file as an object URL, which is what is framed.
  src: string;
  // Names the control, so a reader knows which picture is being framed.
  label: string;
  shape: PickerShape;
  // Reports no region where the picture never loaded, which hands the file on
  // whole rather than leaving a reader with a press that does nothing.
  onUse: (region?: CropRegion) => void;
  onCancel: () => void;
};

// How far past covering the window a picture may be zoomed. Four means a
// quarter of the shorter edge at the most, which is plenty for framing a face.
const MOST = 4;

// What one notch of the wheel does.
const NOTCH = 1.12;

// What one arrow key does, in window pixels.
const NUDGE = 8;

const WINDOW =
  "bg-muted focus-visible:ring-ring relative block aspect-square w-full max-w-64 touch-none overflow-hidden select-none focus-visible:ring-2 focus-visible:outline-none";

// The window wears the shape the picture will be saved in. Each names its own
// radius, since two radius utilities in one class list resolve in the stylesheet.
const SHAPE = { square: "rounded-xl", circle: "rounded-full" } as const;

const SLIDER = "accent-primary h-11 w-full max-w-64 cursor-pointer";

/** Holds a zoom to what the window allows, both ways. */
function held(of: CropFrame, scale: number): number {
  return Math.min(coverScale(of) * MOST, scale);
}

/** Renders the window, the zoom and the two presses under them. */
export function ImageCropper({ src, label, shape, onUse, onCancel }: Readonly<ImageCropperProps>) {
  // The window's own side is held with the picture's size, not measured per
  // use: the view below is in that side's pixels, so the two cannot disagree.
  const [frame, setFrame] = useState<CropFrame | null>(null);
  const [view, setView] = useState<CropView>({ scale: 0, x: 0, y: 0 });

  const box = useRef<HTMLButtonElement>(null);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const apart = useRef(0);

  /**
   * Measures the window against the picture and centres it, once it has loaded.
   *
   * Measuring here rather than in an effect: reading the rectangle forces the
   * layout, so the window has a width whether or not one has been worked out.
   * A window with no width leaves the frame unset, and the press then sends the
   * file whole rather than a square of nothing.
   */
  function onLoad(event: ReactSyntheticEvent<HTMLImageElement>) {
    const side = box.current?.getBoundingClientRect().width ?? 0;
    if (side <= 0) return;

    const measured = {
      side,
      width: event.currentTarget.naturalWidth,
      height: event.currentTarget.naturalHeight,
    };

    setFrame(measured);
    setView(initialView(measured));
  }

  // A listener of our own, because React's `onWheel` is passive: it cannot stop
  // the page scrolling at the same time.
  useEffect(() => {
    const element = box.current;
    if (!element || !frame) return;

    // Taken after the guard, so the hoisted listener below has a frame rather
    // than a frame it has to check again.
    const of = frame;

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const by = event.deltaY < 0 ? NOTCH : 1 / NOTCH;
      setView((current) => zoomTo(of, current, held(of, current.scale * by)));
    }

    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [frame]);

  /** Starts following a finger or the cursor. */
  function onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    apart.current = 0;
  }

  /** Moves the picture under one pointer, or zooms it between two. */
  function onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const was = points.current.get(event.pointerId);
    const of = frame;
    if (!was || !of) return;

    points.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const touching = [...points.current.values()];
    const first = touching[0];
    const second = touching[1];

    if (first && second) {
      const span = Math.hypot(first.x - second.x, first.y - second.y);
      const before = apart.current;
      apart.current = span;

      // The first move of a pinch has nothing to compare against, so it only
      // records how far apart the two fingers started.
      if (before > 0 && span > 0) {
        setView((current) => zoomTo(of, current, held(of, (current.scale * span) / before)));
      }
      return;
    }

    const byX = event.clientX - was.x;
    const byY = event.clientY - was.y;
    setView((current) => clampView(of, { ...current, x: current.x + byX, y: current.y + byY }));
  }

  /** Stops following a pointer that has lifted or been taken away. */
  function onPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    points.current.delete(event.pointerId);
    apart.current = 0;
  }

  /** Moves the picture by the keyboard, for a reader with no drag. */
  function onKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    const steps: Record<string, [number, number]> = {
      ArrowLeft: [-NUDGE, 0],
      ArrowRight: [NUDGE, 0],
      ArrowUp: [0, -NUDGE],
      ArrowDown: [0, NUDGE],
    };

    const step = steps[event.key];
    const of = frame;
    if (!step || !of) return;

    event.preventDefault();
    setView((current) =>
      clampView(of, { ...current, x: current.x + step[0], y: current.y + step[1] }),
    );
  }

  /**
   * Hands back the square the window is showing.
   *
   * A picture that never loaded has no square to take, so the file goes on
   * untouched: a broken one is then refused by the resize, which is the one
   * place that wording lives.
   */
  function use() {
    onUse(frame ? cropRegion(frame, view) : undefined);
  }

  // Read off the window that was measured, or the slider's own value is in
  // different units from the scale it reports and its thumb never moves.
  const cover = frame ? coverScale(frame) : 0;
  const steps = cover > 0 ? view.scale / cover : 1;

  return (
    <fieldset
      // Centred on a phone and left from `sm`, where the picker's square is.
      // `min-w-0`, or a fieldset's `min-content` floor grows it past the form.
      className="gap-space-sm flex min-w-0 flex-col items-center sm:items-start"
    >
      <legend className="sr-only">{`Frame ${label}`}</legend>

      {/* A button, the native focusable element for a square that is dragged
          and nudged: Enter and Space do nothing, as its own name says. */}
      <button
        type="button"
        ref={box}
        aria-label={`Move ${label}. Use the arrow keys, or drag it.`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className={`${WINDOW} ${SHAPE[shape]}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the optimizer cannot fetch an object URL, and the natural size is read off this element */}
        <img
          src={src}
          alt=""
          draggable={false}
          onLoad={onLoad}
          style={
            frame
              ? { width: frame.width * view.scale, left: view.x, top: view.y }
              : { visibility: "hidden" }
          }
          className="absolute max-w-none"
        />
      </button>

      <input
        type="range"
        min={1}
        max={MOST}
        step={0.01}
        value={steps}
        disabled={!frame}
        aria-label={`Zoom ${label}`}
        onChange={(event) => {
          if (frame) {
            const asked = coverScale(frame) * Number(event.target.value);
            setView((current) => zoomTo(frame, current, asked));
          }
        }}
        className={SLIDER}
      />

      <div className="gap-space-sm flex flex-wrap items-center justify-center sm:justify-start">
        <button type="button" onClick={use} className={USE_PRESS}>
          <Check className="size-4" aria-hidden />
          Use this part
        </button>

        <button type="button" onClick={onCancel} className={QUIET_PRESS}>
          <X className="size-4" aria-hidden />
          Cancel
        </button>
      </div>
    </fieldset>
  );
}
