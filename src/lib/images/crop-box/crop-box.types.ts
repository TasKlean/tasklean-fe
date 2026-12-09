/** The three things a square crop is worked out from. */

export type CropFrame = {
  // The window's side in CSS pixels, which the pan is also measured in.
  side: number;
  // The picture's own size, in its own pixels.
  width: number;
  height: number;
};

export type CropView = {
  // Window pixels per picture pixel, never less than covers the window.
  scale: number;
  // The picture's top-left corner, measured from the window's, so both are
  // negative wherever the picture overhangs.
  x: number;
  y: number;
};

export type CropRegion = {
  // The square to keep, in the picture's own pixels.
  sx: number;
  sy: number;
  size: number;
};
