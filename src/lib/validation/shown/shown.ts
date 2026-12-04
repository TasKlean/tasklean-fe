/**
 * Which complaint a field shows: the client's while it is visible, and the
 * backend's until the field is edited.
 *
 * Written once because the order is what makes it work. Read as
 * `visible ? live : refused` it swallows every refusal of a well-formed value,
 * `submitted` being true from the press onwards.
 */

/**
 * Picks the line a field shows under it.
 *
 * @param visible Whether the client's own complaint is due yet: after a submit,
 * or once a touched field has something in it.
 * @param live What the schema says about what is typed now.
 * @param refused What the backend said, already cleared where the field has
 * been edited since.
 */
export function shownError(
  visible: boolean,
  live: string | undefined,
  refused: string | undefined,
): string | undefined {
  return (visible ? live : undefined) ?? refused;
}
