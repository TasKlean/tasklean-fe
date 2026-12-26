/**
 * Which of a group's notifications reach the reader. One switch per event,
 * meaning Notify rather than Mute so it reads the way the account screen's
 * does, and the two columns beside it are what arrives once both that screen
 * and this group's silences are applied: read-only, since the backend
 * resolves them away and a draft here cannot work out what a silence hides.
 */

"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  saveMemberSettingsAction,
  type MemberSettingsState,
} from "@/app/(app)/app/groups/[uid]/settings/notifications/actions/actions";
import {
  ACCOUNT_HREF,
  ACCOUNT_LINE,
  ACCOUNT_SETTINGS_PATH,
  CARD,
  DIVIDE,
  GRID,
  HEAD,
  HEAD_CELL_FIRST,
  HEAD_CELL_MARK,
  HEAD_CELL_TIP,
  HEAD_WORDS,
  MARK_WORD,
  STATUS,
  SWITCH_CELL,
  TALLY_BESIDE,
  TALLY_UNDER,
  TOP_SAVE,
} from "@/components/app/group/settings/group-notifications/group-notifications.styles";
import {
  ACCOUNT_LEAD,
  ACCOUNT_LINK,
  NOTIFY_NOTE,
  SAVED_NOTE,
  SCREEN_NOTE,
  UNSAVED_NOTE,
} from "@/components/app/group/settings/group-notifications/group-notifications.labels";
import { MuteSection } from "@/components/app/group/settings/group-notifications/mute-section";
import { SettingsSection } from "@/components/app/group/settings/settings-section";
import { FormNotice } from "@/components/common/form-notice";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { NotificationSwitch } from "@/components/common/notification-switch/notification-switch";
import { SubmitButton } from "@/components/common/submit-button";
import { CHANNEL_WORDS } from "@/lib/notifications/names/names";
import { entitiesOf, nextParent, rowsOf } from "@/lib/notifications/settings/grid/grid";
import type { MemberSettings } from "@/lib/notifications/settings/member/member.types";
import {
  sameMutes,
  sectionState,
  setMuted,
  setRows,
} from "@/lib/notifications/settings/mutes/mutes";
import {
  NOTIFICATION_CHANNELS,
  type EventSetting,
} from "@/lib/notifications/settings/settings.types";

type GroupNotificationsProps = {
  settings: MemberSettings;
  // The caller's own membership, which the endpoint takes in its path. An
  // action never sees the route's params, so it rides in the form.
  memberUid: string;
};

type Status = { words: string; tone: "info" | "success" } | null;

const INITIAL: MemberSettingsState = { error: null };

const TITLE = "Notifications";

/**
 * Picks the notice the top row carries.
 *
 * @returns The unsaved reminder while the draft differs, what the last save
 * did once it does not, and nothing where neither applies.
 */
function statusOf(dirty: boolean, saved: boolean): Status {
  if (dirty) return { words: UNSAVED_NOTE, tone: "info" };
  if (saved) return { words: SAVED_NOTE, tone: "success" };
  return null;
}

/** Renders every event this group can send, and the silences the reader keeps. */
export function GroupNotifications({ settings, memberUid }: Readonly<GroupNotificationsProps>) {
  const [state, formAction, pending] = useActionState(saveMemberSettingsAction, INITIAL);
  // A save answers with how it now resolves, which is what the columns draw.
  const saved = state.settings ?? settings;
  const [draft, setDraft] = useState(saved.muted);
  const [seen, setSeen] = useState(saved);

  // Adjusted in render rather than in an effect, the way React prescribes: a
  // save that landed is a new starting point, not an edit to the old one.
  if (seen !== saved) {
    setSeen(saved);
    setDraft(saved.muted);
  }

  const rows = saved.events;
  const dirty = !sameMutes(saved.muted, draft);
  const heard = rows.length - draft.length;
  const everything = sectionState(rows, draft);
  const status = statusOf(dirty, state.saved === true);

  return (
    <form action={formAction} className="gap-space-md mx-auto flex w-full max-w-2xl flex-col">
      <input type="hidden" name="memberUid" value={memberUid} />

      {/* Every row the screen drew. A switch that is off posts nothing, so the
          silences are these less the ones that came back. */}
      {rows.map((row) => (
        <input key={row.event} type="hidden" name="event" value={row.event} />
      ))}

      <SettingsSection
        title={TITLE}
        info={SCREEN_NOTE}
        bare
        aside={
          <button
            type="submit"
            disabled={pending || !dirty}
            aria-busy={pending}
            className={TOP_SAVE}
          >
            {pending ? "Saving" : "Save changes"}
          </button>
        }
      >
        {state.error ? <FormNotice tone="error">{state.error}</FormNotice> : null}

        <div className={`${CARD} ${DIVIDE}`}>
          <div className={GRID}>
            <span className={STATUS}>
              {status ? <FormNotice tone={status.tone}>{status.words}</FormNotice> : null}
            </span>

            <span className={HEAD_CELL_TIP}>
              <span className={HEAD}>
                <span className={HEAD_WORDS}>
                  Notify
                  <span className={TALLY_BESIDE} aria-hidden>
                    {heard}/{rows.length}
                  </span>
                </span>
                <InfoTip label="Notify" text={NOTIFY_NOTE} place="under-end" />
              </span>
            </span>

            {NOTIFICATION_CHANNELS.map((channel, index) => (
              <span key={channel} className={index === 0 ? HEAD_CELL_FIRST : HEAD_CELL_MARK}>
                <span className={MARK_WORD}>{CHANNEL_WORDS[channel]}</span>
              </span>
            ))}

            {/* No spacer before it: the notice holds the first column across
                both rows, so the switch falls under the Notify heading. */}
            <span className={SWITCH_CELL}>
              <NotificationSwitch
                label="Every notification, notify me in this group"
                on={everything}
                disabled={pending}
                onFlip={() => setDraft(setRows(draft, rows, nextParent(everything)))}
              />

              <span className={TALLY_UNDER} aria-hidden>
                {heard}/{rows.length}
              </span>
            </span>
          </div>

          {entitiesOf(rows).map((entity) => {
            const section = rowsOf(rows, entity);
            if (section.length === 0) return null;

            return (
              <MuteSection
                key={entity}
                entity={entity}
                rows={section}
                muted={draft}
                disabled={pending}
                onSetSection={(these: EventSetting[], on: boolean) =>
                  setDraft(setRows(draft, these, on))
                }
                onFlipEvent={(event, on) => setDraft(setMuted(draft, event, on))}
              />
            );
          })}
        </div>

        {/* The one thing this screen cannot do: a silence narrows, so the
            channels themselves are set once for the account. */}
        <p className={ACCOUNT_LINE}>
          {ACCOUNT_LEAD}{" "}
          <Link href={ACCOUNT_SETTINGS_PATH} className={ACCOUNT_HREF}>
            {ACCOUNT_LINK}
          </Link>
        </p>

        <SubmitButton pendingLabel="Saving" disabled={!dirty}>
          Save changes
        </SubmitButton>
      </SettingsSection>
    </form>
  );
}
