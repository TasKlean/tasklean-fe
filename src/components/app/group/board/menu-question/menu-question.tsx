/**
 * The question a task menu turns into, in the panel's own body: the sentence
 * and the pill that carries it out. The way back out is a row of the menu's
 * own, so it is drawn beside this rather than inside it.
 *
 * One component for both menus and both questions, so the words and the
 * escalation cannot drift: a delete is filled red and final, an archive
 * neutral, the task and its rounds staying and only its place on the board
 * being lost.
 */

"use client";

import { Archive, Loader2, Trash2, type LucideIcon } from "lucide-react";
import type { MenuQuestionKind } from "@/components/app/group/board/menu-presses/menu-presses.types";

type MenuQuestionProps = {
  asking: MenuQuestionKind;
  busy: boolean;
  onConfirm: () => void;
};

type Question = {
  question: string;
  press: string;
  Mark: LucideIcon;
  tone: string;
};

const SENTENCE = "text-label-sm text-muted-foreground px-space-sm pt-1";

const PILL =
  "focus-visible:ring-ring text-label-md gap-space-xs px-space-sm flex min-h-11 w-full items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-70 focus-visible:ring-2 focus-visible:outline-none";

const ICON = "size-4 shrink-0";

const QUESTIONS: Record<MenuQuestionKind, Question> = {
  delete: {
    question: "Delete this task? Nothing brings it back.",
    press: "Delete for good",
    Mark: Trash2,
    tone: "bg-destructive text-destructive-foreground",
  },
  archive: {
    question: "Archive this task? It leaves the board for good.",
    press: "Archive it",
    Mark: Archive,
    tone: "bg-secondary text-secondary-foreground",
  },
};

/** Renders the question that is up and the press that carries it out. */
export function MenuQuestion({ asking, busy, onConfirm }: Readonly<MenuQuestionProps>) {
  const { question, press, Mark, tone } = QUESTIONS[asking];

  return (
    <>
      <p className={SENTENCE}>{question}</p>

      <button type="button" onClick={onConfirm} disabled={busy} className={`${PILL} ${tone}`}>
        {busy ? (
          <Loader2 className={`${ICON} motion-safe:animate-spin`} aria-hidden />
        ) : (
          <Mark className={ICON} aria-hidden />
        )}
        {press}
      </button>
    </>
  );
}
