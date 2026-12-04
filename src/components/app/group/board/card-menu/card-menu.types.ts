/**
 * What a card's menu and its rows are told. Its own file now that the rows are
 * their own component: importing the type from the menu would make a cycle.
 */

import type { MenuPresses } from "@/components/app/group/board/menu-presses/menu-presses.types";

export type CardMenuProps = {
  groupUid: string;
  taskUid: string;
  // The task's own name, which is what the press is announced as: a grid of
  // identical "More" buttons names nothing a reader could choose between.
  name: string;
  viewHref: string;
  // False where the task is not the reader's to change, leaving the menu with
  // View alone. UX only: the delete behind it handles its own 403.
  canEdit: boolean;
  // True where nobody holds the task and a round is open: taking one is every
  // member's, where editing it is the author's and an admin's.
  canClaim: boolean;
  // False where the task is archived already, or is not the reader's.
  canArchive: boolean;
};

export type CardRowsProps = {
  viewHref: string;
  canEdit: boolean;
  canClaim: boolean;
  canArchive: boolean;
  presses: MenuPresses;
  close: () => void;
};
