/**
 * What a channel is resolved to for one row, or for every row a section holds:
 * a tick, a dot or a dash. Three shapes rather than one in three strengths,
 * since a mark a reader cannot tell apart conveys nothing.
 */

import { Check, Contrast, Minus } from "lucide-react";
import {
  MARK,
  MARK_SOME,
} from "@/components/app/group/settings/group-notifications/group-notifications.styles";
import { CHANNEL_WORDS } from "@/lib/notifications/names/names";
import type { ParentState } from "@/lib/notifications/settings/grid/grid";
import type { NotificationChannel } from "@/lib/notifications/settings/settings.types";

type ResolvedMarkProps = {
  channel: NotificationChannel;
  state: ParentState;
  // What the mark is about, which its own words never say: the section or the
  // event it sits on.
  subject: string;
};

const MARKS = {
  true: Check,
  mixed: Contrast,
  false: Minus,
} as const;

const WORDS = {
  true: "yes",
  mixed: "some",
  false: "no",
} as const;

/** Draws how one channel resolves, as a mark and as a sentence. */
export function ResolvedMark({ channel, state, subject }: Readonly<ResolvedMarkProps>) {
  const key = `${state}` as keyof typeof MARKS;
  const Mark = MARKS[key];
  const word = CHANNEL_WORDS[channel];

  return (
    <span className="flex items-center">
      <Mark className={key === "mixed" ? MARK_SOME : MARK} aria-hidden />
      <span className="sr-only">{`${subject}, ${word}: ${WORDS[key]}`}</span>
    </span>
  );
}
