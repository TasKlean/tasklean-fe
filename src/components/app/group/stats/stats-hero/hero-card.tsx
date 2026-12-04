/**
 * One of the three cards the window reads off: a label, a mark in the corner,
 * whatever the card is about, and a footer under a rule.
 *
 * The filled variant is the podium's, and every tone it swaps is written whole
 * rather than layered over the quiet one, two utilities for one property having
 * no way to settle it in a class list.
 */

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  CARD,
  CARD_FILLED,
  CARD_LABEL,
  CARD_LABEL_ON,
  FOOTER,
  FOOTER_ON,
  TILE,
} from "@/components/app/group/stats/stats.styles";

type HeroCardProps = {
  label: string;
  Icon: LucideIcon;
  // The mark's own tint, written whole by the caller.
  tile: string;
  filled?: boolean;
  // Takes the width of two while the grid has two columns, for a card whose
  // own content is three things side by side.
  wide?: boolean;
  footer?: ReactNode;
  children: ReactNode;
};

/** Renders the card around whatever figure it is carrying. */
export function HeroCard({
  label,
  Icon,
  tile,
  filled = false,
  wide = false,
  footer,
  children,
}: Readonly<HeroCardProps>) {
  const span = wide ? "sm:col-span-2 xl:col-span-1" : "";

  return (
    <section
      className={`${filled ? CARD_FILLED : CARD} ${span} p-space-lg flex flex-col justify-between`}
    >
      <div className="min-w-0">
        <div className="gap-space-sm mb-space-md flex items-start justify-between">
          <h3 className={filled ? CARD_LABEL_ON : CARD_LABEL}>{label}</h3>

          <span className={`${TILE} ${tile}`}>
            <Icon className="size-5" aria-hidden />
          </span>
        </div>

        {children}
      </div>

      {footer ? <div className={filled ? FOOTER_ON : FOOTER}>{footer}</div> : null}
    </section>
  );
}
