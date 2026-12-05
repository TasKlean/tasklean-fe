/**
 * Painting a theme from the browser. `data-theme` sits on <html>, above every
 * route, where neither a Server Action's re-render nor an RSC payload can reach
 * it, so the one way to correct the scheme without a reload is to write it here.
 */

import type { Theme } from "@/lib/preferences/preferences.types";
import { themeAttribute } from "@/lib/preferences/theme-attribute/theme-attribute";

/** Paints a theme at once, the way the next server render would. */
export function paintTheme(theme: Theme): void {
  const attribute = themeAttribute(theme);
  if (attribute) {
    document.documentElement.dataset.theme = attribute;
  } else {
    delete document.documentElement.dataset.theme;
  }
}
