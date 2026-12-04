/**
 * Reporting what a Server Action answered, once per answer.
 *
 * An action's state outlives every render after it, so a component reading it
 * directly says the same thing again on the next keystroke anywhere near it,
 * and a view that has already been taken away says it on the way out. The ref
 * is what remembers which answer has been told.
 */

import { useEffect, useRef } from "react";

/**
 * Runs a report when an action answers, and not again until it answers afresh.
 *
 * @param state The action's current state.
 * @param initial What it started as, which is never reported.
 * @param report What to do with a new answer. Recreated per render by every
 * caller, which costs nothing: the guard is the identity of the state.
 */
export function useAnswerOnce<State>(
  state: State,
  initial: State,
  report: (answer: State) => void,
): void {
  const told = useRef<State>(initial);

  useEffect(() => {
    if (state === told.current) return;
    told.current = state;

    report(state);
  }, [state, report]);
}
