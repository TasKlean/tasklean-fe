/**
 * The household's clock, and what a change to it does to the times already on
 * the board.
 *
 * A native `<select>` rather than our own listbox: 418 options need type-ahead
 * and a screen reader's own handling, both of which the platform gives free,
 * and the form still saves with no JavaScript. The question below it appears
 * only once the zone has actually moved, which the backend ignores otherwise.
 */

"use client";

import { useState } from "react";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { ZoneSelect } from "@/components/common/zone-select/zone-select";
import { ZONE_FIELD } from "@/components/app/group/settings/zone-field/zone-field.labels";
import {
  SEGMENT,
  SEGMENT_OFF,
  TRACK,
} from "@/components/app/group/board/task-panel/task-form/task-form.styles";
import { dayKey, instantOn, timeOfDay } from "@/lib/time/day/day";
import type { ZoneRegion } from "@/lib/time/zone-options/zone-options";

type ZoneFieldProps = {
  regions: ZoneRegion[];
  // The group's own, which the field starts on and compares against.
  current: string;
  // This browser's, offered as one press where it differs from the group's.
  browserZone: string | null;
  browserLabel: string | null;
  // The instant the example is worked out at, passed down like every other
  // zone-aware call rather than read here.
  now: Date;
  // Told when the zone moves, the field holding its own value: the form around
  // it has no other way of knowing it has something to save.
  onChange?: () => void;
};

export function ZoneField({
  regions,
  current,
  browserZone,
  browserLabel,
  now,
  onChange,
}: Readonly<ZoneFieldProps>) {
  const [zone, setZone] = useState(current);

  /** Takes a zone and tells the form around it. */
  function pick(picked: string) {
    setZone(picked);
    onChange?.();
  }
  const moved = zone !== current;

  return (
    <div className="gap-space-sm flex flex-col">
      <div className="relative flex items-center gap-1">
        <label htmlFor="group-time-zone" className="text-label-md text-foreground font-semibold">
          Time zone
        </label>
        <InfoTip label="Time zone" text={ZONE_FIELD.about} />
      </div>

      <ZoneSelect
        id="group-time-zone"
        name="timeZone"
        regions={regions}
        value={zone}
        onChange={pick}
      />

      {browserZone && browserLabel && zone !== browserZone ? (
        <button
          type="button"
          onClick={() => pick(browserZone)}
          className="text-label-md text-primary hover:text-primary/80 ms-4 self-start underline underline-offset-4"
        >
          Use my zone ({browserLabel})
        </button>
      ) : null}

      {moved ? (
        <ZoneMoved from={current} to={zone} now={now} />
      ) : (
        <input type="hidden" name="keepTaskTimes" value="true" />
      )}
    </div>
  );
}

type ZoneMovedProps = {
  from: string;
  to: string;
  now: Date;
};

/** The one question a zone change asks, with what it does worked out beside it. */
function ZoneMoved({ from, to, now }: Readonly<ZoneMovedProps>) {
  const [keep, setKeep] = useState(true);

  return (
    <div className="mt-space-2xs gap-space-sm flex flex-col">
      <div className="relative flex items-center gap-1">
        <span aria-hidden className="text-label-md text-foreground font-semibold">
          {ZONE_FIELD.question}
        </span>
        <InfoTip label={ZONE_FIELD.question} text={ZONE_FIELD.questionAbout} />
      </div>

      <div className="gap-space-sm flex flex-col sm:flex-row sm:items-center">
        <fieldset className="min-w-0 flex-1">
          <legend className="sr-only">{ZONE_FIELD.question}</legend>

          <div className={TRACK}>
            {[
              { on: true, label: ZONE_FIELD.keep },
              { on: false, label: ZONE_FIELD.shift },
            ].map((choice) => (
              <label
                key={choice.label}
                className={`${SEGMENT} ${choice.on === keep ? "bg-card text-foreground shadow-level-1" : SEGMENT_OFF}`}
              >
                <input
                  type="radio"
                  name="keepTaskTimes"
                  value={choice.on ? "true" : "false"}
                  checked={choice.on === keep}
                  onChange={() => setKeep(choice.on)}
                  className="sr-only"
                />
                {choice.label}
              </label>
            ))}
          </div>
        </fieldset>

        {/* An `<output>`, not a `<p>`: it is worked out from the segment above
            it, so a reader who flips that is told what it now says. */}
        <output className="border-border/60 bg-muted/40 px-space-md py-space-sm text-body-sm text-muted-foreground min-w-0 flex-1 rounded-xl border-2 border-dashed">
          <span className="text-label-sm text-foreground block">Example</span>
          {keep ? ZONE_FIELD.kept : movedExample(from, to, now)}
        </output>
      </div>
    </div>
  );
}

/** Works the sample time through the move, naming a day that travels with it. */
function movedExample(from: string, to: string, now: Date): string {
  const key = dayKey(now, from);
  const instant = instantOn(key, ZONE_FIELD.sample, from);
  const was = dayKey(instant, from);
  const is = dayKey(instant, to);
  const day = was === is ? "" : is < was ? " the day before" : " the next day";

  return ZONE_FIELD.moved(timeOfDay(instant, to), day, gapWords(key, from, to));
}

/**
 * How far the clock moves, which the two times alone do not say: the gap is one
 * hour between neighbours and twelve across the world, and it is not always whole
 * hours either.
 */
function gapWords(key: string, from: string, to: string): string {
  const sample = ZONE_FIELD.sample;
  const minutes =
    (instantOn(key, sample, from).getTime() - instantOn(key, sample, to).getTime()) / 60_000;
  const size = Math.abs(minutes);
  const hours = Math.floor(size / 60);
  const rest = size % 60;

  const spans = [
    hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "",
    rest ? `${rest} minutes` : "",
  ].filter(Boolean);

  return `${spans.join(" ")} ${minutes > 0 ? "later" : "earlier"}`;
}
