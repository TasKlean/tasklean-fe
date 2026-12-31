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
  /** What the household's own clock will say, which is the thing being chosen. */
  there: (city: string, time: string, day: string, moved: boolean) =>
    moved
      ? `A task due at 20:00 reads ${time}${day} in ${city}.`
      : `A task due at 20:00 still reads 20:00 in ${city}.`,
  /** What the reader will see, their own clock being what the board draws in. */
  here: (time: string, day: string, moved: boolean) =>
    moved
      ? `On your own clock it moves to ${time}${day}.`
      : `On your own clock it still reads 20:00.`,
} as const;
