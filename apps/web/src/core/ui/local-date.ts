/** An ISO day (`YYYY-MM-DD`) as a `Date` at local noon, so no clock change can move the day. */
export function toLocalDate(isoDate: string): Date {
  return new Date(`${isoDate}T12:00:00`);
}
