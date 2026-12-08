/**
 * Where an uploaded image is read from, which is one of two places. A read that
 * already proved the right to see a picture signs a URL into its own answer, and
 * that is fetched straight from the bucket; everything else goes through our
 * route, which signs behind the session and redirects to the bucket.
 *
 * No `server-only`: the avatars that call this render in the browser as well.
 */

const IMAGE_PATH = "/api/image";

/**
 * Builds what an image element may point at for an uploaded picture.
 *
 * @returns The path to read it from, or null when there is no picture. The uid
 * is encoded, since it goes back out as a path segment.
 */
export function uploadedImageSrc(photoUid: string | null | undefined): string | null {
  const uid = photoUid?.trim();
  if (!uid) return null;

  return `${IMAGE_PATH}/${encodeURIComponent(uid)}`;
}

/**
 * Picks the address a task or completion picture is drawn from.
 *
 * The uid is what says there is a picture; the signed URL only says where to
 * read it. So no uid means no picture, whatever the read signed, which is what
 * lets a form drop its own uid to mean the picture is being taken away.
 *
 * @returns The signed URL where the read supplied one, our own route for a uid
 * it would not sign, and null where there is no picture. Nothing is ever
 * appended to a signed URL: the whole query string is inside the signature, so
 * one extra parameter makes the bucket answer 403.
 */
export function photoSrc(
  signedUrl: string | null | undefined,
  photoUid: string | null | undefined,
): string | null {
  const route = uploadedImageSrc(photoUid);
  if (!route) return null;

  return signedUrl?.trim() || route;
}
