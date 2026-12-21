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
