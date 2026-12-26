/**
 * The fill one row in the bell wears, which is what says whether it has been
 * read. Picked here rather than composed in the class list, because a hover has
 * to deepen that tint rather than replace it: two utilities for one background
 * would resolve in the stylesheet and the class attribute would have no say.
 */

/**
 * Picks the fill, and the hover that deepens it.
 *
 * @param unread Whether the row has still to be read, which is the whole of
 * what this says: a read row is flat.
 * @param pressable Whether the row has somewhere to send the reader, since a
 * row that is not a link must not answer to a pointer.
 */
export function rowFill(unread: boolean, pressable: boolean): string {
  if (unread) return pressable ? "bg-primary/10 hover:bg-primary/15" : "bg-primary/10";

  return pressable ? "hover:bg-muted/60" : "";
}
