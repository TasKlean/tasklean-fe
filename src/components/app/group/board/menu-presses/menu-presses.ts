/**
 * What both task menus do once something in them is pressed: the question
 * that is up, the two presses behind it and the claim beside them.
 *
 * A hook rather than a component, because each menu keeps its own panel and
 * its own rows: a row's carries Edit where a card's has it as a press of its
 * own. Only the behaviour is shared, which was written out twice and stayed
 * identical by hand.
 */

import { useState } from "react";
import {
  archiveTaskAction,
  claimTaskAction,
  deleteTaskAction,
} from "@/app/(app)/app/groups/[uid]/actions/actions";
import type {
  MenuPresses,
  MenuQuestionKind,
} from "@/components/app/group/board/menu-presses/menu-presses.types";

/**
 * Runs a task menu's presses and the state they report through.
 *
 * @param close What a claim calls on its way out: the task stays where it is,
 * so there is nothing to redraw and the menu simply shuts.
 * @returns The question that is up, the in-flight flag, the refusal, and the
 * four presses a menu draws.
 */
export function useMenuPresses(groupUid: string, taskUid: string, close: () => void): MenuPresses {
  const [asking, setAsking] = useState<MenuQuestionKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Carries out whichever question is up, or reports why it did not. */
  async function answer(): Promise<void> {
    if (!asking) return;

    setBusy(true);
    const refusal =
      asking === "delete"
        ? await deleteTaskAction(groupUid, taskUid)
        : await archiveTaskAction(groupUid, taskUid);

    // Nothing to navigate to on a success: the action revalidates the board,
    // so the row or card this menu hangs off goes away with it.
    if (!refusal.error) return;

    setBusy(false);
    setAsking(null);
    setError(refusal.error);
  }

  /** Takes the task, or reports why somebody else has it. */
  async function take(): Promise<void> {
    setBusy(true);
    const refusal = await claimTaskAction(groupUid, taskUid);
    setBusy(false);

    if (refusal.error) setError(refusal.error);
    else close();
  }

  return {
    asking,
    busy,
    error,
    ask: setAsking,
    cancel: () => setAsking(null),
    confirm: () => void answer(),
    claim: () => void take(),
  };
}
