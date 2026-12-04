/**
 * The paint a filtered list's menus share: the pill that opens one, the panel
 * it drops, the rows inside it and the two days a range of the reader's own is
 * typed into. One file, because the panels are the same box swapped for each
 * other, so a row in any of them has to measure the same.
 */

// Full width on a phone, where the two menus split the row between them, so a
// panel hangs off a gutter rather than off wherever the label happened to end.
export const TRIGGER =
  "text-label-md gap-space-xs px-space-md flex min-h-11 w-full min-w-0 items-center rounded-full border transition-colors sm:w-auto";

// Held to the trigger's own edge while it is full width, beside the label once
// it is not.
export const TRIGGER_ARROW = "ml-auto size-4 shrink-0 sm:ml-0";

export const TRIGGER_QUIET = "border-border/60 bg-card text-foreground hover:bg-muted";

// What the trigger wears while it is holding something back, which is how the
// row says a filter is on without a count nobody reads at a glance.
export const TRIGGER_ON = "bg-secondary text-secondary-foreground border-transparent";

// No horizontal anchor and no width: a 256px panel hanging off the left edge of
// the right-hand pill runs off a 360px screen, so each menu names its own side,
// and the one holding a form is wider than the ones holding rows. The vertical
// anchor is the one thing it does set, so the two directions are composed from
// one box rather than layered: `top-full` beside `bottom-full` would be settled
// by the stylesheet.
const PANEL_BOX =
  "bg-card border-border/60 shadow-level-3 py-space-xs absolute z-30 overflow-hidden rounded-xl border";

export const PANEL = `${PANEL_BOX} top-full mt-2`;

// The same panel above its trigger, for a control at the foot of the page,
// where a panel dropping down opens past the end of what is on screen.
export const PANEL_UP = `${PANEL_BOX} bottom-full mb-2`;

export const ROW =
  "text-label-md gap-space-sm px-space-md flex min-h-11 w-full items-center transition-colors";

export const ROW_ON = "bg-muted text-foreground";

export const ROW_OFF = "text-muted-foreground hover:bg-muted hover:text-foreground";

// Square at the row's height, so the half that navigates and the half that
// opens the list are each a target of their own and neither is under 44px.
export const DRILL =
  "text-muted-foreground hover:bg-muted hover:text-foreground flex min-h-11 w-11 shrink-0 items-center justify-center transition-colors";

export const DIVIDER = "bg-border/60 my-space-xs h-px";

export const DAY_FIELD =
  "text-body-md bg-muted text-foreground focus-visible:ring-ring px-space-sm min-h-11 w-full rounded-md focus-visible:ring-2 focus-visible:outline-none";

export const DAY_LABEL = "text-label-sm text-muted-foreground gap-space-xs flex flex-col";

export const APPLY =
  "text-label-md px-space-md bg-primary text-primary-foreground hover:bg-primary/90 min-h-11 w-full rounded-full transition-colors";
