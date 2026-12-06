/**
 * What a group that would not load says, in the section's own column. It sits
 * beside the children rather than in place of them: replacing them would mean
 * the layout awaiting the group, which is what stops a screen reading anything
 * of its own until that call lands. Every section renders nothing without a
 * group, so there is nothing for this to clash with.
 */

import type { LoadedGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { BackLink } from "@/components/auth/back-link";
import { LoadError } from "@/components/common/load-error";

type ShellFailureProps = {
  group: Promise<LoadedGroup>;
  // The column to wear, which the shell owns: this renders nothing at all on
  // the far more common path, so it cannot be a wrapper the layout always draws.
  className: string;
};

/** Renders the failed group's message, or nothing when it loaded. */
export async function ShellFailure({ group, className }: Readonly<ShellFailureProps>) {
  const { group: loaded, failure } = await group;

  if (loaded) return null;

  return (
    <div className={className}>
      <BackLink href="/app" label="Back to your groups" />
      <LoadError title="We could not load that group." message={failure} />
    </div>
  );
}
