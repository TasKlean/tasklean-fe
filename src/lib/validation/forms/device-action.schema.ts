/**
 * The device buttons' only input: which device. It goes through a schema like
 * every other form, so a tampered or missing uid is refused here rather than
 * becoming a confusing 404 from the backend.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import { uidRule } from "@/lib/validation/rules/rules";

export const deviceActionSchema = z.object({
  deviceUid: uidRule("Pick a device."),
});

export type DeviceActionFields = z.infer<typeof deviceActionSchema>;

/** Parses the device a button was pressed for. */
export function parseDeviceAction(input: unknown): Parsed<DeviceActionFields> {
  return parseWith(deviceActionSchema, input);
}
