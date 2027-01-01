/**
 * What a placeholder is painted in, wherever one stands in for content still
 * being read. One place, so no two of them drift apart or forget the
 * reduced-motion gate.
 */

// `bg-muted` is the fill a field wears, which reads as a shape waiting to be
// filled rather than as content of its own. Movement is opt-out, as ever.
const FILL = "bg-muted motion-safe:animate-pulse";

// Stated per shape rather than composed onto `FILL`: two radius utilities in one
// class list resolve by Tailwind's output order, and the list has no say.
export const BLOCK = `${FILL} rounded-md`;
export const PILL = `${FILL} rounded-full`;
