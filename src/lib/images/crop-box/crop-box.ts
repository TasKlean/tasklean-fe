/**
 * Where a square crop sits on a picture. Its own module because this is the
 * half worth testing: the drag, the pinch and the slider belong to a browser,
 * and what they come to is arithmetic.
 *
 * Nothing here draws anything. It answers in the picture's own pixels, which is
 * what `resizeImage` takes, so the window's size never reaches the bytes.
 */

import type { CropFrame, CropRegion, CropView } from "@/lib/images/crop-box/crop-box.types";

/**
 * The smallest scale that still covers the window.
 *
 * @returns Zero for a picture with no usable size, which is what stops every
 * other sum here dividing by nothing.
 */
export function coverScale(frame: CropFrame): number {
  const { side, width, height } = frame;
  if (side <= 0 || width <= 0 || height <= 0) return 0;

  return Math.max(side / width, side / height);
}

/** Centres the whole picture in the window, at the scale that just covers it. */
export function initialView(frame: CropFrame): CropView {
  const scale = coverScale(frame);

  return {
    scale,
    x: (frame.side - frame.width * scale) / 2,
    y: (frame.side - frame.height * scale) / 2,
  };
}

/**
 * Pulls a view back inside what the window allows.
 *
 * @returns The view with the scale no smaller than cover, and the picture never
 * dragged far enough to leave a gap at any edge.
 */
export function clampView(frame: CropFrame, view: CropView): CropView {
  const scale = Math.max(coverScale(frame), view.scale);

  return {
    scale,
    x: Math.min(0, Math.max(frame.side - frame.width * scale, view.x)),
    y: Math.min(0, Math.max(frame.side - frame.height * scale, view.y)),
  };
}

/**
 * Changes the scale without moving what is in the middle of the window.
 *
 * @param scale The scale asked for, which is floored at cover like any other.
 */
export function zoomTo(frame: CropFrame, view: CropView, scale: number): CropView {
  const next = Math.max(coverScale(frame), scale);
  const middle = frame.side / 2;

  // The picture's own point under the middle of the window. The new corner is
  // worked back from it, or a zoom slides the picture as well as scaling it.
  const heldX = view.scale > 0 ? (middle - view.x) / view.scale : 0;
  const heldY = view.scale > 0 ? (middle - view.y) / view.scale : 0;

  return clampView(frame, { scale: next, x: middle - heldX * next, y: middle - heldY * next });
}

/**
 * The square of the picture the window is showing.
 *
 * @returns The crop in whole picture pixels, which is what a canvas is asked
 * for and what a stored size should be.
 */
export function cropRegion(frame: CropFrame, view: CropView): CropRegion {
  const { scale, x, y } = clampView(frame, view);
  if (scale <= 0) return { sx: 0, sy: 0, size: 0 };

  // The clamp leaves both offsets at or below zero, so the coordinate is the
  // magnitude. Taken that way rather than negated, which yields a stored -0.
  const sx = Math.round(Math.abs(x) / scale);
  const sy = Math.round(Math.abs(y) / scale);

  // Rounding each edge on its own can ask for a pixel past the picture, which
  // a canvas draws as nothing, so the square is cut back to what is there.
  const size = Math.min(Math.round(frame.side / scale), frame.width - sx, frame.height - sy);

  return { sx, sy, size };
}
