/**
 * The line one notification reads as. Mirrors the notification service's own
 * push templates, wording and structure alike, so a buzz on a phone and a row
 * in the bell say the same thing.
 *
 * Three things vary per event: whether the reader is the person it is about,
 * whether an actor was recorded at all, and, for one event, how many tasks it
 * covers.
 */

import { humanise } from "@/lib/text/humanise/humanise";
import type {
  NotificationContext,
  NotificationResponse,
} from "@/lib/notifications/notifications.types";
import type {
  NotificationPart,
  NotificationParts,
  NotificationTemplate,
  NotificationToken,
} from "@/lib/notifications/labels/labels.types";

// Where a slot goes in a template, matching the service's own {{.Actor}}.
const SLOT = /\{(\w+)\}/g;

/** Resolves one slot, falling back to a stand-in that is never set in bold. */
function part(value: string | undefined, fallback: string): NotificationPart {
  const text = value?.trim();
  return text ? { text, known: true } : { text: fallback, known: false };
}

/** Resolves every slot a template could ask for, once per row. */
function partsOf(context: NotificationContext): NotificationParts {
  return {
    actor: part(context.actorName, "somebody"),
    target: part(context.targetName, "somebody"),
    task: part(context.taskName, "a task"),
    group: part(context.groupName, "a group"),
    device: part(context.deviceName, "a new device"),
    count: context.taskCount ?? 1,
  };
}

/**
 * Builds a line from a template and the slots it names.
 *
 * @returns The pieces, with the first letter capitalised so a sentence opening
 * on a stand-in still reads as one.
 */
function compose(template: string, parts: NotificationParts): NotificationToken[] {
  const tokens: NotificationToken[] = [];
  let at = 0;

  for (const match of template.matchAll(SLOT)) {
    const before = template.slice(at, match.index);
    if (before) tokens.push({ text: before });

    const slot = parts[match[1] as keyof NotificationParts];
    if (typeof slot === "number") {
      tokens.push({ text: String(slot) });
    } else {
      tokens.push(slot.known ? { text: slot.text, emphasis: "name" } : { text: slot.text });
    }

    at = match.index + match[0].length;
  }

  const rest = template.slice(at);
  if (rest) tokens.push({ text: rest });

  const first = tokens[0];
  if (first) first.text = first.text.charAt(0).toUpperCase() + first.text.slice(1);

  return tokens;
}

/** Writes an account notice, which is one fixed line in the second person. */
function notice(line: string): NotificationTemplate {
  return (parts) => compose(line, parts);
}

const TEMPLATES: Record<string, NotificationTemplate> = {
  // ---------- tasks ----------
  TASK_UPDATED: (p) => compose("{actor} updated {task} in {group}.", p),
  TASK_ASSIGNED: (p, me) =>
    me
      ? compose("{actor} assigned you {task} in {group}.", p)
      : compose("{actor} assigned {task} to {target} in {group}.", p),
  TASK_UNASSIGNED: (p, me) =>
    me
      ? compose("{actor} unassigned {task} from you in {group}.", p)
      : compose("{actor} unassigned {task} from {target} in {group}.", p),
  TASK_CLAIMED: (p) => compose("{actor} claimed {task} in {group}.", p),
  TASK_HANDED_BACK: (p, me) =>
    me
      ? compose("{task} was handed back to you in {group}.", p)
      : compose("{task} was handed back to {target} in {group}.", p),
  TASK_RELEASED: (p, me) => {
    if (me) {
      return p.count === 1
        ? compose("The {count} task you were holding in {group} is back in the pool.", p)
        : compose("The {count} tasks you were holding in {group} are back in the pool.", p);
    }
    return p.count === 1
      ? compose("{count} task {target} was holding in {group} needs a new owner.", p)
      : compose("{count} tasks {target} was holding in {group} need a new owner.", p);
  },
  TASK_ARCHIVED: (p) => compose("{actor} archived {task} in {group}.", p),
  TASK_DELETED: (p) => compose("{actor} deleted {task} in {group}.", p),
  TASK_NUDGED: (p, me) =>
    me
      ? compose("{actor} gave you a nudge about {task} in {group}.", p)
      : compose("{actor} gave {target} a nudge about {task} in {group}.", p),
  TASK_DUE_SOON: (p, me) =>
    me
      ? compose("{task} is due soon in {group}.", p)
      : compose("{task} is due soon for {target} in {group}.", p),
  TASK_DUE_NOW: (p, me) =>
    me
      ? compose("{task} is due now in {group}.", p)
      : compose("{task} is due now for {target} in {group}.", p),

  // ---------- rounds ----------
  ROUND_COMPLETED: (p) => compose("{actor} completed {task} in {group}.", p),
  ROUND_SKIPPED: (p) => compose("{actor} skipped {task} in {group}.", p),
  ROUND_MISSED: (p) => compose("{task} was missed in {group}.", p),
  ROUND_UNDONE: (p) => compose("{actor} reopened {task} in {group}.", p),

  // ---------- the group itself ----------
  // These three name no actor in the catalog, so one may be absent, and the
  // group is the subject rather than a suffix: an unnamed one drops out of the
  // sentence instead of standing in, which would read "the group a group".
  GROUP_UPDATED: (p) => {
    if (p.actor.known) {
      return p.group.known
        ? compose("{actor} updated the group {group}.", p)
        : compose("{actor} updated the group.", p);
    }
    return p.group.known
      ? compose("The group {group} was updated.", p)
      : compose("The group was updated.", p);
  },
  INVITE_CODE_ROTATED: (p) => {
    if (p.actor.known) {
      return p.group.known
        ? compose("{actor} created a new invite code for {group}.", p)
        : compose("{actor} created a new invite code.", p);
    }
    return p.group.known
      ? compose("{group} has a new invite code.", p)
      : compose("There is a new invite code.", p);
  },
  GROUP_DELETED: (p) => {
    if (p.actor.known) {
      return p.group.known
        ? compose("{actor} deleted the group {group}.", p)
        : compose("{actor} deleted the group.", p);
    }
    return p.group.known
      ? compose("The group {group} was deleted.", p)
      : compose("The group was deleted.", p);
  },

  // ---------- memberships ----------
  // The "you" wording of a join and of leaving is unreachable, the backend
  // dropping the actor from their own event and both naming the same person,
  // but it is written rather than assumed: `aboutMe` is the backend's answer
  // and a recipient rule it changed would otherwise misname the reader.
  MEMBER_JOINED: (p, me) =>
    me ? compose("You joined {group}.", p) : compose("{target} joined {group}.", p),
  MEMBER_ADDED: (p, me) => {
    if (me) {
      return p.actor.known
        ? compose("{actor} added you to {group}.", p)
        : compose("You were added to {group}.", p);
    }
    return p.actor.known
      ? compose("{actor} added {target} to {group}.", p)
      : compose("{target} was added to {group}.", p);
  },
  MEMBER_LEFT: (p, me) =>
    me ? compose("You left {group}.", p) : compose("{target} left {group}.", p),
  MEMBER_REMOVED: (p, me) => {
    if (me) {
      return p.actor.known
        ? compose("{actor} removed you from {group}.", p)
        : compose("You were removed from {group}.", p);
    }
    return p.actor.known
      ? compose("{actor} removed {target} from {group}.", p)
      : compose("{target} was removed from {group}.", p);
  },
  MEMBER_ROLE_CHANGED: (p, me) => {
    if (me) {
      return p.actor.known
        ? compose("{actor} changed your role in {group}.", p)
        : compose("Your role in {group} was changed.", p);
    }
    return p.actor.known
      ? compose("{actor} changed the role of {target} in {group}.", p)
      : compose("The role of {target} in {group} was changed.", p);
  },
  MEMBER_INHERITED_ADMIN: (p, me) =>
    me
      ? compose("You are now an administrator of {group}.", p)
      : compose("{target} is now an administrator of {group}.", p),
  MEMBER_READMITTED: (p, me) => {
    if (me) {
      return p.actor.known
        ? compose("{actor} readmitted you to {group}.", p)
        : compose("You were readmitted to {group}.", p);
    }
    return p.actor.known
      ? compose("{actor} readmitted {target} to {group}.", p)
      : compose("{target} was readmitted to {group}.", p);
  },

  // ---------- account notices ----------
  // The service's own email headings, which are already one line in the second
  // person. A code sent and a code resent share theirs, being the same notice.
  VERIFICATION_CODE_SENT: notice("Verify your email."),
  VERIFICATION_CODE_RESENT: notice("Verify your email."),
  WELCOME: notice("Welcome to TasKlean."),
  REGISTRATION_ON_EXISTING_EMAIL: notice("Somebody tried to register with your email address."),
  PASSWORD_RESET_LINK: notice("You asked to reset your password."),
  PASSWORD_RESET_ON_GOOGLE_ACCOUNT: notice(
    "You asked to reset a password this account does not have.",
  ),
  PASSWORD_CHANGED: notice("Your password was changed."),
  PASSWORD_SET: notice("A password was added to your account."),
  GOOGLE_LINKED: notice("Google was linked to your account."),
  GOOGLE_UNLINKED: notice("Google was unlinked from your account."),
  ACCOUNT_DEACTIVATED: notice("Your account was deactivated."),
  TWO_FACTOR_ENABLED: notice("Two-factor authentication is on."),
  TWO_FACTOR_DISABLED: notice("Two-factor authentication is off."),
  RECOVERY_CODES_REGENERATED: notice("New recovery codes were generated."),
  RECOVERY_CODE_USED: notice("A recovery code was used to sign in."),
  NEW_DEVICE_SIGN_IN: (p) =>
    p.device.known
      ? compose("New sign-in to your account from {device}.", p)
      : compose("New sign-in to your account.", p),
};

/**
 * Builds the line one notification reads as.
 *
 * @param notification The row as the backend sent it.
 * @returns The pieces of the sentence. An event the catalog has grown since we
 * wrote copy for it is worded from its own constant rather than dropped, so the
 * bell never shows a blank row.
 */
export function notificationLine(notification: NotificationResponse): NotificationToken[] {
  const context = notification.context ?? {};
  const parts = partsOf(context);
  const template = notification.event ? TEMPLATES[notification.event] : undefined;

  if (template) {
    return template(parts, notification.aboutMe === true);
  }

  const said = humanise(notification.event ?? "Something happened");
  return context.groupName ? compose(`${said} in {group}.`, parts) : compose(`${said}.`, parts);
}

/** Flattens a line to the text it reads as, for a label or a test. */
export function lineText(tokens: NotificationToken[]): string {
  return tokens.map((token) => token.text).join("");
}

/** Whether we have copy for this event, which only a test asks. */
export function hasTemplate(event: string): boolean {
  return Object.hasOwn(TEMPLATES, event);
}
