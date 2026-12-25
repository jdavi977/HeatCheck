/**
 * lib/dates.ts - "today" as the database sees it.
 *
 * The database decides what is due, done and overdue using the date in the user's
 * profile time zone (profiles.timezone), not the device's. Every "today" in the app
 * comes from here, so the forms and headers agree with get_today_actions even when
 * the device is set to another zone (for example while travelling).
 */

/** Today's date in `timeZone`, as YYYY-MM-DD (the format of a Postgres date and <input type="date">). */
export const todayIn = (timeZone: string) =>
  new Date().toLocaleDateString('en-CA', { timeZone });

/** Today in `timeZone` for a page header, e.g. "Monday, December 21". */
export const todayLabelIn = (timeZone: string) =>
  new Date().toLocaleDateString('en-US', {
    timeZone,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

/** Parse a YYYY-MM-DD date as a local date. Built from its parts, since new Date('YYYY-MM-DD') parses as UTC and can show the previous day. */
export const parseDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  const JS_MONTH_OFFSET = 1;
  return new Date(y, m - JS_MONTH_OFFSET, d);
};

/** A date's short month name, e.g. "May". */
export const shortMonth = (date: Date) =>
  date.toLocaleDateString('en-US', { month: 'short' });

/** A YYYY-MM-DD date for display, e.g. "May 1, 2026". */
export const formatDate = (date: string | null) => {
  if (date === null) return;
  return parseDate(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};
