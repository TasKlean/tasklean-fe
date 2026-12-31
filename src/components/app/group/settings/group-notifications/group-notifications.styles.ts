/**
 * The paint this screen's rows share. One grid for all of them, so the column
 * headings, the row over everything, a section's own row and an event's line
 * up down the screen without any of them saying where the columns are.
 */

// The switch leads, being the only thing a reader can press, and the two marks
// follow it. A phone drops those columns entirely: four of them left a name
// about 120px, so there the pair is read out under the name instead.
// Notify holds a word, a tally and an (i), so its column is sized for all
// three: at 6rem the three ran 8px into the rule beside them. The two marks
// are an icon and a quiet word, so theirs are the narrowest that fit. Measured.
export const GRID =
  "px-space-md grid grid-cols-[1fr_4.5rem_2.25rem_2.25rem] items-center sm:grid-cols-[1fr_7rem_3rem_3rem]";

export const CELL = "flex justify-center";

// The two marks, and the rule that parts them from the switch. `self-stretch`
// so the rule runs each row's full height and the rows join into one line
// rather than a column of dashes.
export const MARK_CELL = "flex justify-center";

export const MARK_CELL_FIRST = `${MARK_CELL} border-border/60 items-center self-stretch border-l`;

// One card, so the screen reads as a single table rather than as five stacked
// ones, and a rule rather than a gap parts a section from the one above it.
export const CARD = "bg-card border-border/60 overflow-hidden rounded-xl border";

export const DIVIDE = "divide-border/60 divide-y";

export const SUMMARY =
  "focus-visible:ring-ring w-full rounded-md text-left focus-visible:ring-2 focus-visible:outline-none";

// An open section holds the band, so the rows under it read as belonging to it
// rather than as a list starting nowhere.
export const SECTION_ROW =
  "has-[button:hover]:bg-muted/40 has-[button:focus-visible]:bg-muted/40 has-[[aria-expanded=true]]:bg-muted/40 transition-colors";

export const SECTION_NAME = "gap-space-xs text-label-lg text-foreground flex min-h-11 items-center";

export const EVENT_ROW = "gap-space-xs py-space-xs flex min-w-0 items-center";

// Wraps rather than truncating, a setting nobody can read being worse than a
// row that grows, and `break-words` so one long word cannot push past the
// switch. The floor is what lets its (i) carry a bubble centred on itself.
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

// `leading-none` so the digits centre on the name beside them.
export const COUNT = "text-label-sm text-muted-foreground leading-none";

// The (i)'s own height whether the heading holds one or not, or two headings
// sit on different lines and their switches follow.
// Notify is the heading of the one column a reader can press, so it leads the
// band; the two marks beside it are a step down.
export const HEAD = "text-label-lg text-muted-foreground gap-space-xs flex min-h-6 items-center";

// The word and its tally are two sizes on one line, so they share a baseline
// rather than a box: centred, the digits sat below the word they count for.
export const HEAD_WORDS = "gap-space-xs flex items-baseline";

export const HEAD_CELL = "pt-space-xs flex justify-center";

// A heading that carries an (i) is positioned, so its bubble hangs from that
// column's own right edge: centred on a 40px circle it ran past the card, and
// hung from the whole band it sat 40px below the icon it belongs to. Measured.
export const HEAD_CELL_TIP = `${HEAD_CELL} relative`;

// A mark's own heading. It spans the whole band so the rule beside it runs
// from the card's top edge rather than stopping under the Notify row, and it
// sits at the band's foot at every width: on the rule the columns start from,
// which on a phone is also the tally's own line.
export const HEAD_CELL_MARK = "pb-space-xs row-span-2 flex items-end justify-center self-stretch";

export const HEAD_CELL_FIRST = `${HEAD_CELL_MARK} border-border/60 border-l`;

// `leading-none` so it shares the tally's own line box: without it the two sat
// 4px apart on a phone, where they are meant to read as one line.
export const MARK_WORD = "text-label-sm text-muted-foreground leading-none";

// The way out to where the channels themselves are set, under the card and
// above the save, which is where a reader looks once they have been down it.
export const ACCOUNT_LINE = "text-label-md text-muted-foreground text-center";

export const ACCOUNT_HREF =
  "text-foreground underline underline-offset-2 transition-colors hover:text-primary focus-visible:ring-ring focus-visible:rounded-sm focus-visible:ring-2 focus-visible:outline-none";

export const ACCOUNT_SETTINGS_PATH = "/app/settings/notifications";

export const SWITCH_CELL = "flex flex-col items-center";

const TALLY = "text-label-sm text-muted-foreground tabular-nums";

// Written once and placed twice: beside the heading where the column is wide
// enough, and under the switch on a phone where it is not.
export const TALLY_BESIDE = `${TALLY} hidden sm:inline`;

export const TALLY_UNDER = `${TALLY} pb-space-xs leading-none sm:hidden`;

// Where the save's own notice sits: the space the headings leave, rather than
// above the card, where it pushed every row down as it appeared.
// What the table lists, in the first column. It holds that column across both
// rows, which is also what makes the switch fall under the Notify heading: a
// spacer after it pushed the switch into a third row and grew the band.
export const CARD_TITLE =
  "text-label-lg text-foreground pr-space-sm row-span-2 flex min-w-0 items-center";

// A tick, a dot or a dash, which is what a column a reader cannot press is
// drawn as: three shapes rather than one in three strengths.
export const MARK = "text-muted-foreground size-4 shrink-0";

// lucide draws its half circle as two outlines, so the inner one is filled
// here: a half-filled disc is what says some and not all at 16px.
export const MARK_SOME = `${MARK} [&>path]:fill-current`;

// The save that shares the heading's row from `lg`. Not `SubmitButton`, which
// is a full-width pill and reads `useFormStatus`.
export const TOP_SAVE =
  "bg-primary text-primary-foreground hover:bg-primary-strong text-label-md px-space-md focus-visible:ring-ring ms-auto hidden min-h-11 shrink-0 items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 lg:flex";
