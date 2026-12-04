/**
 * What a task menu's presses report. Its own file because the hook declares
 * more than one type, and both menus import the pair.
 */

export type MenuQuestionKind = "archive" | "delete";

export type MenuPresses = {
  // Which question is up, rather than whether one is: both ask in the panel's
  // own body, so only one may hold it.
  asking: MenuQuestionKind | null;
  // Shared by all three presses, so a second one cannot be started while the
  // first is in flight.
  busy: boolean;
  error: string | null;
  ask: (kind: MenuQuestionKind) => void;
  cancel: () => void;
  // Carries out the question that is up, which is why no press has to say
  // which one it is a second time.
  confirm: () => void;
  claim: () => void;
};
