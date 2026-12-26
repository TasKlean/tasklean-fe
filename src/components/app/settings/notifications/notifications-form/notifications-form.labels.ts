/**
 * The words this screen is built from: the things a reader cannot work out
 * from the switches in front of them.
 */

// In-app is not a channel: the row is written before any of these is read, so
// nothing here can quiet the bell and a reader turning it all off should know.
export const SCREEN_NOTE =
  "These control email and push only. The bell in the header always shows everything, and only muting a group quiets it.";

export const PUSH_NOTE = "Push also needs this device to allow notifications in your browser.";

// Short: these are read in the space beside the switches, which is one column
// wide on a phone, and the Save press is directly under them.
export const UNSAVED_NOTE = "Unsaved changes";

export const SAVED_NOTE = "Saved";

export const RESET_NOTE = "Back to the defaults";

export const RESET_QUESTION = "Put everything back to the defaults? Your choices here are lost.";
