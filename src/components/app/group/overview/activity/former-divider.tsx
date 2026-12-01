/**
 * The heading over the rows a filter menu sorts last: the people who have left,
 * or the things the group has deleted. One divider labels the whole block
 * instead of a note on every row, and it is hidden from assistive tech, which
 * hears each row say it instead.
 */

type FormerDividerProps = {
  // What the block is, which differs per kind: a person left where a thing was
  // deleted.
  label: string;
};

const LINE = "bg-border/60 h-px flex-1";

/** Renders the hairline and the label that open the block. */
export function FormerDivider({ label }: Readonly<FormerDividerProps>) {
  return (
    <li aria-hidden className="gap-space-sm px-space-md my-space-xs flex items-center">
      <span className={LINE} />
      <span className="text-label-sm text-muted-foreground shrink-0">{label}</span>
      <span className={LINE} />
    </li>
  );
}
