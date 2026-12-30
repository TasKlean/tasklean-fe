/**
 * The paint the bell and its panel share. Written here rather than inline so
 * the trigger, the badge and the panel's own rows cannot drift apart.
 */

// The same 44px circle the account menu's trigger is, so the two sit level.
export const TRIGGER =
  "hover:bg-muted focus-visible:ring-ring relative flex size-11 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none";

// Over the bell's own top right corner. `pointer-events-none` so the count can
// never swallow the press it sits on.
export const BADGE =
  "bg-destructive text-destructive-foreground text-label-sm-strong pointer-events-none absolute top-0.5 right-0.5 flex min-w-5 items-center justify-center rounded-full px-1 leading-5";

// The bell is not at the screen's edge, the avatar sitting to its right, so a
// panel hanging off it overflows the left: 32px at 360, 26 at 390, 2 at 414.
// Below `sm` it spans the viewport instead, which is what centres it, and
// `--panel-top` is the wrapper's own measured bottom, so the caret anchored in
// that wrapper meets the panel's edge wherever the bell happens to sit.
// From `sm` it is pulled 3rem past the bell, the avatar's 44px and the 4px
// beside it, so its right edge lands on the header's own content edge and the
// caret clears the 12px corner it was sitting on at `right-0`.
export const PANEL =
  "bg-card border-border/60 shadow-level-3 fixed inset-x-margin top-[var(--panel-top,4rem)] z-50 mt-2 overflow-hidden rounded-xl border sm:absolute sm:inset-x-auto sm:-right-12 sm:top-full sm:w-[26rem]";

// The notch joining the panel to the bell. A square turned 45 degrees, so its
// top and left borders become the two edges a reader sees, centred on the
// panel's own top edge: its fill then covers the border it is sitting on, which
// is what makes the two read as one shape. Drawn after the panel, both at the
// same level, so that covering actually happens.
export const CARET =
  "bg-card border-border/60 absolute top-full left-1/2 z-50 size-3 -translate-x-1/2 translate-y-[2px] rotate-45 border-t border-l";

// Only the rows scroll, so the heading and the filter stay put above them.
export const SCROLLER = "scrollbar-slim max-h-[min(28rem,60svh)] overflow-y-auto";

// Quiet by design: both are chrome beside the list rather than the point of it.
// 32px, under the app's 44px floor as the board's pager is: a full-height press
// beside the heading would read as a second bar over a list of three rows.
// The chrome beside the heading: the press is underlined, being words rather
// than a shape, and the icon beside it is the same 32px square.
export const QUIET_PRESS =
  "text-label-sm text-muted-foreground hover:text-foreground focus-visible:ring-ring px-space-sm flex h-8 items-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";

export const UNDERLINE = "underline underline-offset-2";

// Square rather than the press's padded pill, there being an icon in it and no
// words to pad around.
export const ICON_PRESS =
  "text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring flex size-8 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none";

// The three dots at the head of a row. Raised over the row's own stretched
// link, which covers every pixel and would otherwise take the press.
export const ROW_MENU_PRESS = `${ICON_PRESS} relative z-10 -mt-1 -mr-1`;

// `fixed`, so the list's own `overflow-y-auto` cannot clip it: an absolute
// panel is cut off at the scroller's edge, which is why the filter panel's
// list sits in flow instead. The cost is coordinates measured on each open,
// and a menu that closes rather than follows when the list scrolls.
export const ROW_MENU_PANEL =
  "bg-card border-border/60 shadow-level-3 p-space-xs gap-space-xs fixed z-50 flex w-max min-w-48 max-w-[calc(100vw-2rem)] flex-col rounded-xl border";

export const MENU_ROW =
  "text-label-md text-foreground hover:bg-muted focus-visible:ring-ring gap-space-sm px-space-sm flex min-h-11 w-full items-center rounded-lg text-left transition-colors focus-visible:ring-2 focus-visible:outline-none";

export const MENU_ICON = "text-muted-foreground size-4 shrink-0";

// 32px, under the app's 44px floor as the board's pager is: it picks what the
// list is read over rather than doing anything to it.
export const SEGMENT =
  "text-label-sm focus-visible:ring-ring h-8 rounded-full px-space-sm transition-colors focus-visible:ring-2 focus-visible:outline-none";

export const SEGMENT_ON = "bg-secondary text-secondary-foreground";
export const SEGMENT_OFF = "text-muted-foreground hover:text-foreground";

export const ROW = "px-space-md py-space-sm gap-space-sm border-border/60 flex border-t";

// A whole row is the press, so the ring goes on the row and the link is
// stretched over it, exactly as a task row does it.
export const ROW_LINK =
  "focus-visible:outline-none after:absolute after:inset-0 after:content-['']";

// The fill itself is `rowFill`, which has to answer for the unread state as
// well, so nothing here sets a background.
export const ROW_PRESSABLE =
  "has-[a:focus-visible]:ring-ring relative transition-colors has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-inset";

// The mark saying which half of the catalog a row came from: a household's own
// doings, or the account itself. Decoration beside a sentence that already
// names the group, so the eye can sort the list without reading it.
export const SCOPE_MARK = "text-muted-foreground mt-0.5 size-4 shrink-0";

// Keeps the column where the scope is unknown, so nothing shifts.
export const SCOPE_BLANK = "mt-0.5 size-4 shrink-0";

// An unread row's sentence comes forward; a read one recedes, which is the
// second channel the fill alone would not give.
export const LINE_UNREAD = "text-body-md text-foreground";
export const LINE_READ = "text-body-md text-muted-foreground";
