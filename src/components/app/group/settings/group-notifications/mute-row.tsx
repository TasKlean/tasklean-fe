/** One event, indented under its section: what reaches the reader, and the switch that silences it. */

"use client";

import {
  CELL,
  EVENT_NAME,
  EVENT_ROW,
  GRID,
  MARK_CELL,
  MARK_CELL_FIRST,
} from "@/components/app/group/settings/group-notifications/group-notifications.styles";
import { ResolvedMark } from "@/components/app/group/settings/group-notifications/resolved-mark";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import { entityName, eventName, eventNote } from "@/lib/notifications/names/names";
import {
  NOTIFICATION_CHANNELS,
  type EventSetting,
} from "@/lib/notifications/settings/settings.types";

type MuteRowProps = {
  row: EventSetting;
  on: boolean;
  disabled: boolean;
  onFlip: () => void;
};

/** Renders one event's switch, and the pair it resolves to in a column or under the name. */
export function MuteRow({ row, on, disabled, onFlip }: Readonly<MuteRowProps>) {
  const name = eventName(row.event);
  // The section is in the name because the columns are paint, and because two
  // sections can hold a row called the same thing.
  const section = entityName(row.entity);
  const note = eventNote(row.event);
  const subject = `${section}: ${name}`;

  return (
    <li className={GRID}>
      <span className={EVENT_ROW}>
        <span className={EVENT_NAME}>{name}</span>
        {note ? <InfoTip label={subject} text={note} place="over" /> : null}
      </span>

      <span className={CELL}>
        <NotificationSwitch
          label={`${subject}, notify me in this group`}
          on={on}
          size="md"
          name="notify"
          value={row.event}
          disabled={disabled}
          onFlip={onFlip}
        />
      </span>

      {NOTIFICATION_CHANNELS.map((channel, index) => (
        <span key={channel} className={index === 0 ? MARK_CELL_FIRST : MARK_CELL}>
          <ResolvedMark channel={channel} state={row[channel]} subject={subject} />
        </span>
      ))}
    </li>
  );
}
