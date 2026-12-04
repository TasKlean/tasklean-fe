/**
 * What a row's menu offers before anything is asked: View, which every member
 * has, then Claim, Edit, Archive and Delete as the reader's rights allow.
 *
 * Its own file because the menu around it is about where the panel hangs and
 * which question is up, where this is about who may do what. The card's menu
 * has rows of its own: it carries no Edit, Edit being the press beside it.
 */

"use client";

import { Archive, Eye, HandHelping, Loader2, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import type { MenuPresses } from "@/components/app/group/board/menu-presses/menu-presses.types";
import type { TaskActions } from "@/components/app/group/board/task-menu/task-menu.types";

type MenuRowsProps = {
  actions: TaskActions;
  presses: MenuPresses;
  close: () => void;
};

const ITEM =
  "text-label-md gap-space-sm px-space-sm text-foreground hover:bg-muted flex min-h-11 w-full items-center rounded-lg text-left transition-colors";

const DANGER = "text-destructive hover:bg-destructive-subtle";

const ICON = "size-4 shrink-0";

/** Renders the rows this reader is allowed. */
export function MenuRows({ actions, presses, close }: Readonly<MenuRowsProps>) {
  const { viewHref, editHref, canEdit, canClaim, canArchive } = actions;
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
          <Link href={editHref} onClick={close} className={ITEM}>
            <Pencil className={ICON} aria-hidden />
            Edit
          </Link>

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
