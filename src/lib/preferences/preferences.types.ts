/**
 * The `/api/user-settings` contract: the values the backend stores, the types
 * they derive, and the defaults it answers with before anything is saved. No
 * `server-only` here, because the forms and their schemas read the lists too.
 */

// Enum names, not display values. The order is the order the picker offers.
export const THEMES = ["SYSTEM", "DARK", "LIGHT"] as const;

// ISO 639-1, uppercased. Lowercase one to get the BCP-47 tag.
export const LOCALES = ["EN", "DE", "SL"] as const;

export type Theme = (typeof THEMES)[number];

export type AppLocale = (typeof LOCALES)[number];

export type Preferences = {
  theme: Theme;
  locale: AppLocale;
  // The clock this account reads timestamps in. Absent means none is recorded,
  // which a notification answers with the group's zone instead.
  timeZone?: string;
  // Whether `timeZone` was chosen. False means it is merely the last zone this
  // account was seen on, which the probe keeps current, so neither field says
  // anything on its own.
  tzDeviceFixed: boolean;
};

// Nothing is marked `required` in openapi.json and the first two are enums, so
// a response is narrowed rather than trusted.
export type PreferencesResponse = {
  theme?: string;
  locale?: string;
  timeZone?: string;
  tzDeviceFixed?: boolean;
};

/** Mirrors the backend's own defaults, which a read falls back to. */
export const DEFAULT_PREFERENCES: Preferences = {
  theme: "SYSTEM",
  locale: "EN",
  tzDeviceFixed: false,
};

/** Narrows an unrecognised theme to the default rather than trusting it. */
export function asTheme(value: unknown): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : DEFAULT_PREFERENCES.theme;
}

/** Narrows an unrecognised locale to the default rather than trusting it. */
export function asLocale(value: unknown): AppLocale {
  return LOCALES.includes(value as AppLocale) ? (value as AppLocale) : DEFAULT_PREFERENCES.locale;
}
