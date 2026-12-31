import { ReportFieldPart } from 'xt-components';

/** Configuration object that may specify a field part (or legacy datePart). */
export type WithFieldPart = {
  fieldPart?: ReportFieldPart;
  /** @deprecated Use `fieldPart` instead. */
  datePart?: ReportFieldPart;
};

/** Resolves the configured field part, accepting the legacy `datePart` name. */
export function fieldPartOf(config?: WithFieldPart): ReportFieldPart | undefined {
  return config?.fieldPart ?? config?.datePart;
}

/**
 * Formats a value into the bucket for the requested field part.
 *
 * Date parts are formatted in UTC and are chronologically sortable as strings:
 * - Year: `2026`
 * - Month: `2026-03`
 * - Week: `2026-W12` (ISO week-numbering year and week)
 * - Day: `2026-03-15`
 *
 * Null/empty values produce an empty string; unparseable values are returned as-is.
 */
export function reportFieldPart(value: unknown, part: ReportFieldPart): string {
  if (value == null || value === '') return '';
  const date = value instanceof Date ? value : new Date(value as string | number);
  if (Number.isNaN(date.getTime())) return String(value);

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  switch (part) {
    case ReportFieldPart.Year:
      return String(year);
    case ReportFieldPart.Month:
      return `${year}-${month}`;
    case ReportFieldPart.Day:
      return `${year}-${month}-${day}`;
    case ReportFieldPart.Week: {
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

/** @deprecated Use `reportFieldPart` instead. */
export const reportDateBucket = reportFieldPart;
