/**
 * What a form's save is up to, as one line under the screen's own title.
 *
 * Its height is held whether or not anything is in it, so a control moving
 * does not push the form down with it, which is the one thing a reader is
 * looking at when they move one.
 *
 * The reminder wins over the answer: what a save did is history the moment the
 * draft moves on from it.
 */

import { FormNotice } from "@/components/common/form-notice";

type SaveStatusProps = {
  // True while what is on screen differs from what is stored.
  dirty: boolean;
  // What the last save did, where one landed. Ignored while `dirty`.
  saved?: string | null;
};

// Short: it is read in a line of its own with the form directly under it, and
// a sentence there reads as prose where a marker belongs.
const UNSAVED = "Unsaved changes";

export const SAVED = "Saved";

/** Renders the save's own line, or the space it would take. */
export function SaveStatus({ dirty, saved = null }: Readonly<SaveStatusProps>) {
  const words = dirty ? UNSAVED : saved;

  if (!words) return null;

  return (
    <FormNotice tone={dirty ? "info" : "success"} compact>
      {words}
    </FormNotice>
  );
}
