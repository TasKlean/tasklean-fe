/**
 * The stretch of the day nothing is emailed or pushed, as its own card above
 * the table: it is a rule over every row in there rather than another row of
 * it, and the two share one save.
 *
 * The backend stores both ends or neither, so the switch is what posts that:
 * off sends two empty fields, and the PUT clears what it is not sent.
 */

"use client";

import {
  QUIET_CARD,
  QUIET_TIMES,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.styles";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import { TimeSelect } from "@/components/common/time-select/time-select";
import { QUIET_HOURS } from "@/components/app/settings/notifications/notifications-form/notifications-form.labels";
import type { QuietHours } from "@/lib/notifications/settings/settings.types";

type QuietHoursCardProps = {
  hours: QuietHours;
  disabled: boolean;
  onChange: (hours: QuietHours) => void;
};

/** Renders the quiet hours, with their two ends behind one switch. */
export function QuietHoursCard({ hours, disabled, onChange }: Readonly<QuietHoursCardProps>) {
  const on = hours.start !== null && hours.end !== null;

  return (
    <div className={QUIET_CARD}>
      {/* `relative` is load-bearing: see the channel row. */}
      <div className="gap-space-sm relative flex items-center justify-between">
        <span className="gap-space-xs text-label-lg text-foreground flex min-w-0 items-center">
          {QUIET_HOURS.heading}

          <InfoTip label={QUIET_HOURS.heading} text={QUIET_HOURS.about} place="right" />
        </span>

        <NotificationSwitch
          label={QUIET_HOURS.heading}
          on={on}
          disabled={disabled}
          onFlip={() => onChange(on ? { start: null, end: null } : { ...QUIET_HOURS.suggested })}
        />
      </div>

      {on ? (
        <div className={QUIET_TIMES}>
          <div className="gap-space-xs flex min-w-0 flex-1 flex-col">
            <label htmlFor="quiet-from" className="text-label-md text-foreground">
              {QUIET_HOURS.from}
            </label>

            <TimeSelect
              id="quiet-from"
              name="quietHoursStart"
              label={QUIET_HOURS.from}
              value={hours.start ?? ""}
              onChange={(start) => onChange({ ...hours, start })}
            />
          </div>

          <div className="gap-space-xs flex min-w-0 flex-1 flex-col">
            <label htmlFor="quiet-to" className="text-label-md text-foreground">
              {QUIET_HOURS.to}
            </label>

            <TimeSelect
              id="quiet-to"
              name="quietHoursEnd"
              label={QUIET_HOURS.to}
              value={hours.end ?? ""}
              onChange={(end) => onChange({ ...hours, end })}
            />
          </div>
        </div>
      ) : (
        <>
          <input type="hidden" name="quietHoursStart" value="" />
          <input type="hidden" name="quietHoursEnd" value="" />
        </>
      )}
    </div>
  );
}
