/** The words the zone field and its one question are read in. */

export const ZONE_FIELD = {
  about:
    "Every due date in this group is read on this clock, whoever is looking and wherever they are.",
  question: "What happens to due times?",
  questionAbout:
    "Only tasks that are still open and carry a time of day. A task due on a day with no time never moves.",
  keep: "Keep times",
  shift: "Shift times",
  sample: "20:00",
  kept: "A task with its due time set for 20:00 stays at 20:00 in the new time zone.",
  moved: (to: string, day: string, gap: string) =>
    `A task with its due time set for 20:00 moves to ${to}${day} in the new time zone (${gap}).`,
} as const;

/** The words the zone picker's own panel is read in. */
export const ZONE_SELECT = {
  search: "Search time zones",
  list: "Time zones",
  none: "No time zones match that.",
} as const;
