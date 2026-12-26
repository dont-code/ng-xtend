import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { ReportAggregateOperation, ReportGroupBy, ReportSortDirection } from 'xt-components';
import { ReportViewerComponent } from './report-viewer.component';

const viewer = Object.create(ReportViewerComponent.prototype) as any;

const ROWS = [
  { product: 'Keyboard', category: 'Hardware', amount: 120 },
  { product: 'Mouse', category: 'Hardware', amount: 45 },
  { product: 'Training', category: 'Services', amount: 500 },
];

describe('ReportViewerComponent group header rows', () => {
  const groupBy: ReportGroupBy = {
    field: 'category',
    headerRows: true,
    aggregates: [
      { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
      { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
    ],
  };
  const sortBy = [{ field: 'category', direction: ReportSortDirection.Ascending }];

  it('emits a bold header row followed by the detail rows of each group', () => {
    const result = viewer.prepareRows(ROWS, [], [], sortBy, groupBy, undefined, true);
    expect(result).toHaveLength(5);
    expect(result[0]).toMatchObject({
      __groupHeader: true,
      __label: 'Hardware',
      __summary: 'Total: 165 · Orders: 2',
    });
    expect(result[1]).toEqual(ROWS[0]);
    expect(result[2]).toEqual(ROWS[1]);
    expect(result[3]).toMatchObject({
      __groupHeader: true,
      __label: 'Services',
      __summary: 'Total: 500 · Orders: 1',
    });
    expect(result[4]).toEqual(ROWS[2]);
  });

  it('keeps summary-only rows when headerRows is false', () => {
    const result = viewer.prepareRows(ROWS, [], [], sortBy, groupBy, undefined, false);
    expect(result).toHaveLength(2);
    expect(result[0].__groupHeader).toBeUndefined();
    expect(result[0].Total).toBe(165);
  });
});
