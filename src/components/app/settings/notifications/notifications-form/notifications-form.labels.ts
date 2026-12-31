/**
 * The words this screen is built from: the things a reader cannot work out
 * from the switches in front of them.
 */

// In-app is not a channel: the row is written before any of these is read, so
// nothing here can quiet the bell and a reader turning it all off should know.
export const SCREEN_NOTE = "Control which events you get notified about and on which channel.";

// What the heading over both cards says, the one below naming the table.
export const PAGE_NOTE =
  "How this account is told about things: which events reach you, on which channels, and the hours when none of them do.";

export const PUSH_NOTE = "Push also needs this device to allow notifications in your browser.";

export const RESET_NOTE = "Back to the defaults";

export const RESET_QUESTION = "Put everything back to the defaults? Your choices here are lost.";

export const QUIET_HOURS = {
  heading: "Quiet hours",
  // Says all of it: what it silences, what it cannot, and that it may wrap
  // past midnight, which is the shape nearly everybody wants and which a
  // reader has no other way of finding out.
  about:
    "Notifications do not reach you between these hours, read on your account's time zone. Necessary ones still arrive, such as a password reset.",
  from: "From",
  to: "To",
  // Where the pair starts when it is switched on, which is the stretch most
  // people would have picked anyway.
  suggested: { start: "22:00", end: "07:00" },
} as const;
