/**
 * The top of the card: what the table is, the two column headings with the
 * tally of what each switch is over, then the switch itself.
 *
 * One grid of two rows, with the title spanning both, so the words name the
 * column the switches line up under rather than floating over the card.
 */

"use client";

import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import {
  PUSH_NOTE,
  SCREEN_NOTE,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.labels";
import { CHANNEL_WORDS, EVENTS_TITLE } from "@/lib/notifications/names/names";
import {
  CARD_TITLE,
  GRID,
  HEAD,
  HEAD_CELL,
  SWITCH_CELL,
  TALLY_BESIDE,
  TALLY_UNDER,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.styles";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { countOn, nextParent, parentState } from "@/lib/notifications/settings/grid/grid";
import {
  NOTIFICATION_CHANNELS,
  type EventSetting,
  type NotificationChannel,
} from "@/lib/notifications/settings/settings.types";

type ChannelRowProps = {
  draft: EventSetting[];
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
export function ChannelRow({ draft, disabled, onSetChannel }: Readonly<ChannelRowProps>) {
  // `relative` is load-bearing: the title's bubble hangs from this row, and
  // with nothing positioned above it it resolves against the page instead and
  // lands off the top of it, which reads as an empty bubble.
  return (
    <div className={`${GRID} relative`}>
      <span className={CARD_TITLE}>
        {EVENTS_TITLE}

        <InfoTip label={EVENTS_TITLE} text={SCREEN_NOTE} place="right" />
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
