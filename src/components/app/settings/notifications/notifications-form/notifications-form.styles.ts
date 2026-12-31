/**
 * The paint the four kinds of row share. One grid for all of them, so the
 * column headings, the channel row, a section's own row and an event's line up
 * down the screen without any of them saying where the columns are.
 */

// 3.5rem a column is a 44px switch with room either side, which is all a phone
// can spare; from `sm` they widen to 6rem so the tally fits beside the heading
// and the two columns read as two. The side padding is here rather than on
// each kind of row, or a section's own switches sit 16px right of the ones
// under it. Measured.
export const GRID =
  "px-space-md grid grid-cols-[1fr_3.5rem_3.5rem] items-center sm:grid-cols-[1fr_6rem_6rem]";

export const CELL = "flex justify-center";

// One card holds the lot, so the screen reads as a single table rather than as
// five stacked ones, and a rule rather than a gap is what parts a section from
// the one above it.
export const CARD = "bg-card border-border/60 overflow-hidden rounded-xl border";

export const DIVIDE = "divide-border/60 divide-y";

// The name is the whole press, as a filter field's legend is, and it takes the
// whole column: a fill the width of the words alone sat in the middle of a row
// with a gap either side. The fill itself is on the row, not here.
export const SUMMARY =
  "focus-visible:ring-ring w-full rounded-md text-left focus-visible:ring-2 focus-visible:outline-none";

// The band a section's own row lights up as, edge to edge inside the card,
// which is what a row-height press should look like. Keyed on the button
// because the switches beside it are labels and must not light it. **An open
// section holds that band**, so the rows under it read as belonging to it
// rather than as a list that starts nowhere.
export const SECTION_ROW =
  "has-[button:hover]:bg-muted/40 has-[button:focus-visible]:bg-muted/40 has-[[aria-expanded=true]]:bg-muted/40 transition-colors";

export const SECTION_NAME = "gap-space-xs text-label-lg text-foreground flex min-h-11 items-center";

// No padding of its own: the 44px switch is the floor, so a row is its control
// and nothing more, which is what keeps the list tight enough to scan.
export const EVENT_ROW = "gap-space-xs flex min-w-0 items-center";

// Indented under the section it belongs to, which is what says it is one of
// that section's own rather than another entity. The floor is what lets the
// (i) beside it carry a bubble centred on itself: against the shortest name
// the circle sits 6px from the card's edge, which a 160px bubble cannot
// straddle. It wraps rather than truncating, a name nobody can read being
// worse than a row that grows. Measured, with every one of the 25 names.
// A step under the section it sits in: at `body-md` the two were the same
// 14px and the indent was all that said which was which.
export const EVENT_NAME =
  "text-body-sm text-foreground pl-space-lg sm:pl-space-xl min-w-20 break-words";

// The two rules that frame an open section's own row: the one above it, whose
// width `divide-y` has already set, and the one under it, which is the events
// list's own top border. Colour only, so opening a section moves nothing by a
// pixel, and it is the bold pair that says where a section ends and its events
// begin.
export const OPEN_EDGE = "border-t-border";

export const EVENTS = "divide-border/60 border-t-border divide-y border-t";

// `leading-none` so the digits centre on the name beside them: a label's own
// line box is taller than its glyphs, which left the count riding high.
export const COUNT = "text-label-sm text-muted-foreground leading-none";

// The column headings. `min-h-6` is the (i)'s own height, so the heading over
// Push and the one over Email are the same depth and their switches sit on one
// line. Measured.
export const HEAD = "text-label-sm text-muted-foreground gap-space-xs flex min-h-6 items-center";

export const HEAD_CELL = "pt-space-xs flex justify-center";

// The switch, and on a phone the tally under it.
export const SWITCH_CELL = "flex flex-col items-center";

// How many of the rows on screen that column is on for, which is the one thing
// a switch standing for 25 others cannot show. Decoration: the switch's own
// name already says what it is over. `leading-none` so the line it sits on is
// its digits rather than a label's own taller box.
const TALLY = "text-label-sm text-muted-foreground tabular-nums";

// Written once and placed twice: beside the heading where the column is wide
// enough to hold it, and under the switch on a phone where it is not. A hidden
// copy is out of the accessible tree, and both are decoration anyway.
export const TALLY_BESIDE = `${TALLY} hidden sm:inline`;

// `leading-none` only under the switch, where the line it sits on should be
// its digits; beside the heading it must share that word's own box, or the two
// centre on different lines and the figure sits low.
export const TALLY_UNDER = `${TALLY} pb-space-xs leading-none sm:hidden`;

// What the table is, in the space the headings leave. The column the switches
// line up under is what it names, so the words sit in it rather than over the
// card: the heading above says Notifications, which covers the quiet hours
// card too.
export const CARD_TITLE =
  "gap-space-xs text-label-lg text-foreground pr-space-sm row-span-2 flex min-w-0 items-center";

// The save that shares the heading's row from `lg`. Not `SubmitButton`, which
// is a full-width pill and reads `useFormStatus`: this one is told what the
// action is doing by the form that already holds it.
export const TOP_SAVE =
  "bg-primary text-primary-foreground hover:bg-primary-strong text-label-md px-space-md focus-visible:ring-ring ms-auto hidden min-h-11 shrink-0 items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 lg:flex";

// Quiet by design: putting every row back is a way out rather than the thing
// this screen is for, so it is the smallest control on the screen.
export const QUIET_PRESS =
  "text-label-sm text-muted-foreground hover:text-foreground focus-visible:ring-ring px-space-sm flex h-11 items-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";

export const CONFIRM_PRESS =
  "bg-secondary text-secondary-foreground text-label-sm focus-visible:ring-ring px-space-md flex h-11 items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";

// A card of its own above the table, not a band of it: it is a rule over
// everything in there rather than another row, and the two share one save.
export const QUIET_CARD =
  "bg-card border-border/60 p-space-md gap-space-md flex flex-col rounded-xl border";

export const QUIET_TIMES = "gap-space-sm flex flex-col sm:flex-row sm:items-end";

// The line the save's answer is drawn on. Its height is held whether or not
// anything is in it, so a switch moving does not push the card down with it.
export const STATUS_LINE = "flex min-h-7 items-center";
