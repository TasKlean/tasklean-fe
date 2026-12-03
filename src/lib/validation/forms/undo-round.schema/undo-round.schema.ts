/**
 * Which round a press is taking back. No form posts it: the press hands the
 * action the round it sits on, so both uids arrive from the browser and both
 * are checked here.
 */

import * as z from "zod/mini";
import { parseWith, type Parsed } from "@/lib/validation/parse/parse";
import { uidRule } from "@/lib/validation/rules/rules";

export const undoRoundSchema = z.object({
  groupUid: uidRule("Pick a group."),
  roundUid: uidRule("Pick a round."),
});

export type UndoRoundFields = z.infer<typeof undoRoundSchema>;

/** Parses the round a press is taking back. */
export function parseUndoRound(input: unknown): Parsed<UndoRoundFields> {
  return parseWith(undoRoundSchema, input);
}
