/**
 * The notification grid: a draft the page holds, saved in one press. Every row
 * is a real checkbox posting its own event, so a save carries what the screen
 * shows rather than what changed, and the switches standing for several rows
 * are bulk presses over those boxes rather than settings of their own.
 */

"use client";

import { startTransition, useActionState, useState, type ReactNode } from "react";
import {
  type NotificationSettingsState,
  saveNotificationSettingsAction,
} from "@/app/(app)/app/settings/notifications/actions/actions";
import { ChannelRow } from "@/components/app/settings/notifications/notifications-form/channel-row";
import { EntitySection } from "@/components/app/settings/notifications/notifications-form/entity-section";
import {
  RESET_NOTE,
  SAVED_NOTE,
  UNSAVED_NOTE,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.labels";
import {
  CARD,
  DIVIDE,
  TOP_SAVE,
} from "@/components/app/settings/notifications/notifications-form/notifications-form.styles";
import { ResetSettings } from "@/components/app/settings/notifications/notifications-form/reset-settings";
import { FormNotice } from "@/components/common/form-notice";
import { SubmitButton } from "@/components/common/submit-button";
import {
  entitiesOf,
  rowsOf,
  sameGrid,
  setChannel,
  setEntity,
  toggleEvent,
} from "@/lib/notifications/settings/grid/grid";
import type { NotificationSettings } from "@/lib/notifications/settings/settings.types";

type NotificationsFormProps = {
  settings: NotificationSettings;
  // The screen's own heading, laid out here so the save can share its row on a
  // screen wide enough to hold both.
  heading: ReactNode;
};

type NotificationStatus = { words: string; tone: "info" | "success" } | null;

const INITIAL: NotificationSettingsState = { error: null };

/**
 * Picks the notice the top row carries.
 *
 * @returns The unsaved reminder while the draft differs, what the last save
 * did once it does not, and nothing where neither applies.
 */
function statusOf(dirty: boolean, done: string | null): NotificationStatus {
  if (dirty) return { words: UNSAVED_NOTE, tone: "info" };
  if (done) return { words: done, tone: "success" };
  return null;
}

/** Renders every section, its switches, and the save they all share. */
export function NotificationsForm({ settings, heading }: Readonly<NotificationsFormProps>) {
  const [state, formAction, pending] = useActionState(saveNotificationSettingsAction, INITIAL);
  const [draft, setDraft] = useState(settings.events);
  const [handled, setHandled] = useState(state);

  const saved = state.settings ?? settings;

  // Adjusted in render rather than in an effect, the way React prescribes. A
  // refused save keeps the draft, so nothing is lost before a retry.
  if (handled !== state) {
    setHandled(state);
    if (state.settings) setDraft(state.settings.events);
  }

  const dirty = !sameGrid(saved.events, draft);
  const done =
    state.done && !state.error ? (state.done === "reset" ? RESET_NOTE : SAVED_NOTE) : null;

  // The reminder wins while something is unsaved: what a save did is history
  // the moment the draft moves on from it.
  const status = statusOf(dirty, done);

  /** Sends the action an empty document, which is how the backend stores the defaults. */
  function onReset() {
    const payload = new FormData();
    payload.set("intent", "reset");
    // The PUT rebuilds the whole document, so what is not sent is cleared.
    payload.set("quietHoursStart", saved.quietHours.start ?? "");
    payload.set("quietHoursEnd", saved.quietHours.end ?? "");

    startTransition(() => formAction(payload));
  }

  return (
    <div className="gap-space-md flex flex-col">
      {state.error ? <FormNotice tone="error">{state.error}</FormNotice> : null}

      {/* React resets the form once the action answers, which would put every
          checkbox back where the page loaded it: the draft is state. */}
      <form
        action={formAction}
        onReset={(event) => event.preventDefault()}
        className="gap-space-md flex flex-col"
      >
        {/* From `lg` the save sits beside the heading as well as under the
            card, so a change made at the top needs no trip to the bottom. */}
        <div className="gap-space-sm flex items-center">
          {heading}

          <button
            type="submit"
            disabled={pending || !dirty}
            aria-busy={pending}
            className={TOP_SAVE}
          >
            {pending ? "Saving" : "Save changes"}
          </button>
        </div>

        {/* Every row the screen drew. A box that is off submits nothing, so one
            off in both columns would otherwise be left out of the save and fall
            back to its default. */}
        {draft.map((row) => (
          <input key={row.event} type="hidden" name="event" value={row.event} />
        ))}

        <input type="hidden" name="quietHoursStart" value={saved.quietHours.start ?? ""} />
        <input type="hidden" name="quietHoursEnd" value={saved.quietHours.end ?? ""} />

        {/* One card, so the screen reads as a single table: the channel row
            and the four sections are bands of it rather than stacked cards. */}
        <div className={`${CARD} ${DIVIDE}`}>
          <ChannelRow
            draft={draft}
            status={status}
            disabled={pending}
            onSetChannel={(channel, on) => setDraft(setChannel(draft, channel, on))}
          />

          {entitiesOf(draft).map((entity) => {
            const rows = rowsOf(draft, entity);
            if (rows.length === 0) return null;

            return (
              <EntitySection
                key={entity}
                entity={entity}
                rows={rows}
                disabled={pending}
                onSetSection={(channel, on) => setDraft(setEntity(draft, entity, channel, on))}
                onFlipEvent={(event, channel) => setDraft(toggleEvent(draft, event, channel))}
              />
            );
          })}
        </div>

        {/* Under the card and above the save, which is where a reader looks
            once they have been down the list. */}
        <div className="flex justify-end">
          <ResetSettings onReset={onReset} answer={state} disabled={pending} />
        </div>

        <SubmitButton pendingLabel="Saving" disabled={!dirty}>
          Save changes
        </SubmitButton>
      </form>
    </div>
  );
}
