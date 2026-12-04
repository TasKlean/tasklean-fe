/**
 * The Complete press for a task that demands a photo. It records nothing
 * itself: the backend refuses a round with no proof, so there is no one-press
 * path at all and this leads to the view that takes one.
 */

"use client";

import { Camera } from "lucide-react";
import {
  PRESS_ICON,
  SHELL,
  SIZES,
  SPLIT,
} from "@/components/app/group/board/task-panel/complete-button/complete-button.styles";

type ProofPressProps = {
  size: "sm" | "lg";
  // True where the chevron is drawn beside it, which squares off this half.
  split: boolean;
  onDetails: () => void;
};

/** Renders the press that opens the round's own view. */
export function ProofPress({ size, split, onDetails }: Readonly<ProofPressProps>) {
  return (
    <button
      type="button"
      onClick={onDetails}
      className={`${SHELL} ${SIZES[size]} ${split ? SPLIT : "rounded-full"}`}
    >
      <Camera className={PRESS_ICON} aria-hidden />
      Complete with proof
    </button>
  );
}
