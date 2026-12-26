/** One event, indented under its section, with a switch per column. */

"use client";

import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import { CHANNEL_WORDS } from "@/lib/notifications/names/names";
import {
  CELL,
  EVENT_NAME,
  EVENT_ROW,
  GRID,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.styles";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { entityName, eventName, eventNote } from "@/lib/notifications/names/names";
import {
  NOTIFICATION_CHANNELS,
  type EventSetting,
  type NotificationChannel,
} from "@/lib/notifications/settings/settings.types";

type EventRowProps = {
  row: EventSetting;
  disabled: boolean;
  onFlip: (channel: NotificationChannel) => void;
};

/** Renders one event's two switches, each posting the event as its value. */
export function EventRow({ row, disabled, onFlip }: Readonly<EventRowProps>) {
  const name = eventName(row.event);
  // The section is in the name because the columns are paint, and because two
  // sections can hold a row called the same thing.
  const section = entityName(row.entity);
  const note = eventNote(row.event);

  return (
    <li className={GRID}>
      <span className={EVENT_ROW}>
        <span className={EVENT_NAME}>{name}</span>
        {note ? <InfoTip label={`${section}: ${name}`} text={note} place="over" /> : null}
      </span>

      {NOTIFICATION_CHANNELS.map((channel) => (
        <span key={channel} className={CELL}>
          <NotificationSwitch
            label={`${section}: ${name}, ${CHANNEL_WORDS[channel].toLowerCase()}`}
            on={row[channel]}
            size="md"
            name={channel}
            value={row.event}
            disabled={disabled}
            onFlip={() => onFlip(channel)}
          />
        </span>
      ))}
    </li>
  );
}
