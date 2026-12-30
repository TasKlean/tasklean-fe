/**
 * Zones the browser's canonical list still names by their pre-rename city.
 *
 * ICU keeps the old canonical name where IANA has moved on, so a reader looking
 * for Kyiv would find only Kiev. The map is labels only: the value stored stays
 * the name the browser gave us, which the backend accepts either way.
 */

export const ZONE_RENAMES: Record<string, string> = {
  "Africa/Asmera": "Asmara",
  "America/Buenos_Aires": "Buenos Aires",
  "America/Godthab": "Nuuk",
  "Asia/Calcutta": "Kolkata",
  "Asia/Katmandu": "Kathmandu",
  "Asia/Rangoon": "Yangon",
  "Asia/Saigon": "Ho Chi Minh City",
  "Atlantic/Faeroe": "Faroe Islands",
  "Europe/Kiev": "Kyiv",
  "Pacific/Ponape": "Pohnpei",
  "Pacific/Truk": "Chuuk",
};
