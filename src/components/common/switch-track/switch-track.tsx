/**
 * The switch itself, with no behaviour. Beside a checkbox it reads its state
 * from CSS, so the switch still moves with scripting off; given `on` it paints
 * what it is told, which is what the column switches need.
 */

import { positionFor } from "@/components/common/switch-track/position-for";

type SwitchSize = "md" | "lg";

type SwitchTrackProps = {
  // Left out when a checkbox beside it holds the state. `"mixed"` where it
  // stands for several switches that do not agree.
  on?: boolean | "mixed";
  // How much it is over, where a screen stacks switches: one standing for
  // others is the larger. The press around it stays 44px either way.
  size?: SwitchSize;
};

// Each track is its knob plus the 2px either side, so the knob moves the width
// of the track less its own. Written out per size, since two width utilities
// in one class list resolve in the stylesheet rather than here.
const TRACK = "flex shrink-0 items-center rounded-full px-0.5 transition-colors";

const SIZES: Record<SwitchSize, string> = {
  md: "h-5 w-9",
  lg: "h-6 w-11",
};

const KNOBS: Record<SwitchSize, string> = {
  md: "size-4",
  lg: "size-5",
};

/** Renders a switch in whichever of its three positions it is told. */
export function SwitchTrack({ on, size = "lg" }: Readonly<SwitchTrackProps>) {
  const position = positionFor(on);

  return (
    <span className={`${TRACK} ${SIZES[size]} ${position}`}>
      <span className={`bg-card ${KNOBS[size]} rounded-full shadow-sm`} />
    </span>
  );
}
