import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { ReportDatePart, ReportFieldPart } from 'xt-components';
import { fieldPartOf, reportDateBucket, reportFieldPart } from './field-part';

describe('reportFieldPart', () => {
  it('formats year, month and day in UTC', () => {
    expect(reportFieldPart('2026-03-09T23:30:00Z', ReportFieldPart.Year)).toBe('2026');
    expect(reportFieldPart('2026-03-09T23:30:00Z', ReportFieldPart.Month)).toBe('2026-03');
    expect(reportFieldPart('2026-03-09T23:30:00Z', ReportFieldPart.Day)).toBe('2026-03-09');
  });

  it('computes ISO week including week-numbering year boundaries', () => {
    expect(reportFieldPart('2026-03-15', ReportFieldPart.Week)).toBe('2026-W11');
    expect(reportFieldPart('2026-12-31', ReportFieldPart.Week)).toBe('2026-W53');
    expect(reportFieldPart('2027-01-01', ReportFieldPart.Week)).toBe('2026-W53');
  });

  it('handles Date objects, nullish and invalid values', () => {
    expect(reportFieldPart(new Date(Date.UTC(2025, 0, 5)), ReportFieldPart.Day)).toBe('2025-01-05');
    expect(reportFieldPart(null, ReportFieldPart.Month)).toBe('');
    expect(reportFieldPart('', ReportFieldPart.Month)).toBe('');
    expect(reportFieldPart('not-a-date', ReportFieldPart.Month)).toBe('not-a-date');
  });

  it('keeps legacy datePart as a compatible alias', () => {
    expect(ReportDatePart).toBe(ReportFieldPart);
    expect(reportDateBucket).toBe(reportFieldPart);
    expect(fieldPartOf({ datePart: ReportDatePart.Year })).toBe(ReportFieldPart.Year);
    expect(fieldPartOf({ fieldPart: ReportFieldPart.Month, datePart: ReportDatePart.Year })).toBe(
      ReportFieldPart.Month,
    );
  });
});
