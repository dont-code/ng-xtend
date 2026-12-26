import { ReportDatePart } from 'xt-components';

/**
 * Formats a date value into a UTC bucket for the requested granularity.
 *
 * The resulting strings are chronologically sortable (including ISO week years):
 * - Year: `2026`
 * - Month: `2026-03`
 * - Week: `2026-W12` (ISO week-numbering year and week)
 * - Day: `2026-03-15`
 *
 * Null/empty values produce an empty string; unparseable values are returned as-is.
 */
export function reportDateBucket(value: unknown, part: ReportDatePart): string {
  if (value == null || value === '') return '';
  const date = value instanceof Date ? value : new Date(value as string | number);
  if (Number.isNaN(date.getTime())) return String(value);

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  switch (part) {
    case ReportDatePart.Year:
      return String(year);
    case ReportDatePart.Month:
      return `${year}-${month}`;
    case ReportDatePart.Day:
      return `${year}-${month}-${day}`;
    case ReportDatePart.Week: {
      // ISO week: the Thursday of the week determines the week-numbering year.
      const d = new Date(Date.UTC(year, date.getUTCMonth(), date.getUTCDate()));
      const weekDay = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() + 4 - weekDay);
      const isoYear = d.getUTCFullYear();
      const yearStart = new Date(Date.UTC(isoYear, 0, 1));
      const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
      return `${isoYear}-W${String(week).padStart(2, '0')}`;
    }
    default:
      return String(value);
  }
}
