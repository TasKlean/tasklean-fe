/**
 * The pieces one notification's line is built from, and the shape a template
 * takes. A line is composed rather than written as one string, so the parts
 * that came from the data are drawn differently from our own wording.
 *
 * Deliberately not `audit/tokens`: with no pills and no pins, only two kinds of
 * piece are left, and reusing that type would import the trail's filter for
 * nothing.
 *
 * No `server-only`: the panel renders these in the browser.
 */

/** One piece of a line, saying what it is rather than how it looks. */
export type NotificationToken = {
  text: string;
  // Absent for our own copy, including the stand-in for a name the backend did
  // not send: only a real name is set apart.
  emphasis?: "name";
};

// One slot a sentence can fill, and whether what fills it is a name or our own
// stand-in for one. The backend guarantees the uid side of the context and not
// the name, so every slot has to read with the name missing.
export type NotificationPart = {
  text: string;
  known: boolean;
};

// Every slot a notification's wording can draw on, resolved once per row.
export type NotificationParts = {
  actor: NotificationPart;
  target: NotificationPart;
  task: NotificationPart;
  group: NotificationPart;
  device: NotificationPart;
  // How many tasks came loose. Only `TASK_RELEASED` reads it, and only to pick
  // between its singular and its plural.
  count: number;
};

/**
 * One event's wording.
 *
 * @param parts The slots, already resolved.
 * @param aboutMe Whether the reader is the person the event is about, which the
 * backend resolved when the row was written.
 */
export type NotificationTemplate = (
  parts: NotificationParts,
  aboutMe: boolean,
) => NotificationToken[];
