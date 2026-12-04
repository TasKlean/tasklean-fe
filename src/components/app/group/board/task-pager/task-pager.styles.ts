/**
 * The paint the pager's controls share: a step and the size dropdown are the
 * same pill, paging being one control in three parts.
 *
 * They are 32px rather than the app's 44px floor, as a card's own halves are:
 * this row sits under the list as the quietest thing on the board, and at full
 * height it read as a second bar. Wider than it is tall on purpose, so a short
 * pill still reads as a pill rather than as a tab.
 */

const SHAPE =
  "text-label-md gap-space-xs flex min-h-8 shrink-0 items-center rounded-full border px-3 transition-colors";

export const PILL = `${SHAPE} border-border/60 bg-card text-foreground hover:bg-muted focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none`;

// A dead end is drawn rather than hidden, so the row does not reflow as a
// reader walks to the last page.
export const PILL_OFF = `${SHAPE} border-border/60 text-muted-foreground cursor-not-allowed opacity-60`;

export const COUNT = "text-label-md text-muted-foreground px-space-sm";
