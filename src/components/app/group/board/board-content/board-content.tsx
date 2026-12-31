/**
 * Everything a board draws, once its reads have landed. A component of its own
 * so the page can hand back the column and a standing-in board at once and let
 * this stream in behind a boundary, rather than holding the screen blank until
 * the last of seven reads answers.
 *
 * It holds the reads and the bar and the rows. Whichever panel the URL opened
 * is `BoardPanels`, which needs none of this and so is drawn without it.
 */

import { loadGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import {
  categoryChoices,
  loadBoard,
  openTaskFacts,
} from "@/app/(app)/app/groups/[uid]/page.helpers";
import { BoardBar } from "@/components/app/group/board/board-bar/board-bar";
import { BoardPanels } from "@/components/app/group/board/board-content/board-panels";
import { TaskList } from "@/components/app/group/board/task-list/task-list";
import { TaskPager } from "@/components/app/group/board/task-pager/task-pager";
import { LoadError } from "@/components/common/load-error";
import {
  boardHrefs,
  boardRequest,
  editTaskHref,
  narrowsBoard,
  openTaskHref,
  taskQuery,
} from "@/lib/tasks/filter/filter";
import type { TaskSearchParams } from "@/lib/tasks/filter/filter.types";
import type { BoardView } from "@/lib/tasks/view/view.types";

type BoardContentProps = {
  uid: string;
  // The URL's own parameters, read here rather than in the page: everything
  // they decide is drawn inside this boundary.
  asked: TaskSearchParams;
  view: BoardView;
  timeZone: string;
};

/** Renders the bar, the rows, the pager and whichever panel the URL opened. */
export async function BoardContent({ uid, asked, view, timeZone }: Readonly<BoardContentProps>) {
  // Started, not awaited: the reads below need nothing from it but the board's
  // own `who=me`, so awaiting here would queue all seven behind one call.
  const groupRead = loadGroup(uid);

  const query = taskQuery(asked);
  const path = `/app/groups/${uid}`;
  const request = boardRequest(asked);

  const { board, failure, members, categories, tags, open, history, round } = await loadBoard(
    uid,
    query,
    groupRead,
    request.openUid,
    request.round,
  );

  const { group } = await groupRead;

  // `ShellFailure` reports a group that would not load, in this screen's own
  // column, so there is nothing left for the board to say about one.
  if (!group) return null;

  const myMemberUid = group.myMemberUid ?? null;

  // Every group is backfilled, so no zone means a broken response rather than
  // a household nobody has set, and the reader's own is what the board had.
  const groupZone = group.timeZone ?? timeZone;

  // One instant for the whole board, so every row agrees about what "today"
  // means and the browser hydrates to what the server drew.
  const now = new Date();
  const items = board.items ?? [];
  const hrefs = boardHrefs(path, query, open?.uid);
  const facts = openTaskFacts(open, history, myMemberUid, group.myRole, now, timeZone);
  const labels = categoryChoices(categories);

  return (
    <>
      <BoardBar
        path={path}
        query={query}
        view={view}
        members={members}
        categories={labels}
        tags={tags}
        totalTasks={failure ? null : (board.totalTasks ?? null)}
      />

      {failure ? (
        <LoadError title="The board would not load" message={failure} />
      ) : (
        <>
          {/* A container, so the cards count their columns off the width the
              board has rather than the window's. */}
          <div className="gap-space-md @container flex flex-col">
            <TaskList
              tasks={items}
              categories={categories}
              view={view}
              narrowed={narrowsBoard(query)}
              path={path}
              hrefFor={(taskUid) => openTaskHref(path, query, taskUid)}
              editHrefFor={(taskUid) => editTaskHref(path, query, taskUid)}
              groupUid={uid}
              myMemberUid={myMemberUid}
              myRole={group.myRole}
              now={now}
              timeZone={timeZone}
              groupZone={groupZone}
            />

            <TaskPager
              path={path}
              query={query}
              totalPages={board.totalPages ?? 1}
              totalTasks={board.totalTasks ?? 0}
            />
          </div>

          <BoardPanels
            groupUid={uid}
            open={open}
            round={round}
            history={history}
            categories={categories}
            labels={labels}
            tags={tags}
            members={members}
            facts={facts}
            myMemberUid={myMemberUid}
            myRole={group.myRole}
            request={request}
            hrefs={hrefs}
            path={path}
            query={query}
            now={now}
            timeZone={timeZone}
            groupZone={groupZone}
          />
        </>
      )}
    </>
  );
}
