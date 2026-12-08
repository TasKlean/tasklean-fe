/**
 * Where one uploaded image is read from. The bucket is private, so a browser
 * cannot address an object itself: this asks the backend to sign one, which is
 * the authorization check as well, and then sends the caller there.
 *
 * It redirects rather than streaming, so no byte of an image passes through us.
 * `/api` is outside Proxy's matcher, so nothing above this checks the session
 * and nothing refreshes it: a dead one surfaces as a 401 from the read itself.
 */

import { NextResponse } from "next/server";
import * as z from "zod/mini";
import { isApiError } from "@/lib/api/errors";
import { isSessionExpiredError } from "@/lib/api/server/server";
import { readUpload } from "@/lib/uploads/uploads";
import { uidRule } from "@/lib/validation/rules/rules";

// The window the backend signs against, so a signature has at least this long
// left: a redirect cached longer would point at a dead credential. It is the
// same number the bucket puts on the bytes, so the two agree. `private`, or
// Cloudflare would serve one household's picture to the next caller.
const CACHE = "private, max-age=450";

// The bound the backend's own column has. The message is never rendered: a uid
// this rejects is a miss, not a field anybody can correct.
const UID = uidRule("Not an upload uid.");

/**
 * Turns a failed read into a status.
 *
 * A 403 is the backend's answer for a uid that does not exist as well as for
 * one that is not the caller's to see, so both become a miss and neither says
 * which it was.
 */
function statusFor(error: unknown): number {
  if (isSessionExpiredError(error)) return 401;
  if (isApiError(error)) return 404;
  return 500;
}

/**
 * Sends a caller the backend allows to see an image to the bucket itself.
 *
 * @returns A 302 to a freshly signed URL, 401 with no session, 404 for an
 * image that is not this caller's to see, and 500 where the read failed for
 * any other reason. Whether the object is really there is the bucket's own
 * answer to give now, not ours.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/api/image/[uid]">,
): Promise<NextResponse> {
  const { uid } = await context.params;
  const parsed = z.safeParse(UID, uid);

  if (!parsed.success) return new NextResponse(null, { status: 404 });

  let signed: string;
  try {
    signed = await readUpload(parsed.data);
  } catch (error) {
    return new NextResponse(null, { status: statusFor(error) });
  }

  // 302 rather than 307, the method never varying, and it is cacheable where it
  // carries its own freshness, which is what spares the next read.
  return new NextResponse(null, {
    status: 302,
    headers: { Location: signed, "Cache-Control": CACHE },
  });
}
