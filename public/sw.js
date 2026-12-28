/**
 * TasKlean's service worker. It exists for push and nothing else: there is no
 * `fetch` handler here on purpose, because every page of ours is session-bound
 * and dynamic, so a cached response would be somebody else's screen.
 *
 * It is plain JavaScript, outside typecheck and lint, so the one rule that must
 * never invert is written out plainly: show the notification unless a visible
 * client is positively confirmed. A redundant buzz is an annoyance; a swallowed
 * one is invisible to everybody, us included.
 */

// The ids the sender writes into `actions`. A vocabulary both ends agree on,
// and the one thing in this file the Go service also knows.
const ACTION_SETTINGS = "settings";

// What a suppressed push tells the page, so the bell refreshes at once rather
// than at its next poll. The other copy is `PUSH_MESSAGE` in lib/push.
const MESSAGE_TYPE = "tasklean:notification";

const ICON = "/icon-192.png";

// Shown when a push arrives that cannot be read. `userVisibleOnly` obliges us
// to show something, and the bell carries the real wording.
const UNREADABLE = "TasKlean";

/**
 * Reads the push payload, or answers null where there is nothing usable.
 *
 * @returns The notification the sender built, or null.
 */
function payloadOf(data) {
  try {
    const parsed = data ? data.json() : null;
    return parsed && typeof parsed.title === "string" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Reports whether a window of ours is in front of the reader right now.
 *
 * @returns True only when a client positively says it is focused and visible.
 * Every other answer, an empty list or a throw included, is false, which is
 * what makes the caller show the notification.
 */
function someoneIsWatching(windows) {
  return windows.some((client) => client.focused === true && client.visibilityState === "visible");
}

/**
 * Shows one push, unless the reader is already looking at the app.
 */
async function handlePush(data) {
  const payload = payloadOf(data);
  let windows = [];

  try {
    windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  } catch {
    windows = [];
  }

  if (payload && someoneIsWatching(windows)) {
    // Suppressed, so tell the page: its own list and badge are what the reader
    // will see instead of this notification.
    for (const client of windows) client.postMessage({ type: MESSAGE_TYPE });
    return;
  }

  if (!payload) {
    return self.registration.showNotification(UNREADABLE, { icon: ICON });
  }

  return self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: ICON,
    // The notification's own id, so a redelivery replaces it rather than
    // stacking a second copy of the same thing.
    tag: payload.id,
    data: { url: payload.url, settingsUrl: payload.settingsUrl },
    actions: Array.isArray(payload.actions) ? payload.actions.slice(0, 2) : [],
  });
}

/**
 * Works out where a press on a notification goes, on our own origin.
 *
 * @returns A same-origin URL, or null where this notification leads nowhere.
 * The path is lifted out and re-resolved against this worker's own origin, so
 * a sender configured with the wrong base URL cannot send a reader off-site.
 */
function targetFor(action, data) {
  const raw = action === ACTION_SETTINGS ? data?.settingsUrl : (data?.url ?? data?.settingsUrl);
  if (!raw) return null;

  try {
    const parsed = new URL(raw, self.location.origin);
    return new URL(parsed.pathname + parsed.search, self.location.origin).href;
  } catch {
    return null;
  }
}

/**
 * Opens what a notification was about, reusing a window where there is one.
 */
async function openTarget(action, data) {
  const target = targetFor(action, data);
  if (!target) return;

  let windows = [];
  try {
    windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  } catch {
    windows = [];
  }

  for (const client of windows) {
    try {
      await client.focus();
      if ("navigate" in client) await client.navigate(target);
      return;
    } catch {
      // That window would not take it; try the next, then a new one.
    }
  }

  await self.clients.openWindow(target);
}

// Taking over at once is safe here only because this worker caches nothing:
// there is no older page holding a cache a newer worker would not understand.
// It is what lets a correction to the rule above reach everybody the same day.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => event.waitUntil(handlePush(event.data)));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openTarget(event.action, event.notification.data));
});

// Best effort: the browser has swapped this device's address, so any open page
// should store the new one. With none open, the next app start does it anyway,
// which is also the whole recovery on a browser that never fires this.
self.addEventListener("pushsubscriptionchange", (event) =>
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        for (const client of windows) client.postMessage({ type: MESSAGE_TYPE });
      })
      .catch(() => undefined),
  ),
);
