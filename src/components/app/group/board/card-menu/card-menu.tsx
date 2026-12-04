/**
 * The menu a card's three dots open: View, Claim, Archive and Delete, Edit
 * being a press of its own in the control beside it. It owns its disclosure,
 * a card having no long press to share one with, which is what `RowPress`
 * holds it for on a row. Deliberately not the row's menu wearing another look: the two are
 * drawn in different places and will drift, and the lane board to come will
 * open this one.
 *
 * The panel hangs under the press, and above it where the screen has no room
 * below, which is measured as it opens.
 */

"use client";

import { MoreVertical } from "lucide-react";
import { useEffect, useState } from "react";
import { CARD_ACTION, CARD_FILL } from "@/components/app/group/board/board.styles";
import type { CardMenuProps } from "@/components/app/group/board/card-menu/card-menu.types";
import { CardRows } from "@/components/app/group/board/card-menu/card-rows";
import { useMenuPresses } from "@/components/app/group/board/menu-presses/menu-presses";
import { MenuQuestion } from "@/components/app/group/board/menu-question/menu-question";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";

const PANEL =
  "bg-card border-border/60 shadow-level-3 p-space-xs gap-space-xs absolute right-0 z-30 flex w-max min-w-44 max-w-[calc(100vw-2rem)] flex-col rounded-xl border";

const HANGS = { down: "top-full mt-1", up: "bottom-full mb-1" };

// What the panel wants under it before it hangs downwards: its own rows at
// their most, the band the phone's bar reserves and a margin.
const ROOM = 280;

// The rows wear their own paint, in `card-rows`. This is the one row the menu
// itself draws: the way out of a question.
const KEEP =
  "text-label-md gap-space-sm px-space-sm text-foreground hover:bg-muted flex min-h-11 w-full items-center rounded-lg text-left transition-colors";

const ICON = "size-4 shrink-0";

/** Renders the card's own menu press, and the questions it turns into. */
export function CardMenu({
  groupUid,
  taskUid,
  name,
  viewHref,
  canEdit,
  canClaim,
  canArchive,
}: Readonly<CardMenuProps>) {
  const { open, toggle, close, root, trigger } = useDisclosure();
  const presses = useMenuPresses(groupUid, taskUid, close);
  const { asking, busy, error } = presses;
  const [up, setUp] = useState(false);

  useEffect(() => {
    if (!open) return;

    const box = root.current?.getBoundingClientRect();
    if (box) setUp(window.innerHeight - box.bottom < ROOM);
  }, [open, root]);

  return (
    // Raised while the panel is open: the next card's own menu sits at the
    // same level and later in the document, so at `z-10` it painted over the
    // one hanging below this card.
    <div ref={root} className={`relative ${open ? "z-30" : "z-10"}`}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={`More for ${name}`}
        onClick={toggle}
        className={`${CARD_ACTION} ${open ? CARD_FILL.on : CARD_FILL.off}`}
      >
        <MoreVertical className={ICON} aria-hidden />
      </button>

      {open ? (
        <div className={`${PANEL} ${up ? HANGS.up : HANGS.down}`}>
          {asking ? (
            <>
              <MenuQuestion asking={asking} busy={busy} onConfirm={presses.confirm} />

              <button type="button" onClick={presses.cancel} disabled={busy} className={KEEP}>
                Keep it
              </button>
            </>
          ) : (
            <CardRows
              viewHref={viewHref}
              canEdit={canEdit}
              canClaim={canClaim}
              canArchive={canArchive}
              presses={presses}
              close={close}
            />
          )}

          {error ? (
            <p role="alert" className="text-label-sm text-destructive px-space-sm pb-1">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
