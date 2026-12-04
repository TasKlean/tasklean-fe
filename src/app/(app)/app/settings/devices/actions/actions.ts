/**
 * The device buttons' Server Actions. Each one reports its own failure back to
 * the row that called it, so a refused removal never takes the page down.
 */

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actionFailureMessage } from "@/lib/api/action-failure/action-failure";
import { GENERIC_FAILURE } from "@/lib/api/errors";
import { deviceHeaders } from "@/lib/auth/device/device";
import { clearSession, getSession } from "@/lib/auth/session/session";
import { revokeAllSessions } from "@/lib/auth/tokens/logout/logout";
import {
  listMyDevices,
  logoutDevice,
  removeAllDevices,
  removeDevice,
  renameDevice,
} from "@/lib/devices/devices";
import { isDeviceGone } from "@/lib/devices/refusals/refusals";
import { parseDeviceAction } from "@/lib/validation/forms/device-action.schema";
import { parseRenameDevice } from "@/lib/validation/forms/rename-device.schema/rename-device.schema";

export type DeviceActionState = {
  error: string | null;
};

export type RenameDeviceState = {
  error: string | null;
  // Absent until a save has answered, which is what the status pill waits for.
  done?: boolean;
};

const DEVICES_PATH = "/app/settings/devices";

/**
 * Reports a press against a device that is not there any more.
 *
 * @returns The quiet state, the row it was pressed on leaving with the list
 * this refreshes, or null when the failure was something else to report.
 */
function alreadyGone(error: unknown): DeviceActionState | null {
  if (!isDeviceGone(error)) return null;

  revalidatePath(DEVICES_PATH);
  return { error: null };
}

/**
 * Reports whether a device is the browser making this request.
 *
 * Asked of the backend rather than of the form, so a tampered field cannot
 * sign anyone out, and answered `false` when unknown, so an unreadable list
 * leaves the session alone instead of ending it.
 */
async function isThisBrowser(deviceUid: string): Promise<boolean> {
  try {
    const devices = await listMyDevices();
    return devices.some((device) => device.uid === deviceUid && device.currentDevice === true);
  } catch {
    return false;
  }
}

/**
 * Ends the session on one device, leaving the device listed.
 *
 * Ending this browser's own session has to clear the cookie too. The backend
 * only revokes refresh tokens, so the access token in the cookie keeps working
 * until it expires, which in dev is a year: without this the page would claim
 * you were still signed in.
 */
export async function signOutDeviceAction(
  _previous: DeviceActionState,
  formData: FormData,
): Promise<DeviceActionState> {
  const parsed = parseDeviceAction(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.errors.deviceUid ?? GENERIC_FAILURE };

  const ourOwn = await isThisBrowser(parsed.values.deviceUid);

  try {
    await logoutDevice(parsed.values.deviceUid);
  } catch (error) {
    return alreadyGone(error) ?? { error: actionFailureMessage(error) };
  }

  if (ourOwn) {
    await clearSession();
    // Outside the try: redirect() signals by throwing.
    redirect("/login?signedOut=device");
  }

  revalidatePath(DEVICES_PATH);
  return { error: null };
}

/**
 * Removes a device and revokes whatever session it held.
 *
 * Removing this browser ends its own session, so it leaves the same way a
 * sign-out does. That also covers emptying the list: the only device you can
 * remove last is your own.
 */
export async function removeDeviceAction(
  _previous: DeviceActionState,
  formData: FormData,
): Promise<DeviceActionState> {
  const parsed = parseDeviceAction(Object.fromEntries(formData));
  if (!parsed.ok) return { error: parsed.errors.deviceUid ?? GENERIC_FAILURE };

  const ourOwn = await isThisBrowser(parsed.values.deviceUid);

  try {
    await removeDevice(parsed.values.deviceUid);
  } catch (error) {
    return alreadyGone(error) ?? { error: actionFailureMessage(error) };
  }

  if (ourOwn) {
    await clearSession();
    // Outside the try: redirect() signals by throwing.
    redirect("/login?signedOut=device");
  }

  revalidatePath(DEVICES_PATH);
  return { error: null };
}

/**
 * Renames one device.
 *
 * The new name is not handed back: the row renders the label the page read, so
 * the revalidation is what updates it, and a refused save leaves the old one.
 */
export async function renameDeviceAction(
  _previous: RenameDeviceState,
  formData: FormData,
): Promise<RenameDeviceState> {
  const parsed = parseRenameDevice(Object.fromEntries(formData));
  if (!parsed.ok) {
    return { error: parsed.errors.name ?? parsed.errors.deviceUid ?? GENERIC_FAILURE };
  }

  try {
    await renameDevice(parsed.values.deviceUid, parsed.values.name);
  } catch (error) {
    return alreadyGone(error) ?? { error: actionFailureMessage(error) };
  }

  revalidatePath(DEVICES_PATH);
  return { error: null, done: true };
}

/**
 * Removes every device and the sessions on them, this browser's included.
 *
 * No session read first, unlike signing out everywhere: the backend revokes by
 * user, so the access token `serverApi` already carries is all it needs.
 */
export async function removeAllDevicesAction(
  _previous: DeviceActionState,
): Promise<DeviceActionState> {
  try {
    await removeAllDevices();
  } catch (error) {
    return { error: actionFailureMessage(error) };
  }

  await clearSession();
  // Outside the try: redirect() signals by throwing.
  redirect("/login?signedOut=devices");
}

/**
 * Ends every session, this browser's included, and sends them to sign in again.
 *
 * Unlike ordinary logout this one reports failure rather than swallowing it:
 * someone pressing it believes every other session is gone, and a silent
 * failure would leave them believing it wrongly.
 */
export async function signOutEverywhereAction(
  _previous: DeviceActionState,
): Promise<DeviceActionState> {
  const session = await getSession();
  if (!session) redirect("/login");

  try {
    await revokeAllSessions(session.refreshToken, await deviceHeaders());
  } catch (error) {
    return { error: actionFailureMessage(error) };
  }

  await clearSession();
  // Outside the try: redirect() signals by throwing.
  redirect("/login?signedOut=all");
}
