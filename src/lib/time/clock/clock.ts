/**
 * A time of day as the wire writes it, narrowed to the `HH:mm` our pickers
 * hold.
 *
 * Nothing pins whether a `LocalTime` arrives as `22:00` or `22:00:00`, and a
 * picker matches on the string, so the one carrying seconds would silently
 * find no row. The ranges are checked as well as the shape, this value
 * reaching both a formatter and `instantOn`.
 */

// Hours and minutes, with seconds only where the serialiser had any to print.
const CLOCK = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

/**
 * Narrows a wire time of day to the clock a picker offers.
 *
 * @param value The time as the API answered with it, if it sent one.
 * @returns `HH:mm`, or null for anything that is not a time of day, which a
 * caller reads as nobody having chosen one.
 */
export function clockTime(value: string | null | undefined): string | null {
  const match = value ? CLOCK.exec(value) : null;

  return match ? `${match[1]}:${match[2]}` : null;
}
