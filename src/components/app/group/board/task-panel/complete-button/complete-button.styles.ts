/**
 * The paint the four Complete presses share: the live one, the one that only
 * leads to the view taking a photo, and the two dead ones.
 *
 * The header's press is a pill beside the task's name and the footer's takes
 * the width of its row, so every one of them is drawn at one of two sizes.
 */

export const SHELL =
  "bg-primary text-primary-foreground hover:bg-primary-strong gap-space-xs flex items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-70";

// Grey, where the add-task press keeps its brand colour while disabled: that
// one waits on us to build something, where this is a task that is simply not
// the reader's to finish.
export const HELD =
  "bg-muted text-muted-foreground gap-space-xs flex items-center justify-center rounded-full font-semibold disabled:cursor-not-allowed";

// The press that stands where a dead one used to, in the one colour a nudge
// wears: the chip on a row and this press are the same act, so a reader meets
// one tone wherever it is offered. Never the brand fill, which would read as
// finishing a task the reader cannot finish.
export const NUDGE =
  "bg-nudge text-nudge-foreground focus-visible:ring-ring gap-space-xs flex items-center justify-center rounded-full font-semibold transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-70 focus-visible:ring-2 focus-visible:outline-none";

export const SIZES = {
  sm: "text-label-md min-h-9 px-space-sm",
  lg: "text-label-lg min-h-11 w-full px-space-md",
} as const;

// The two halves of one pill, so the choice reads as an extension of the press
// rather than as a second control beside it.
export const SPLIT = "rounded-l-full";

export const PRESS_ICON = "size-4 shrink-0";
