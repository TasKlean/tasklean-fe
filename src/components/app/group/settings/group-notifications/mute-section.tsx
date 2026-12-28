/**
 * One band of the card: a switch standing for every event under it, and the
 * events themselves, indented, behind a disclosure. Collapsed they are hidden
 * rather than unmounted, so their boxes still submit: a form posts a field it
 * cannot see, and tidying the screen must not silence what it was keeping.
 */

"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import {
  CELL,
  COUNT,
  EVENTS,
  GRID,
  MARK_CELL,
  MARK_CELL_FIRST,
  OPEN_EDGE,
  SECTION_NAME,
  SECTION_ROW,
  SUMMARY,
} from "@/components/app/group/settings/group-notifications/group-notifications.styles";
import { MuteRow } from "@/components/app/group/settings/group-notifications/mute-row";
import { ResolvedMark } from "@/components/app/group/settings/group-notifications/resolved-mark";
import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import { entityName } from "@/lib/notifications/names/names";
import { nextParent, parentState } from "@/lib/notifications/settings/grid/grid";
import { isMuted, sectionState } from "@/lib/notifications/settings/mutes/mutes";
import {
  NOTIFICATION_CHANNELS,
  type EventSetting,
} from "@/lib/notifications/settings/settings.types";

type MuteSectionProps = {
  entity: string;
  rows: EventSetting[];
  muted: string[];
  disabled: boolean;
  onSetSection: (rows: EventSetting[], on: boolean) => void;
  onFlipEvent: (event: string, on: boolean) => void;
};

/** Renders one section, its own switch and the events it stands for. */
export function MuteSection({
  entity,
  rows,
  muted,
  disabled,
  onSetSection,
  onFlipEvent,
}: Readonly<MuteSectionProps>) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const section = entityName(entity);
  const state = sectionState(rows, muted);

  return (
    <div className={open ? OPEN_EDGE : ""}>
      <div className={`${GRID} ${SECTION_ROW}`}>
        {/* Only the name is the press, so the switch beside it is reachable:
            inside a <summary> it would toggle the section as well. */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen(!open)}
          className={SUMMARY}
        >
          <span className={SECTION_NAME}>
            <ChevronRight
              className={`text-muted-foreground size-4 transition-transform ${open ? "rotate-90" : ""}`}
              aria-hidden
            />
            {section}
            <span className={COUNT}>{rows.length}</span>
          </span>
        </button>

        <span className={CELL}>
          <NotificationSwitch
            label={`${section}, all ${rows.length}, notify me in this group`}
            on={state}
            disabled={disabled}
            onFlip={() => onSetSection(rows, nextParent(state))}
          />
        </span>

        {/* A section's own pair, over the events it stands for: a dot where
            they disagree, so a shut section still says what is getting out. */}
        {NOTIFICATION_CHANNELS.map((channel, index) => (
          <span key={channel} className={index === 0 ? MARK_CELL_FIRST : MARK_CELL}>
            <ResolvedMark channel={channel} state={parentState(rows, channel)} subject={section} />
          </span>
        ))}
      </div>

      <ul id={listId} hidden={!open} className={EVENTS}>
        {rows.map((row) => (
          <MuteRow
            key={row.event}
            row={row}
            on={!isMuted(muted, row.event)}
            disabled={disabled}
            onFlip={() => onFlipEvent(row.event, isMuted(muted, row.event))}
          />
        ))}
      </ul>
    </div>
  );
}
