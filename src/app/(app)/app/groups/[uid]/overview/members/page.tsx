import type { Metadata } from "next";
import type { ReactNode } from "react";
import { loadGroup } from "@/app/(app)/app/groups/[uid]/group.helpers";
import { loadRoster } from "@/app/(app)/app/groups/[uid]/overview/members/page.helpers";
import { LeaveGroup } from "@/components/app/group/overview/leave-group/leave-group";
import { MemberRow } from "@/components/app/group/overview/member-row/member-row";
import { SECTION_COLUMN } from "@/components/app/group/shell/shell.styles";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { LoadError } from "@/components/common/load-error";
import { getSession } from "@/lib/auth/session/session";
import { joinedLabel, memberName, roleLabel } from "@/lib/groups/labels/labels";
import { isGroupAdmin } from "@/lib/groups/role/role";

export const metadata: Metadata = {
  title: "Members",
};

/** Renders a group's roster, and what the reader may do to it. */
export default async function MembersPage({
  params,
}: PageProps<"/app/groups/[uid]/overview/members">) {
  const { uid } = await params;

  // Run together: the roster needs nothing from the group. `getGroup` is
  // memoised, so this costs the shell's own read rather than a second one.
  const [{ group }, { members, failure }] = await Promise.all([loadGroup(uid), loadRoster(uid)]);

  // `ShellFailure` reports a group that would not load, in this screen's own
  // column, so there is nothing left here to say about one.
  if (!group) return null;

  const admin = isGroupAdmin(group.myRole);
  const session = await getSession();
  const mine = members.find((member) => member.user?.uid && member.user.uid === session?.userUid);

  let body: ReactNode;
  if (failure) {
    body = <LoadError title="We could not load the members." message={failure} />;
  } else if (members.length === 0) {
    body = (
      <p className="text-body-md text-muted-foreground bg-card border-border/60 p-space-lg rounded-xl border">
        Nobody is in this group yet. Share the invite code and they will appear here.
      </p>
    );
  } else {
    body = (
      <ul className="gap-space-sm flex flex-col">
        {members.map((member) => {
          const you = member === mine;

          return (
            <MemberRow
              key={member.uid ?? member.user?.uid ?? memberName(member.user)}
              groupUid={uid}
              memberUid={member.uid ?? null}
              name={memberName(member.user)}
              firstName={member.user?.name ?? null}
              lastName={member.user?.lastName ?? null}
              photoUid={member.user?.photoUid ?? null}
              photoUrl={member.user?.photoUrl ?? null}
              role={roleLabel(member.role)}
              admin={isGroupAdmin(member.role)}
              joined={joinedLabel(member.dateJoined)}
              you={you}
              // Your own membership is left to the band below: an admin who
              // removed themselves would be leaving, by another name.
              manageable={admin && !you}
            />
          );
        })}
      </ul>
    );
  }

  return (
    <section className={`gap-space-md flex flex-col ${SECTION_COLUMN}`}>
      <div className="relative flex items-center gap-1">
        <h2 className="text-headline-sm text-foreground">Members</h2>

        <InfoTip
          label="Members"
          text={
            admin
              ? "Everybody in this group. Manage what they may do, or remove them."
              : "Everybody in this group."
          }
          place="right"
        />
      </div>

      {body}

      {mine?.uid ? <LeaveGroup groupUid={uid} memberUid={mine.uid} admin={admin} /> : null}
    </section>
  );
}
