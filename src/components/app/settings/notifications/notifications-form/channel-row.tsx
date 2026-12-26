/**
 * The top of the card: the two column headings with the tally of what each
 * switch is over, then the switch itself.
 *
 * One grid of two rows, with the notice spanning both: as a row of its own it
 * was taller than the switch beside it, so the whole band grew by its height
 * the moment a switch moved, which is the shifting it was put here to stop.
 */

"use client";

import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import { PUSH_NOTE } from "@/components/app/settings/notifications/notifications-form/notifications-form.labels";
import { CHANNEL_WORDS } from "@/lib/notifications/names/names";
import {
  GRID,
  HEAD,
  HEAD_CELL,
  STATUS,
  SWITCH_CELL,
  TALLY_BESIDE,
  TALLY_UNDER,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.styles";
import { FormNotice } from "@/components/common/form-notice";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { countOn, nextParent, parentState } from "@/lib/notifications/settings/grid/grid";
import {
  NOTIFICATION_CHANNELS,
  type EventSetting,
  type NotificationChannel,
} from "@/lib/notifications/settings/settings.types";

type ChannelRowProps = {
  draft: EventSetting[];
  // What the save is up to, drawn in the space beside the switches rather than
  // above the card, where it moved every row down as it appeared. Still a
  // `FormNotice`, so it is toned and announced like every other answer.
  status: { words: string; tone: "info" | "success" } | null;
  disabled: boolean;
  onSetChannel: (channel: NotificationChannel, on: boolean) => void;
};

/**
 * Reads a column's tally out.
 *
 * @returns How many of the rows on screen that channel is on for, over how
 * many there are.
 */
function tallyOf(draft: EventSetting[], channel: NotificationChannel): string {
  return `${countOn(draft, channel)}/${draft.length}`;
}

/** Renders the headings, the tallies and the switch that sets a column. */
export function ChannelRow({ draft, status, disabled, onSetChannel }: Readonly<ChannelRowProps>) {
  return (
    <div className={GRID}>
      <span className={STATUS}>
        {status ? <FormNotice tone={status.tone}>{status.words}</FormNotice> : null}
      </span>

      {NOTIFICATION_CHANNELS.map((channel) => (
        <span key={channel} className={HEAD_CELL}>
          <span className={HEAD}>
            {CHANNEL_WORDS[channel]}

            <span className={TALLY_BESIDE} aria-hidden>
              {tallyOf(draft, channel)}
            </span>

            {channel === "push" ? (
              <InfoTip label="Push notifications" text={PUSH_NOTE} place="under" />
            ) : null}
          </span>
        </span>
      ))}

      {NOTIFICATION_CHANNELS.map((channel) => {
        const state = parentState(draft, channel);

        return (
          <span key={channel} className={SWITCH_CELL}>
            <NotificationSwitch
              label={`Every notification, ${CHANNEL_WORDS[channel].toLowerCase()}`}
              on={state}
              disabled={disabled}
              onFlip={() => onSetChannel(channel, nextParent(state))}
            />

            <span className={TALLY_UNDER} aria-hidden>
              {tallyOf(draft, channel)}
            </span>
          </span>
        );
      })}
    </div>
  );
}
