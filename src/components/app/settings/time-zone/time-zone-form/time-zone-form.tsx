/**
 * The clock this account's notifications are read on, and the one the app draws
 * its own dates in.
 *
 * The device's own zone is read through `useSyncExternalStore` rather than in an
 * effect: the server cannot know it once a zone is pinned, the cookie then
 * holding the pin, so the server's snapshot is a best guess the browser
 * corrects on arrival without a hydration mismatch.
 */

"use client";

import { useActionState, useId, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { FormNotice } from "@/components/common/form-notice";
import { SAVED, SaveStatus } from "@/components/common/save-status/save-status";
import { SETTINGS_CARD } from "@/components/app/settings/settings.styles";
import { SubmitButton } from "@/components/common/submit-button";
import { ZoneSelect } from "@/components/common/zone-select/zone-select";
import { saveTimeZoneAction } from "@/app/(app)/app/settings/time-zone/actions";
import { type ZoneRegion, zoneLabel } from "@/lib/time/zone-options/zone-options";
import {
  TRACK,
  SEGMENT,
  SEGMENT_OFF,
} from "@/components/app/group/board/task-panel/task-form/task-form.styles";

type TimeZoneFormProps = {
  // The screen's own heading, laid out here so the save status can share
  // its row rather than cost a row of its own.
  heading: ReactNode;
  // The zone the account holds, which is the pin where `deviceFixed` says so
  // and the last zone it was seen on otherwise.
  zone: string;
  deviceFixed: boolean;
  regions: ZoneRegion[];
  // The server's guess at this device's zone, corrected in the browser.
  serverZone: string;
  now: number;
};

const CHOICES = [
  { pinned: false, label: "This device" },
  { pinned: true, label: "Choose a zone" },
] as const;

// The chosen segment, which is the paint `SEGMENT_OFF` stands in for: two
// colour utilities in one class list would resolve in the stylesheet.
const ON = "bg-card text-foreground shadow-level-1";

// The zone this device reported. No fill and no border: it is a value being
// read out, where the picker beside it is a control.
const DETECTED = "text-body-md text-foreground flex min-h-11 w-full items-center";

// Nothing to subscribe to: a browser's zone does not move while a page is open.
const NO_CHANGES = () => () => {};

/** Renders the account's clock, following the device or pinned to one. */
export function TimeZoneForm({
  zone,
  deviceFixed,
  regions,
  serverZone,
  now,
  heading,
}: Readonly<TimeZoneFormProps>) {
  const [state, action] = useActionState(saveTimeZoneAction, { error: null });
  const [fixed, setFixed] = useState(deviceFixed);
  const [picked, setPicked] = useState(zone);
  const groupName = useId();

  // A save that landed is the new starting point, the cookie write alone not
  // covering a pin onto the zone already held.
  const held = state.saved ?? { timeZone: zone, deviceFixed };
  const dirty = fixed !== held.deviceFixed || (fixed && picked !== held.timeZone);

  const deviceZone = useSyncExternalStore(
    NO_CHANGES,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => serverZone,
  );
  const at = new Date(now);

  return (
    <form action={action} className="gap-space-md flex flex-col">
      {state.error ? <FormNotice tone="error">{state.error}</FormNotice> : null}

      {/* On the title's own row, at its right-hand end: a line of its own
          under the heading cost 44px of empty space on every visit. */}
      <div className="gap-space-sm flex items-start">
        {heading}

        <div className="shrink-0 pt-1">
          <SaveStatus dirty={dirty} saved={state.done ? SAVED : null} />
        </div>
      </div>

      <div className={`${SETTINGS_CARD} gap-space-lg flex flex-col`}>
        <fieldset className="gap-space-sm flex min-w-0 flex-col">
          <legend className="text-label-lg text-foreground mb-space-sm">Which clock</legend>

          <div className={TRACK}>
            {CHOICES.map((choice) => (
              <label
                key={choice.label}
                className={`${SEGMENT} ${choice.pinned === fixed ? ON : SEGMENT_OFF}`}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={String(choice.pinned)}
                  checked={choice.pinned === fixed}
                  onChange={() => setFixed(choice.pinned)}
                  className="sr-only"
                />
                {choice.label}
              </label>
            ))}
          </div>

          <input type="hidden" name="deviceFixed" value={fixed ? "true" : "false"} />

          {fixed ? (
            <>
              <label htmlFor="account-time-zone" className="text-label-md text-foreground">
                Your time zone
              </label>

              <ZoneSelect
                id="account-time-zone"
                name="timeZone"
                value={picked}
                regions={regions}
                onChange={setPicked}
              />
            </>
          ) : (
            <>
              <span id="device-time-zone" className="text-label-md text-foreground">
                Your time zone
              </span>

              <input type="hidden" name="timeZone" value={deviceZone} />

              {/* Read out, not entered: a field's fill on something nobody
                may change reads as a control that has been switched off. */}
              <output aria-labelledby="device-time-zone" className={DETECTED}>
                {zoneLabel(deviceZone, at)}
              </output>
            </>
          )}
        </fieldset>

        <SubmitButton pendingLabel="Saving…" disabled={!dirty}>
          Save time zone
        </SubmitButton>
      </div>
    </form>
  );
}
