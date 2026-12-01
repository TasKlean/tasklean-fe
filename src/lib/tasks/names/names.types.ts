/**
 * One task as a name list gives it. Hand-written from `docs/openapi.json`,
 * where nothing is marked `required`.
 */

// Deliberately not a `Task`: this endpoint answers names alone, so a reader
// cannot mistake it for a board row and go looking for an assignee on it.
export type TaskName = {
  uid?: string;
  name?: string;
  // False for a task the group has deleted, which this list reaches and the
  // board never does.
  isActive?: boolean;
};
