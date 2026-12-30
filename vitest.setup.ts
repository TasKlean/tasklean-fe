/**
 * Global test setup: jest-dom matchers and the MSW lifecycle.
 */

import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "@/test/msw";

let cleanup: (() => void) | undefined;

// jsdom only. A node test renders nothing, and react-dom is the expensive half
// of this file, paid once per test file.
if (typeof document !== "undefined") {
  await import("@testing-library/jest-dom/vitest");
  cleanup = (await import("@testing-library/react")).cleanup;

  // jsdom implements no ResizeObserver, and a component that measures itself
  // would throw on mount. It never fires, so a measured size stays absent.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  // jsdom implements no scrolling at all, so a list that keeps its active row
  // in view throws on the first arrow key. Where it scrolled to is the
  // browser's to check, as layout is.
  Element.prototype.scrollIntoView ??= () => {};

  // jsdom implements no modal dialog, so a lightbox throws on its first press.
  // Only `open` is tracked: the trap, the inert page and Escape are the browser's.
  HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
    this.open = true;
  };

  HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };

  // jsdom implements no pointer capture, so a drag throws on its first press.
  // Nothing is tracked: the events are dispatched at the element either way.
  Element.prototype.setPointerCapture ??= function setPointerCapture() {};
  Element.prototype.releasePointerCapture ??= function releasePointerCapture() {};
}

// Failing on unhandled requests is what stops a stray fetch from quietly
// reaching a real backend or hanging in CI.
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  // Testing Library only auto-registers this when Vitest globals are on, and
  // ours are off, so renders would otherwise stack up across tests.
  cleanup?.();
});
afterAll(() => server.close());
