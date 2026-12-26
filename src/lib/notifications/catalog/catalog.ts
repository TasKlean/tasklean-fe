/**
 * Every notification the backend raises, mirrored from its own catalog. Held so
 * a test can prove we have copy for all of them; the wire field stays a string,
 * because an event added before we have words for it must read rather than
 * crash.
 *
 * No `server-only`: the panel reads these in the browser.
 */

// The 25 a reader may switch off, grouped by the subject the settings screen
// files them under. Order is the backend's, which is what its own `entities[]`
// is derived from.
export const GROUP_EVENTS = [
  "TASK_UPDATED",
  "TASK_ASSIGNED",
  "TASK_UNASSIGNED",
  "TASK_CLAIMED",
  "TASK_HANDED_BACK",
  "TASK_RELEASED",
  "TASK_ARCHIVED",
  "TASK_DELETED",
  "TASK_NUDGED",
  "TASK_DUE_SOON",
  "TASK_DUE_NOW",
  "ROUND_COMPLETED",
  "ROUND_SKIPPED",
  "ROUND_MISSED",
  "ROUND_UNDONE",
  "GROUP_UPDATED",
  "INVITE_CODE_ROTATED",
  "GROUP_DELETED",
  "MEMBER_JOINED",
  "MEMBER_ADDED",
  "MEMBER_LEFT",
  "MEMBER_REMOVED",
  "MEMBER_ROLE_CHANGED",
  "MEMBER_INHERITED_ADMIN",
  "MEMBER_READMITTED",
] as const;

// The 16 nobody may switch off. They reach the bell as well as the inbox, so
// somebody who deleted the email still finds the notice here.
export const ACCOUNT_EVENTS = [
  "VERIFICATION_CODE_SENT",
  "VERIFICATION_CODE_RESENT",
  "WELCOME",
  "REGISTRATION_ON_EXISTING_EMAIL",
  "PASSWORD_RESET_LINK",
  "PASSWORD_RESET_ON_GOOGLE_ACCOUNT",
  "PASSWORD_CHANGED",
  "PASSWORD_SET",
  "GOOGLE_LINKED",
  "GOOGLE_UNLINKED",
  "ACCOUNT_DEACTIVATED",
  "TWO_FACTOR_ENABLED",
  "TWO_FACTOR_DISABLED",
  "RECOVERY_CODES_REGENERATED",
  "RECOVERY_CODE_USED",
  "NEW_DEVICE_SIGN_IN",
] as const;

export const NOTIFICATION_EVENTS = [...GROUP_EVENTS, ...ACCOUNT_EVENTS] as const;

export type GroupEvent = (typeof GROUP_EVENTS)[number];
export type AccountEvent = (typeof ACCOUNT_EVENTS)[number];
export type NotificationEventName = (typeof NOTIFICATION_EVENTS)[number];

// Which half of the catalog a notification came from, which is the mark its row
// wears: a household's own doings, or something about the account itself.
export type NotificationScope = "group" | "account";

// The two that end somebody's access to the group they are about, so a row
// naming one must not offer a way into it.
const UNREACHABLE: ReadonlySet<string> = new Set(["GROUP_DELETED", "MEMBER_REMOVED"]);

/**
 * Whether this event leaves its reader unable to open the group it names.
 *
 * @param event The event's own constant, whatever the backend sent.
 */
export function leavesGroupUnreachable(event: string): boolean {
  return UNREACHABLE.has(event);
}

/**
 * Whether a reader may switch this event off, which is what decides if it
 * belongs on a settings screen.
 *
 * @param event The event's own constant. One we do not recognise is read as
 * configurable, matching the 25 being the open-ended half of the catalog.
 */
export function isConfigurableEvent(event: string): boolean {
  return !(ACCOUNT_EVENTS as readonly string[]).includes(event);
}

/**
 * Which half of the catalog an event belongs to.
 *
 * @param event The event's own constant, whatever the backend sent.
 * @returns `null` for one we do not recognise, rather than a guess: its row
 * then wears no mark at all, exactly as the settings screen draws no (i) for an
 * event it has no words for.
 */
export function notificationScope(event: string): NotificationScope | null {
  if ((ACCOUNT_EVENTS as readonly string[]).includes(event)) return "account";
  if ((GROUP_EVENTS as readonly string[]).includes(event)) return "group";

  return null;
}
