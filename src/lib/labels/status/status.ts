/**
 * Which labels a list answers with. Only the trail's pickers ask for anything
 * but the live ones, so the parameter is left off everywhere else: the endpoint
 * reads an absent value as `ACTIVE` and refuses one it does not know with a
 * 400, an empty string among them.
 */

export const LABEL_STATUSES = ["ACTIVE", "DELETED", "ALL"] as const;

export type LabelStatus = (typeof LABEL_STATUSES)[number];
