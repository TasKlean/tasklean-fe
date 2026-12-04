/** How one entry in a group's nav reads, which is its only branching. */

/**
 * Picks how an entry reads.
 *
 * @param open Whether this is the section on screen, which outranks its tone.
 */
export function itemTone(open: boolean, destructive: boolean): string {
  if (open) return "bg-muted text-foreground";
  if (destructive) return "text-destructive-subtle-foreground hover:bg-destructive-subtle";

  return "text-muted-foreground hover:bg-muted hover:text-foreground";
}
