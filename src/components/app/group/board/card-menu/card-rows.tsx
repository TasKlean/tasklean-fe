/**
 * What a card's menu offers before anything is asked: View, then Claim,
 * Archive and Delete as the reader's rights allow.
 *
 * No Edit, which is the half of the control beside the dots rather than a row
 * in here. The row menu's own rows are a component of their own for the same
 * reason the panels are drawn twice: the two will go on differing.
 */

"use client";

import { Archive, Eye, HandHelping, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import type { CardRowsProps } from "@/components/app/group/board/card-menu/card-menu.types";

const ITEM =
  "text-label-md gap-space-sm px-space-sm text-foreground hover:bg-muted flex min-h-11 w-full items-center rounded-lg text-left transition-colors";

const DANGER = "text-destructive hover:bg-destructive-subtle";

const ICON = "size-4 shrink-0";

/** Renders the rows this reader is allowed. */
export function CardRows({
  viewHref,
  canEdit,
  canClaim,
  canArchive,
  presses,
  close,
}: Readonly<CardRowsProps>) {
  const { busy, ask, claim } = presses;

  return (
    <>
      <Link href={viewHref} onClick={close} className={ITEM}>
        <Eye className={ICON} aria-hidden />
        View
      </Link>

      {canClaim ? (
        <button type="button" onClick={claim} disabled={busy} className={ITEM}>
          {busy ? (
            <Loader2 className={`${ICON} motion-safe:animate-spin`} aria-hidden />
          ) : (
            <HandHelping className={ICON} aria-hidden />
          )}
          Claim
        </button>
      ) : null}

      {canEdit ? (
        <>
          {canArchive ? (
            <button type="button" onClick={() => ask("archive")} className={ITEM}>
              <Archive className={ICON} aria-hidden />
              Archive
            </button>
          ) : null}

          <button type="button" onClick={() => ask("delete")} className={`${ITEM} ${DANGER}`}>
            <Trash2 className={ICON} aria-hidden />
            Delete
          </button>
        </>
      ) : null}
    </>
  );
}
