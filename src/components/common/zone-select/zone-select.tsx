/**
 * The zone picker: our own button, our own panel, and a search box over 418
 * rows, so the list is a filter rather than a scroll.
 *
 * Focus moves into the search field and stays there, the listbox below being
 * driven by `aria-activedescendant`. The value is posted by a hidden input, so
 * a form with no JavaScript still carries the zone the group already holds.
 */

"use client";

import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";
import type { ZoneOption, ZoneRegion } from "@/lib/time/zone-options/zone-options";

type ZoneSelectProps = {
  id: string;
  name: string;
  regions: ZoneRegion[];
  value: string;
  onChange: (zone: string) => void;
};

const ZONE_SELECT = {
  search: "Search time zones",
  list: "Time zones",
  none: "No time zones match that.",
} as const;

// The text fields on this form, so the closed control is one of them.
const TRIGGER =
  "bg-muted text-foreground text-body-md focus-visible:ring-ring/40 gap-space-sm flex w-full items-center justify-between rounded-md py-3.5 pr-4 pl-4 text-left outline-none focus-visible:ring-2";

const PANEL =
  "bg-card border-input shadow-level-2 mt-space-xs p-space-xs gap-space-xs absolute z-20 flex w-full flex-col rounded-md border";

const SEARCH =
  "bg-muted text-foreground placeholder:text-muted-foreground text-body-md focus-visible:ring-ring/40 min-h-11 w-full rounded-base py-2.5 pr-3 pl-9 outline-none focus-visible:ring-2";

const OPTION =
  "px-space-sm gap-space-sm text-body-md text-foreground flex min-h-11 w-full items-center justify-between rounded-base text-left";

const REGION_NAME = "px-space-sm pt-space-xs text-label-sm text-muted-foreground";

/** Narrows the regions to what the search matches, dropping any left empty. */
function matching(regions: ZoneRegion[], query: string): ZoneRegion[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return regions;

  return regions
    .map((region) => ({
      region: region.region,
      // The IANA name as well as the label, so an old city still finds its own
      // row: a reader typing Kiev is looking for Kyiv.
      options: region.options.filter(
        (option) =>
          option.label.toLowerCase().includes(needle) ||
          option.value.toLowerCase().includes(needle),
      ),
    }))
    .filter((region) => region.options.length > 0);
}

/** Renders the zone field as a button, a search box and a list of our own. */
export function ZoneSelect({ id, name, regions, value, onChange }: Readonly<ZoneSelectProps>) {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const { open, toggle, close, root, trigger } = useDisclosure();

  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const search = useRef<HTMLInputElement>(null);

  const shown = matching(regions, query);
  const flat = shown.flatMap((region) => region.options);
  const index = Math.min(active, Math.max(flat.length - 1, 0));
  const all = regions.flatMap((region) => region.options);
  const picked = all.find((option) => option.value === value);

  // The search takes focus on arrival, which is also what makes the list
  // reachable: everything below it is driven from this one field.
  useEffect(() => {
    if (open) search.current?.focus();
  }, [open]);

  // Arrowing through 418 rows is useless if the active one is off screen.
  useEffect(() => {
    if (open) document.getElementById(`${baseId}-${index}`)?.scrollIntoView({ block: "nearest" });
  }, [open, index, baseId]);

  /** Opens on the zone already held, so the list arrives where the reader is. */
  function openList() {
    setQuery("");
    setActive(
      Math.max(
        all.findIndex((option) => option.value === value),
        0,
      ),
    );
    toggle();
  }

  /** Takes a zone and closes, handing focus back to the button. */
  function commit(option: ZoneOption) {
    onChange(option.value);
    close();
    trigger.current?.focus();
  }

  /** Runs the keyboard contract from the search field. */
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive(
        Math.min(Math.max(index + (event.key === "ArrowDown" ? 1 : -1), 0), flat.length - 1),
      );
      return;
    }

    // Always cancelled: Enter in a text field submits the form it sits in.
    if (event.key === "Enter") {
      event.preventDefault();
      if (flat[index]) commit(flat[index]);
    }
  }

  let row = -1;

  return (
    <div ref={root} className="relative">
      <input type="hidden" name={name} value={value} />

      <button
        type="button"
        id={id}
        ref={trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : openList())}
        className={TRIGGER}
      >
        {picked?.label ?? value}

        <ChevronDown
          aria-hidden
          className={`text-muted-foreground size-4 shrink-0 motion-safe:transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div className={PANEL}>
          <div className="relative flex items-center">
            <Search aria-hidden className="text-muted-foreground absolute left-3 size-4" />
            <input
              ref={search}
              type="search"
              role="combobox"
              aria-controls={listId}
              aria-expanded
              aria-autocomplete="list"
              aria-activedescendant={flat[index] ? `${baseId}-${index}` : undefined}
              aria-label={ZONE_SELECT.search}
              placeholder={ZONE_SELECT.search}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              className={SEARCH}
            />
          </div>

          <div
            role="listbox"
            id={listId}
            aria-label={ZONE_SELECT.list}
            tabIndex={-1}
            // Keeps focus in the search field, so a press on a row is not
            // preceded by the blur that would close the panel under it.
            onMouseDown={(event) => event.preventDefault()}
            className="max-h-64 overflow-y-auto"
          >
            {flat.length === 0 ? (
              <p className="px-space-sm py-space-sm text-body-sm text-muted-foreground">
                {ZONE_SELECT.none}
              </p>
            ) : (
              shown.map((region) => (
                <div key={region.region} role="group" aria-label={region.region}>
                  <p className={REGION_NAME}>{region.region}</p>

                  {region.options.map((option) => {
                    row += 1;
                    const here = row;

                    return (
                      <button
                        key={option.value}
                        type="button"
                        id={`${baseId}-${here}`}
                        role="option"
                        aria-selected={option.value === value}
                        tabIndex={-1}
                        onClick={() => commit(option)}
                        onMouseEnter={() => setActive(here)}
                        className={`${OPTION} ${here === index ? "bg-accent/40" : ""}`}
                      >
                        {option.label}

                        {option.value === value ? (
                          <Check aria-hidden className="text-primary size-4 shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
