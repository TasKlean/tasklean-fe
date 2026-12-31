/**
 * Every half hour of the day, as the wire writes them.
 *
 * The grid is the whole point: the backend takes any `LocalTime`, and the miss
 * sweep runs every 30 minutes against a 30-minute grace, so a due time off the
 * half hour still works but sits oddly between runs.
 */

export const HALF_HOURS: readonly string[] = Array.from({ length: 48 }, (_, slot) => {
  const hour = String(Math.floor(slot / 2)).padStart(2, "0");

  return `${hour}:${slot % 2 ? "30" : "00"}`;
});

/** Whether a value is one of the times the picker offers. */
export function isHalfHour(value: unknown): value is string {
  return typeof value === "string" && HALF_HOURS.includes(value);
}
