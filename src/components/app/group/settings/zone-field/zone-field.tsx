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
import { zoneCity } from "@/lib/time/zone-options/zone-options";
import type { ZoneRegion } from "@/lib/time/zone-options/zone-options";

type ZoneFieldProps = {
  regions: ZoneRegion[];
  // The group's own, which the field starts on and compares against.
  current: string;
  // The reader's own, which the board draws every due time in: offered as one
  // press where it differs from the group's, and what the example is read in.
  readerZone: string | null;
  readerLabel: string | null;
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
  readerZone,
  readerLabel,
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

      {readerZone && readerLabel && zone !== readerZone ? (
        <button
          type="button"
          onClick={() => pick(readerZone)}
          className="text-label-md text-primary hover:text-primary/80 ms-4 self-start underline underline-offset-4"
        >
          Use my zone ({readerLabel})
        </button>
      ) : null}

      {moved ? (
        <ZoneMoved from={current} to={zone} readerZone={readerZone} now={now} />
      ) : (
        <input type="hidden" name="keepTaskTimes" value="true" />
      )}
    </div>
  );
}

type ZoneMovedProps = {
  from: string;
  to: string;
  readerZone: string | null;
  now: Date;
};

/** The one question a zone change asks, with what it does worked out beside it. */
function ZoneMoved({ from, to, readerZone, now }: Readonly<ZoneMovedProps>) {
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
          {example(from, to, readerZone, keep, now).map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </output>
      </div>
    </div>
  );
}

/**
 * Works the sample task through the move, in both frames a reader needs.
 *
 * The household's own clock is what is being chosen, and the reader's is what
 * the board will draw, so the two move opposite ways and naming only one of
 * them reads as the question doing the reverse of what it says.
 *
 * @param readerZone The reader's own, or null where no cookie named one.
 * @returns The household's line, then the reader's where it would say anything
 * the first does not.
 */
function example(
  from: string,
  to: string,
  readerZone: string | null,
  keep: boolean,
  now: Date,
): string[] {
  const sample = ZONE_FIELD.sample;
  const day = dayKey(now, from);
  const before = instantOn(day, sample, from);
  // Keeping the clock time leaves the stored pair alone, so the moment moves by
  // the gap; keeping the moment rewrites the pair and the moment stands still.
  const after = keep ? instantOn(day, sample, to) : before;

  const stored = timeOfDay(after, to);
  const lines = [
    ZONE_FIELD.there(zoneCity(to), stored, dayWords(day, dayKey(after, to)), stored !== sample),
  ];

  if (readerZone && readerZone !== to) {
    const seen = timeOfDay(after, readerZone);
    lines.push(
      ZONE_FIELD.here(
        seen,
        dayWords(dayKey(before, readerZone), dayKey(after, readerZone)),
        after.getTime() !== before.getTime(),
      ),
    );
  }

  return lines;
}

/** Names a day the time travelled to, which the clock alone does not say. */
function dayWords(was: string, is: string): string {
  if (was === is) return "";

  return is < was ? " the day before" : " the next day";
}
