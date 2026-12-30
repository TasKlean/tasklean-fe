/**
 * What a group is saved with. Separate from creating one because of the
 * picture: `PUT /api/groups/{uid}` replaces everything it is sent, so a save
 * that leaves `photoUid` out is how a picture is taken away, and a save that
 * keeps one has to post the uid the group already holds.
 *
 * A blank `photoUid` is not the same thing. The backend's own field is bounded
 * but not required, so an empty string passes its validation and then fails the
 * lookup as a 400: the field is omitted entirely or it carries a uid.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import {
  groupDescriptionRule,
  groupNameRule,
  keepTimesRule,
  optionalTextRule,
  optionalUidRule,
  timeZoneRule,
} from "@/lib/validation/rules/rules";

// What a reader actually types, which is also what the component validates as
// it goes. The two fields below it are hidden ones the form echoes back.
const typedFields = {
  name: groupNameRule,
  description: groupDescriptionRule,
};

export const editGroupSchema = z.object({
  ...typedFields,
  photoUid: optionalUidRule("That picture cannot be used."),
  // Whatever `ZoneField` holds, posted through its hidden input. It starts on
  // the group's own, never the browser's, which only one press may change.
  timeZone: timeZoneRule("That time zone cannot be used."),
  // Only read where the zone actually moved; the backend ignores it otherwise.
  keepTaskTimes: keepTimesRule,
});

const typedSchema = z.object(typedFields);

// Lenient, so even a rejected submission echoes back into the fields.
export const editGroupEchoSchema = z.object({
  name: optionalTextRule,
  description: optionalTextRule,
});

export type EditGroupFields = z.infer<typeof editGroupSchema>;

export type EditGroupErrors = Partial<Record<keyof EditGroupFields, string>>;

export type EditGroupValues = z.infer<typeof typedSchema>;

/** Parses the details a group was saved with. */
export function parseEditGroup(input: unknown): Parsed<EditGroupFields> {
  return parseWith(editGroupSchema, input);
}

/**
 * Pulls the rejected details back out, so a submit without JS loses nothing.
 *
 * Neither hidden field is among them: the form rebuilds the picture from what
 * is staged and the zone from the group, and neither is anything a reader
 * could retype.
 */
export function echoEditGroup(input: unknown): EditGroupValues {
  const result = z.safeParse(editGroupEchoSchema, input);
  const echoed = result.success ? result.data : {};

  return {
    name: echoed.name ?? "",
    description: echoed.description ?? "",
  };
}

/**
 * Returns a message per invalid field, for live feedback in the form.
 *
 * Runs the typed fields alone: the picture and the zone are hidden ones the
 * component never holds, and a required rule would report a field with nowhere
 * to show it.
 */
export function validateEditGroup(fields: EditGroupValues): EditGroupErrors {
  const result = parseWith(typedSchema, fields);
  return result.ok ? {} : result.errors;
}
