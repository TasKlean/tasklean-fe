/**
 * What the service worker says to the page when it swallows a push.
 *
 * The other copy of this string is `MESSAGE_TYPE` in `public/sw.js`. The two
 * cannot import from each other, a worker being its own script, so the pair is
 * written out twice on purpose and named here so the second copy is findable.
 */

export const PUSH_MESSAGE = "tasklean:notification";
