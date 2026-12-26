import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { ReportDatePart } from 'xt-components';
import { reportDateBucket } from './date-bucket';

describe('reportDateBucket', () => {
  it('formats year, month and day in UTC', () => {
    expect(reportDateBucket('2026-03-09T23:30:00Z', ReportDatePart.Year)).toBe('2026');
    expect(reportDateBucket('2026-03-09T23:30:00Z', ReportDatePart.Month)).toBe('2026-03');
    expect(reportDateBucket('2026-03-09T23:30:00Z', ReportDatePart.Day)).toBe('2026-03-09');
  });

  it('computes ISO week including week-numbering year boundaries', () => {
    expect(reportDateBucket('2026-03-15', ReportDatePart.Week)).toBe('2026-W11');
    expect(reportDateBucket('2026-12-31', ReportDatePart.Week)).toBe('2026-W53');
    expect(reportDateBucket('2027-01-01', ReportDatePart.Week)).toBe('2026-W53');
  });

  it('handles Date objects, nullish and invalid values', () => {
    expect(reportDateBucket(new Date(Date.UTC(2025, 0, 5)), ReportDatePart.Day)).toBe('2025-01-05');
    expect(reportDateBucket(null, ReportDatePart.Month)).toBe('');
    expect(reportDateBucket('', ReportDatePart.Month)).toBe('');
    expect(reportDateBucket('not-a-date', ReportDatePart.Month)).toBe('not-a-date');
  });
});
