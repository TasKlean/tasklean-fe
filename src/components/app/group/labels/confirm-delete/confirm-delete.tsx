/**
 * The question a label's own row asks before it is deleted, in the row rather
 * than in a dialog, as every destructive press on this screen does.
 *
 * A form rather than a handler, so the press still works with no JavaScript,
 * and it posts the group as well as the label: an action never sees the route.
 */

"use client";

import { Loader2 } from "lucide-react";
import {
  CONFIRM_BUTTON,
  CONFIRM_QUESTION,
  QUIET_BUTTON,
  SPINNER,
} from "@/components/app/group/labels/labels.styles";

type ConfirmDeleteProps = {
  // Named in full, since the row it sits in is a chip rather than a sentence.
  question: string;
  groupUid: string;
  uid: string | undefined;
  // The dispatch of whichever delete this row runs.
  remove: (payload: FormData) => void;
  removing: boolean;
  onCancel: () => void;
};

/** Renders the question, the press that carries it out and the way back. */
export function ConfirmDelete({
  question,
  groupUid,
  uid,
  remove,
  removing,
  onCancel,
}: Readonly<ConfirmDeleteProps>) {
  return (
    <>
      <span className={CONFIRM_QUESTION}>{question}</span>

      <form action={remove}>
        <input type="hidden" name="groupUid" value={groupUid} />
        <input type="hidden" name="uid" value={uid} />

        <button type="submit" disabled={removing} aria-busy={removing} className={CONFIRM_BUTTON}>
          {removing ? <Loader2 className={SPINNER} aria-hidden /> : null}
          {removing ? "Deleting" : "Delete"}
        </button>
      </form>

      <button type="button" onClick={onCancel} disabled={removing} className={QUIET_BUTTON}>
        Cancel
      </button>
    </>
  );
}
