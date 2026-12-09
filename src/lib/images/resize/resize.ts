/**
 * Shrinks and re-encodes a picked image in the browser. The content type and
 * the exact byte count are both inside an upload's signature, so the bytes have
 * to be final before one is asked for: resize, then presign. Re-encoding every
 * file unconditionally is also what turns an iPhone's HEIC into something the
 * backend will sign for.
 *
 * The cap is per purpose, because one rendition serves every place a picture is
 * drawn and those places are nothing like each other.
 */

import type { CropRegion } from "@/lib/images/crop-box/crop-box.types";
import { fitBox } from "@/lib/images/fit-box/fit-box";
import { IMAGE_TYPES, type ImageType, type UploadPurpose } from "@/lib/uploads/uploads.types";

// The longest edge each kind of picture is stored at. An avatar and a group's
// square are drawn at 96px at the most, so 384 covers either at three times the
// pixel density. Same logic for others.
const MAX_EDGE: Record<UploadPurpose, number> = {
  USER_PHOTO: 384,
  GROUP_PHOTO: 384,
  TASK_PHOTO: 2048,
  COMPLETION_PHOTO: 2048,
};

const QUALITY = 0.82;

// Decoding is what costs a phone its memory, so an absurd file is refused
// before it is decoded rather than after.
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

export const IMAGE_TOO_LARGE = `That image is too large. Pick one under ${MAX_SOURCE_BYTES / 1024 / 1024} MB.`;

export const IMAGE_UNREADABLE = "That file is not an image we can read.";

export type Resized = { ok: true; blob: Blob; type: ImageType } | { ok: false; message: string };

/**
 * Says how large a picture of one kind is stored.
 *
 * @returns The longest edge in pixels, which the crop frame reads as well, so
 * the square it hands back and the file that is sent are the same size.
 */
export function maxEdgeFor(purpose: UploadPurpose): number {
  return MAX_EDGE[purpose];
}

/** Narrows what a canvas actually encoded, which is not always what it was asked for. */
function isImageType(type: string): type is ImageType {
  return (IMAGE_TYPES as readonly string[]).includes(type);
}

/** Loads a file far enough to read its size and draw it. */
async function decode(file: Blob): Promise<HTMLImageElement | null> {
  const url = URL.createObjectURL(file);

  try {
    return await new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => resolve(null);
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Runs the canvas encoder, which answers through a callback rather than a promise. */
function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));
}

/**
 * Redraws an image inside its purpose's own bound and encodes it.
 *
 * @param purpose What the picture is for, which is what its cap comes from.
 * @param region The square to keep, where the reader framed one. Left out, the
 * whole picture is kept at its own proportions.
 * @returns The bytes to upload and the type they really are, or the line to
 * show the reader. A file we cannot use is an answer rather than a throw,
 * because every case here is one they can fix by picking a different file.
 */
export async function resizeImage(
  file: Blob,
  purpose: UploadPurpose,
  region?: CropRegion,
): Promise<Resized> {
  if (file.size > MAX_SOURCE_BYTES) return { ok: false, message: IMAGE_TOO_LARGE };

  const image = await decode(file);
  if (!image) return { ok: false, message: IMAGE_UNREADABLE };

  const take = region
    ? { x: region.sx, y: region.sy, width: region.size, height: region.size }
    : { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };

  const { width, height } = fitBox(take.width, take.height, MAX_EDGE[purpose]);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");
  if (!context) return { ok: false, message: IMAGE_UNREADABLE };
  // The nine-argument form, so one path serves a crop and a whole picture:
  // without a region the source is simply the picture's own bounds.
  context.drawImage(image, take.x, take.y, take.width, take.height, 0, 0, width, height);

  // A canvas with no WebP encoder quietly hands back a PNG, which for a photo
  // is several times the size, so JPEG is asked for rather than accepted.
  const webp = await encode(canvas, "image/webp");
  const blob = webp?.type === "image/webp" ? webp : await encode(canvas, "image/jpeg");

  if (!blob || !isImageType(blob.type)) return { ok: false, message: IMAGE_UNREADABLE };

  return { ok: true, blob, type: blob.type };
}
