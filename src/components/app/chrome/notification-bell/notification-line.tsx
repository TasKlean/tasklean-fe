/**
 * The pieces of one notification's line, drawn. Our own wording reads as plain
 * text and a name the backend sent is set in bold, so what came from the data
 * is never mistaken for the copy around it.
 *
 * No pills and no links: the whole row is already one press, so a second
 * control inside the sentence would be a link nested in a link.
 */

import { Fragment } from "react";
import type { NotificationToken } from "@/lib/notifications/labels/labels.types";

type NotificationLineProps = {
  // In reading order, each piece already carrying the spacing around it.
  tokens: NotificationToken[];
};

const STRONG = "text-foreground font-semibold";

/** Renders a line as the pieces it was built from. */
export function NotificationLine({ tokens }: Readonly<NotificationLineProps>) {
  return (
    <>
      {tokens.map((token, index) =>
        token.emphasis ? (
          <strong key={index} className={STRONG}>
            {token.text}
          </strong>
        ) : (
          <Fragment key={index}>{token.text}</Fragment>
        ),
      )}
    </>
  );
}
