/**
 * The group and membership wire shapes, hand-written from `docs/openapi.json`.
 * Everything is addressed by `uid`: the numeric ids these responses once
 * carried are gone from the contract, memberships included.
 */

// Per-group, never per-account: the same user can administer one group and be a
// plain member of another. Read by `validation/rules`, so no `server-only` here.
export const GROUP_ROLES = ["GROUP_ADMIN", "GROUP_MEMBER"] as const;

export type GroupRole = (typeof GROUP_ROLES)[number];

// Nothing is marked `required` in openapi.json, so nothing may be assumed
// present. `inviteCode` is absent for anyone but that group's admin.
export type Group = {
  uid?: string;
  name?: string;
  description?: string;
  // An upload's uid, read through `/api/image/[uid]`: the bucket is private,
  // so a group has never carried an address anything could fetch.
  photoUid?: string;
  // The group's own clock, which every due date it holds is read on. Rides on
  // the detail read and on the list, so no screen pays a second call for it.
  timeZone?: string;
  inviteCode?: string;
  // Whatever the backend's enum holds, narrowed where it is read: a role we do
  // not recognise must not pass for an admin.
  myRole?: string;
  // The reader's own membership here, which is a third id namespace and the
  // one a task's assignee is named by. Riding on the group read is what saves
  // the board a roster call to answer "mine".
  myMemberUid?: string;
  memberCount?: number;
  isActive?: boolean;
  dateCreated?: string;
  dateUpdated?: string;
};

// A row from `/mine`, or the group a join answered with. `isActive` goes,
// because the list only ever holds groups you are an active member of.
export type MyGroup = Omit<Group, "isActive"> & {
  dateJoined?: string;
};

// The display fields a membership carries its user by. Deliberately no email:
// an invite code admits whoever holds it, so the roster shows no addresses.
export type GroupMemberUser = {
  uid?: string;
  name?: string;
  lastName?: string;
  // Exactly one is ever set: ours is an upload uid read through `/api/image`,
  // Google's a URL. Reading only the URL draws nothing for anyone who uploaded.
  photoUid?: string;
  photoUrl?: string;
};

export type GroupMember = {
  uid?: string;
  role?: string;
  isActive?: boolean;
  dateJoined?: string;
  dateLeft?: string;
  user?: GroupMemberUser;
  // The columns exist and nothing writes them yet, so both are null on every
  // row. Nothing may be built on them landing.
  addedBy?: GroupMemberUser;
  removedBy?: GroupMemberUser;
};

// `timeZone` is required on both writes, the body being the whole group: a
// save that is not a zone change has to carry the one the group already holds,
// or an admin editing a name from abroad moves the household's clock.
export type CreateGroupRequest = {
  name: string;
  description?: string;
  timeZone: string;
};

// A full replace: an omitted `photoUid` clears the picture, so a save that is
// not a removal has to carry the uid the group already holds.
export type UpdateGroupRequest = CreateGroupRequest & {
  photoUid?: string;
  // Whether a zone change keeps the times tasks read at. Ignored where the
  // zone did not move, and on create, a new group holding no tasks.
  keepTaskTimes?: boolean;
};

export type JoinGroupRequest = {
  inviteCode: string;
};

export type MemberRoleRequest = {
  role: GroupRole;
};

// Which memberships a roster read asks for. The endpoint answers with the
// active ones unless told otherwise, so reaching the people who have left is
// something a caller opts into.
export type MembershipStatus = "ACTIVE" | "FORMER" | "ALL";
