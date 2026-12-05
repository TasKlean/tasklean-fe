/**
 * The rail's place while the group is still being read. It holds the rail's own
 * frame, its opened width and the shape it takes at each size, so the section
 * beside it is laid out once rather than moving when the group's name lands.
 */

import { RAIL, RAIL_TOP, RAIL_WIDTH } from "@/components/app/group/shell/shell.styles";

const BLOCK = "bg-muted rounded-xl motion-safe:animate-pulse";

// Four is what the shortest nav holds, so the rail never grows when the real
// sections arrive: an admin is offered more, and a member exactly these.
const ENTRIES = [
  { id: "board", width: "w-24" },
  { id: "overview", width: "w-28" },
  { id: "stats", width: "w-20" },
  { id: "labels", width: "w-24" },
];

/** Renders a standing-in rail at the size the real one will take. */
export function RailSkeleton() {
  return (
    <div className={`${RAIL} ${RAIL_TOP.tasks} ${RAIL_WIDTH}`}>
      {/* The card is a page's whole header on a phone and one item in the rail
          at `lg`, where its picture is 8px smaller. */}
      <div className={`${BLOCK} h-24 w-full lg:h-22`} />

      {/* A strip on a phone and a column at `lg`, as `GroupNav` itself is.
          Clipped rather than scrollable: a placeholder has nothing to scroll to,
          and four pills run past a 360px screen. */}
      <div className="gap-space-md lg:gap-space-xs flex overflow-hidden lg:flex-col lg:overflow-visible">
        {ENTRIES.map((entry) => (
          <div key={entry.id} className={`${BLOCK} ${entry.width} h-11 shrink-0 lg:w-full`} />
        ))}
      </div>
    </div>
  );
}
