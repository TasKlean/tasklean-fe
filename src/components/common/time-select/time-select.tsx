/**
 * A time of day on the half hour, as a listbox of our own rather than the
 * platform's, so an off-grid value is unreachable rather than merely
 * discouraged.
 *
 * The value is posted by a hidden input, so the control is a field wherever a
 * form needs one. An empty value is a real answer where `clearable` says so.
 */

"use client";

import { type KeyboardEvent, useEffect, useId, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useDisclosure } from "@/hooks/use-disclosure/use-disclosure";
import { HALF_HOURS } from "@/lib/time/half-hours/half-hours";

type TimeSelectProps = {
  id: string;
  name: string;
  label: string;
  // `""` where nothing is set, which only a clearable field can hold.
  value: string;
  onChange: (time: string) => void;
  // Offers a row meaning no time at all, named by `clearLabel`.
  clearable?: boolean;
  clearLabel?: string;
};

const TRIGGER =
  "bg-muted text-foreground text-body-md focus-visible:ring-ring/40 gap-space-sm flex min-h-11 w-full items-center justify-between rounded-md px-4 py-3 text-left outline-none focus-visible:ring-2";

const PANEL =
  "bg-card border-input shadow-level-2 mt-space-xs p-space-xs absolute z-20 flex max-h-64 w-full flex-col overflow-y-auto rounded-md border";

const OPTION =
  "px-space-sm gap-space-sm text-body-md text-foreground flex min-h-11 w-full items-center justify-between rounded-base text-left";

/** Renders a half-hour picker, with its value in a hidden field. */
export function TimeSelect({
  id,
  name,
  label,
  value,
  onChange,
  clearable = false,
  clearLabel = "No time",
}: Readonly<TimeSelectProps>) {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const { open, toggle, close, root, trigger } = useDisclosure();

  const rows = clearable ? ["", ...HALF_HOURS] : [...HALF_HOURS];
  const [active, setActive] = useState(0);
  const index = Math.min(active, rows.length - 1);

  // Arrowing through 48 rows is useless if the active one is off screen.
  useEffect(() => {
    if (open) document.getElementById(`${baseId}-${index}`)?.scrollIntoView({ block: "nearest" });
  }, [open, index, baseId]);

  /** Opens on the time already held, so the list arrives where the reader is. */
  function openList() {
    setActive(Math.max(rows.indexOf(value), 0));
    toggle();
  }

  /** Takes a time and closes, handing focus back to the button. */
  function commit(time: string) {
    onChange(time);
    close();
    trigger.current?.focus();
  }

  /** Runs the listbox keyboard contract. */
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openList();
        return;
      }
      setActive(
        Math.min(Math.max(index + (event.key === "ArrowDown" ? 1 : -1), 0), rows.length - 1),
      );
      return;
    }

    // Both cancelled, or the browser fires a second toggle after this one.
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) commit(rows[index]);
      else openList();
    }
  }

  return (
    <div ref={root} className="relative">
      <input type="hidden" name={name} value={value} />

      <button
        type="button"
        id={id}
        ref={trigger}
        role="combobox"
        aria-controls={listId}
        aria-expanded={open}
        aria-activedescendant={open ? `${baseId}-${index}` : undefined}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={TRIGGER}
      >
        {value || clearLabel}

        <ChevronDown
          aria-hidden
          className={`text-muted-foreground size-4 shrink-0 motion-safe:transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          id={listId}
          aria-label={label}
          tabIndex={-1}
          // Keeps focus on the button, so a press on a row is not preceded by
          // the blur that would close the panel under it.
          onMouseDown={(event) => event.preventDefault()}
          className={PANEL}
        >
          {rows.map((time, row) => (
            <button
              key={time || "none"}
              type="button"
              id={`${baseId}-${row}`}
              role="option"
              aria-selected={time === value}
              tabIndex={-1}
              onClick={() => commit(time)}
              onMouseEnter={() => setActive(row)}
              className={`${OPTION} ${row === index ? "bg-accent/40" : ""}`}
            >
              {time || clearLabel}

              {time === value ? (
                <Check aria-hidden className="text-primary size-4 shrink-0" />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
