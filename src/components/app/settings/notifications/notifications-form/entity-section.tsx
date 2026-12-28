/**
 * One band of the card: a switch per column standing for every event under it,
 * and the events themselves, indented, behind a disclosure. Collapsed they are
 * hidden rather than unmounted, so their boxes still submit: a form posts a
 * field it cannot see, and tidying the screen must not clear it.
 */

"use client";

import { useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import { EventRow } from "@/components/app/settings/notifications/notifications-form/event-row";
import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import { CHANNEL_WORDS } from "@/lib/notifications/names/names";
import {
  CELL,
  COUNT,
  EVENTS,
  GRID,
  OPEN_EDGE,
  SECTION_NAME,
  SECTION_ROW,
  SUMMARY,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.styles";
import { entityName } from "@/lib/notifications/names/names";
import { nextParent, parentState } from "@/lib/notifications/settings/grid/grid";
import {
  NOTIFICATION_CHANNELS,
  type EventSetting,
  type NotificationChannel,
} from "@/lib/notifications/settings/settings.types";

type EntitySectionProps = {
  entity: string;
  rows: EventSetting[];
  disabled: boolean;
  onSetSection: (channel: NotificationChannel, on: boolean) => void;
  onFlipEvent: (event: string, channel: NotificationChannel) => void;
};

/** Renders one section, its two switches and the events they stand for. */
export function EntitySection({
  entity,
  rows,
  disabled,
  onSetSection,
  onFlipEvent,
}: Readonly<EntitySectionProps>) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const section = entityName(entity);

  return (
    <div className={open ? OPEN_EDGE : ""}>
      <div className={`${GRID} ${SECTION_ROW}`}>
        {/* Only the name is the press, so the switches beside it are reachable:
            inside a <summary> they would toggle the section as well. */}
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

        {NOTIFICATION_CHANNELS.map((channel) => {
          const state = parentState(rows, channel);

          return (
            <span key={channel} className={CELL}>
              <NotificationSwitch
                label={`${section}, all ${rows.length}, ${CHANNEL_WORDS[channel].toLowerCase()}`}
                on={state}
                disabled={disabled}
                onFlip={() => onSetSection(channel, nextParent(state))}
              />
            </span>
          );
        })}
      </div>

      <ul id={listId} hidden={!open} className={EVENTS}>
        {rows.map((row) => (
          <EventRow
            key={row.event}
            row={row}
            disabled={disabled}
            onFlip={(channel) => onFlipEvent(row.event, channel)}
          />
        ))}
      </ul>
    </div>
  );
}
