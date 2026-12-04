/**
 * The paint the share's blocks share: the cards, the mark in a card's corner,
 * and the tracks a window and a figure are chosen on. One file, so the hero,
 * the list and the titles read as one surface rather than three.
 *
 * Every tone is written whole rather than layered over a quieter one: two
 * utilities for the same property resolve in the stylesheet, where a class
 * list has no say.
 */

export const CARD = "border-border/60 bg-card rounded-xl border";

// The card the podium wears, which is the one thing on the page the brand
// colour is spent on: it is what a reader looks at first.
export const CARD_FILLED =
  "bg-primary text-primary-foreground rounded-xl border border-transparent";

// A quieter block for the titles, which are the page's footnotes rather than
// its figures.
export const CARD_QUIET = "bg-muted/50 rounded-xl";

export const CARD_LABEL = "text-label-lg text-muted-foreground";

export const CARD_LABEL_ON = "text-label-lg text-primary-foreground/80";

// The mark in a card's corner, tinted per card, so the three read as a set.
export const TILE = "grid size-10 shrink-0 place-items-center rounded-lg";

export const FIGURE = "text-display-lg-mobile sm:text-display-lg text-foreground";

export const UNIT = "text-title-md text-muted-foreground";

export const CAPTION = "text-label-md text-muted-foreground";

// Under a rule at the foot of a card: the average, the trend, or the title the
// leader holds.
export const FOOTER = "mt-space-md pt-space-md border-border/60 border-t";

export const FOOTER_ON = "mt-space-md pt-space-md border-primary-foreground/20 border-t";

export const CHIP_SOFT =
  "text-label-md gap-space-xs px-space-sm bg-muted text-muted-foreground inline-flex items-center rounded-full py-1";

// The same chip where a rise is what it carries, which is the one place on the
// page a colour means good news.
export const CHIP_UP =
  "text-label-md gap-space-xs px-space-sm bg-success-subtle text-success-subtle-foreground inline-flex items-center rounded-full py-1";

export const CHIP_ON =
  "text-label-md gap-space-xs px-space-sm bg-primary-foreground/15 text-primary-foreground inline-flex items-center rounded-full py-1";

// A segmented choice, the same shape the board's layout picker runs on: one
// pill moving along a track rather than a row of loose chips. Carries no
// display of its own, since one track is drawn at a width the other is not.
export const TRACK =
  "border-border/60 bg-card gap-1 w-fit max-w-full items-center rounded-full border p-0.5";

// 32px rather than the app's 44px floor, as the board's pager is: these pick
// what the figures are read over rather than doing anything to the household,
// so they sit beside the heading as chrome rather than as the page's presses.
// Wider than they are tall, or a short segment reads as a tab.
export const SEGMENT =
  "text-label-md focus-visible:ring-ring flex min-h-8 items-center justify-center rounded-full px-3 whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:outline-none";

// The fill a filter that is on wears everywhere else in the app.
export const SEGMENT_ON = "bg-secondary text-secondary-foreground";

export const SEGMENT_OFF = "text-muted-foreground hover:bg-muted hover:text-foreground";

// The pill above the track, naming the days the window actually covers. The
// track's own height, so the control column reads as one control.
export const PILL =
  "text-label-md gap-space-xs border-border/60 bg-card text-foreground hover:bg-muted focus-visible:ring-ring flex min-h-8 max-w-full items-center rounded-full border px-3 transition-colors focus-visible:ring-2 focus-visible:outline-none";

export const PILL_ON =
  "text-label-md gap-space-xs bg-secondary text-secondary-foreground focus-visible:ring-ring flex min-h-8 max-w-full items-center rounded-full border border-transparent px-3 transition-colors focus-visible:ring-2 focus-visible:outline-none";
