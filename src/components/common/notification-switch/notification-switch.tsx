/**
 * One switch on either notifications screen, a real checkbox under the paint.
 * A switch standing for several others posts nothing of its own and may be
 * mixed, which is a checkbox's `indeterminate` and so announces correctly.
 */

"use client";

import { SwitchTrack } from "@/components/common/switch-track/switch-track";

// 44px even though the switch it holds is 24 tall: the label is the press.
const PRESS =
  "has-[:focus-visible]:ring-ring flex min-h-11 min-w-11 items-center justify-center rounded-md has-[:focus-visible]:ring-2 has-[:focus-visible]:outline-none has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";

type NotificationSwitchProps = {
  // What is heard, since the column it sits under is paint and nothing else.
  label: string;
  on: boolean | "mixed";
  // Larger where it stands for other switches, which the pair over everything
  // and a section's own both do.
  size?: "md" | "lg";
  // Left out by a switch that stands for others: it has nothing to submit.
  name?: string;
  value?: string;
  disabled?: boolean;
  onFlip: () => void;
};

/** Renders one switch, posting its own event where it has one. */
export function NotificationSwitch({
  label,
  on,
  size,
  name,
  value,
  disabled,
  onFlip,
}: Readonly<NotificationSwitchProps>) {
  return (
    <label className={PRESS}>
      <input
        type="checkbox"
        className="sr-only"
        // React has no prop for it, and it is what makes a switch standing for
        // several that disagree announce as mixed rather than as off.
        ref={(element) => {
          if (element) element.indeterminate = on === "mixed";
        }}
        name={name}
        value={value}
        checked={on === true}
        disabled={disabled}
        aria-label={label}
        onChange={onFlip}
      />

      <SwitchTrack on={on} size={size} />
    </label>
  );
}
