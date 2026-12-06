/**
 * A group's navigation: the rail's body at `lg`, and below that the strip that
 * scrolls above the section. The band a phone keeps in its bottom bar is
 * rendered here too and hidden, so the rail stays one list in one place.
 *
 * A client component only because marking the open section needs the path.
 */

"use client";

import { usePathname } from "next/navigation";
import { NavEntry } from "@/components/app/group/shell/group-nav/nav-entry";
import { navSections } from "@/components/app/group/shell/group-nav/nav-sections";

// Everything the two rail states agree on, which is the strip's own shape:
// there is no collapsing below `lg`, so both states speak at `lg` alone.
const ITEM =
  "text-label-lg gap-space-sm px-space-md flex min-h-11 shrink-0 items-center rounded-xl whitespace-nowrap transition-colors";

// Open, an entry takes the rail's width.
const WIDE = "lg:w-full";

// Collapsed, it is the icon in a circle: 44px square, centred in the 48px the
// rail leaves inside its padding. Every property the two states disagree about
// is stated here rather than overridden, since `lg:w-full` beside a width of
// its own resolves in the stylesheet and the class list has no say. At the
// rail's full width the same fill came out 48 by 44, which reads as an oval.
const NARROW = "lg:mx-auto lg:size-11 lg:justify-center lg:rounded-full lg:px-0";

const BAND = "gap-space-xs shrink-0 items-center lg:flex-col lg:items-stretch";

// The way out of an area is divided off from the area's own sections: a rule
// under it in the rail, and on the strip a line down its right, where the entry
// is the arrow alone and a label would cost the sections their room.
const BACK =
  "pr-space-xs mr-space-xs border-border/60 border-r lg:pr-0 lg:mr-0 lg:border-r-0 lg:border-b lg:pb-space-xs lg:mb-space-xs";

type GroupNavProps = {
  uid: string;
  collapsed: boolean;
  // Decides whether a group's own settings appear in the contextual band: the
  // gate is UX, and every action behind those screens is checked again.
  admin: boolean;
};

/**
 * Picks how the way-out entry's label hides, which is everywhere but an open
 * rail: the strip has no room for it and a collapsed rail has none either.
 */
function backLabel(collapsed: boolean): string {
  return collapsed ? "hidden" : "hidden lg:inline";
}

/** Renders a group's sections, marking the open one. */
export function GroupNav({ uid, collapsed, admin }: Readonly<GroupNavProps>) {
  const pathname = usePathname();
  const away = collapsed ? "lg:hidden" : "";
  const shape = `${ITEM} ${collapsed ? NARROW : WIDE}`;

  return (
    <nav
      aria-label="Group sections"
      className="gap-space-md flex overflow-x-auto pb-1 lg:flex-1 lg:flex-col lg:justify-between lg:overflow-x-visible lg:pb-0"
    >
      {navSections(uid, pathname, admin).map((section) => (
        <div
          key={section.label}
          // A phone carries this band in its bottom bar instead, so the rail's
          // copy waits until there is a rail to put it in.
          className={`${BAND} ${section.phone === "menu" ? "hidden lg:flex" : "flex"}`}
        >
          <h2
            id={`group-section-${section.label}`}
            className={`text-label-sm text-muted-foreground px-space-md hidden uppercase ${collapsed ? "" : "lg:block"}`}
          >
            {section.label}
          </h2>

          <ul
            aria-labelledby={`group-section-${section.label}`}
            className="gap-space-xs flex lg:w-full lg:flex-col"
          >
            {section.items.map((item) => (
              <li key={item.label} className={item.back ? BACK : ""}>
                <NavEntry
                  item={item}
                  open={pathname === item.href}
                  shape={shape}
                  // The arrow says it on its own below `lg`, and the entry's
                  // own `aria-label` is what names it either way.
                  away={item.back ? backLabel(collapsed) : away}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
