/**
 * What the task form's parts work out rather than draw. The stretches live
 * here because the field offers them and the editor has to tell a stored value
 * that is one of them from a typed number.
 */

// The four stretches most tasks are, in minutes.
export const ESTIMATE_PRESETS = [15, 30, 45, 60];

/** Words a stretch the way a press should read it. */
export function presetLabel(minutes: number): string {
  return minutes < 60 ? `${minutes}m` : `${minutes / 60}h`;
}

/** Reports whether a stored value is one of the stretches on offer. */
export function isPreset(value: string): boolean {
  return ESTIMATE_PRESETS.some((preset) => String(preset) === value);
}

/**
 * Settles the picture a save will post, which is why the submit is intercepted
 * at all: a staged one has to reach the bucket and come back as a uid first.
 *
 * @param staged Whether the picker is holding bytes nobody has sent yet.
 * @param send What sends them, answering with the uid or null.
 * @param kept The uid the task already holds, which an edit reposts: a save
 * replaces the whole task, so an omitted uid is what takes a picture away.
 * @returns False where the upload failed and the save must not go on, the
 * picker already saying why and a save being what would clear the picture.
 */
export async function attachPhoto(
  data: FormData,
  staged: boolean,
  send: () => Promise<string | null>,
  kept: string | null,
): Promise<boolean> {
  data.delete("photoUid");

  if (staged) {
    const uid = await send();
    if (!uid) return false;

    data.set("photoUid", uid);
    return true;
  }

  if (kept) data.set("photoUid", kept);

  return true;
}
