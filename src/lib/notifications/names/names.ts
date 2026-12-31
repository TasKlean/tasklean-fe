/**
 * What a notification setting is called on the two settings screens. Short on
 * purpose: every row is drawn under its own section heading, which supplies
 * the noun, so a list of them reads as a list rather than as the same word
 * eleven times. The wording follows the sender's own push titles, so a buzz on
 * a phone and the switch that silences it name the same thing.
 * No `server-only`: both screens draw these in the browser.
 */

import { humanise } from "@/lib/text/humanise/humanise";
import type { NotificationChannel } from "@/lib/notifications/settings/settings.types";

// What each channel is called. Here rather than with one screen's own copy,
// because both notification screens read it.
// What the first column of either settings table lists, read by both so the
// account's and a group's cannot drift.
export const EVENTS_TITLE = "Notify me about";

export const CHANNEL_WORDS: Record<NotificationChannel, string> = {
  email: "Email",
  push: "Push",
};

// Keyed by the backend's own constants. A row the catalog has grown since
// these were written is still drawn, worded by `humanise` rather than blank.
const EVENT_NAMES: Record<string, string> = {
  TASK_UPDATED: "Updated",
  TASK_ASSIGNED: "Assigned",
  TASK_UNASSIGNED: "Unassigned",
  TASK_CLAIMED: "Claimed",
  TASK_HANDED_BACK: "Handed back",
  TASK_RELEASED: "Came loose",
  TASK_ARCHIVED: "Archived",
  TASK_DELETED: "Deleted",
  TASK_NUDGED: "Nudged",
  TASK_DUE_SOON: "Due soon",
  TASK_DUE_NOW: "Due now",
  ROUND_COMPLETED: "Done",
  ROUND_SKIPPED: "Skipped",
  ROUND_MISSED: "Missed",
  ROUND_UNDONE: "Reopened",
  GROUP_UPDATED: "Updated",
  INVITE_CODE_ROTATED: "New invite code",
  GROUP_DELETED: "Deleted",
  MEMBER_JOINED: "Someone joined",
  MEMBER_ADDED: "Someone was added",
  MEMBER_LEFT: "Someone left",
  MEMBER_REMOVED: "Someone was removed",
  MEMBER_ROLE_CHANGED: "A role changed",
  MEMBER_INHERITED_ADMIN: "New admin",
  MEMBER_READMITTED: "Someone rejoined",
};

// What each switch controls, drawn as the (i) beside its name. Says when the
// notification arrives, since the name alone cannot: who hears about a task is
// whoever is assigned it, owns it or created it, which is nowhere on the row.
const EVENT_NOTES: Record<string, string> = {
  TASK_UPDATED: "A task you are assigned, own or created is edited.",
  TASK_ASSIGNED: "A task is assigned to you.",
  TASK_UNASSIGNED: "You are unassigned from a task.",
  TASK_CLAIMED: "Someone claims a task that nobody was assigned.",
  TASK_HANDED_BACK: "A task comes back to you after its round is finished.",
  TASK_RELEASED: "Someone leaves and their tasks become unassigned. Only admins get this.",
  TASK_ARCHIVED: "A task you are assigned, own or created is archived.",
  TASK_DELETED: "A task you are assigned, own or created is deleted.",
  TASK_NUDGED: "Someone nudges you about a task you are assigned.",
  TASK_DUE_SOON:
    "A task you are assigned is due soon. If nobody is assigned, the whole group is told.",
  TASK_DUE_NOW:
    "A task you are assigned is due now. If nobody is assigned, the whole group is told.",
  ROUND_COMPLETED: "Someone completes a round of a task you are assigned, own or created.",
  ROUND_SKIPPED: "Someone skips a round of one of those tasks.",
  ROUND_MISSED: "A round is missed. The task's people and the admins get this.",
  ROUND_UNDONE: "Someone undoes a completed round.",
  GROUP_UPDATED: "The group's name, picture or description is changed.",
  INVITE_CODE_ROTATED: "The group's invite code is replaced. Only admins get this.",
  GROUP_DELETED: "The group is deleted.",
  MEMBER_JOINED: "Someone joins the group with the invite code.",
  MEMBER_ADDED: "Someone is added to the group.",
  MEMBER_LEFT: "Someone leaves the group.",
  MEMBER_REMOVED: "Someone is removed from the group, including you.",
  MEMBER_ROLE_CHANGED: "Your role in the group is changed.",
  MEMBER_INHERITED_ADMIN: "You become an admin because the last one left.",
  MEMBER_READMITTED: "Someone who left is let back into the group.",
};

// The same nouns a group's own trail uses for its kinds, so the two screens
// name the same things alike.
const ENTITY_NAMES: Record<string, string> = {
  TASK: "Tasks",
  TASK_COMPLETION: "Rounds",
  GROUP: "Group",
  GROUP_MEMBER: "Members",
};

/** Names one setting, as it reads under its own section. */
export function eventName(event: string): string {
  return EVENT_NAMES[event] ?? humanise(event);
}

/** Names one section. */
export function entityName(entity: string): string {
  return ENTITY_NAMES[entity] ?? humanise(entity);
}

/**
 * Says when one setting's notification arrives, for the (i) beside its name.
 *
 * @returns Nothing for an event the catalog has grown since this was written,
 * so a row the copy does not cover draws no (i) rather than a wrong one.
 */
export function eventNote(event: string): string | undefined {
  return EVENT_NOTES[event];
}
