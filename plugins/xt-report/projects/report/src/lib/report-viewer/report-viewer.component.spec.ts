import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { AbstractTypeHandler, SpecialFields, xtTypeManager } from 'xt-type';
import { ReportAggregateOperation, ReportGroupBy, ReportSortDirection } from 'xt-components';
import { ReportViewerComponent } from './report-viewer.component';

class TestMoneyAmountHandler extends AbstractTypeHandler<any> {
  constructor() {
    super(new SpecialFields<any>().setNumericValueField('amount'));
  }
  override createNew(): any {
    return { amount: 0, currency: 'EUR' };
  }
  override numberToCalculate(value: any): number | undefined {
    return value?.amount;
  }
  override stringToDisplay(value: any): string {
    return `${value?.amount} ${value?.currency}`;
  }
}

xtTypeManager().addRootType(
  'test-money-amount',
  { numericField: 'amount', children: { amount: 'number', currency: 'string' } },
  new TestMoneyAmountHandler(),
);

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

describe('ReportViewerComponent chart colors', () => {
  it('uses the built-in pastel palette by default', () => {
    const data = viewer.buildChartData(
      { kind: 'graph', type: 'bar', xField: 'category', yFields: [{ field: 'amount', label: 'Total' }] },
      [{ category: 'Hardware', amount: 165 }, { category: 'Services', amount: 500 }],
    );
    expect(data.datasets[0].backgroundColor).toBe('#93B5E1');
    expect(data.datasets[0].borderColor).toBe('#93B5E1');
  });

  it('applies configured chart palette and per-series color overrides', () => {
    const data = viewer.buildChartData(
      {
        kind: 'graph',
        type: 'line',
        xField: 'date',
        colors: ['#111111', '#222222'],
        yFields: [
          { field: 'amount', label: 'Total' },
          { field: 'count', label: 'Count', color: '#ff0000' },
        ],
      },
      [{ date: '2026-01', amount: 100, count: 2 }],
    );
    expect(data.datasets[0].borderColor).toBe('#111111');
    expect(data.datasets[1].borderColor).toBe('#ff0000');
  });

  it('uses palette per slice for pie charts and honors explicit slice colors', () => {
    const data = viewer.buildChartData(
      {
        kind: 'graph',
        type: 'pie',
        xField: 'category',
        colors: ['#aa0000', '#00aa00', '#0000aa'],
        yFields: [{ field: 'amount', label: 'Total' }],
      },
      [{ category: 'A', amount: 1 }, { category: 'B', amount: 2 }, { category: 'C', amount: 3 }],
    );
    expect(data.datasets[0].backgroundColor).toEqual(['#aa0000', '#00aa00', '#0000aa']);

    const custom = viewer.buildChartData(
      {
        kind: 'graph',
        type: 'pie',
        xField: 'category',
        yFields: [{ field: 'amount', label: 'Total', colors: ['#123456', '#654321'] }],
      },
      [{ category: 'A', amount: 1 }, { category: 'B', amount: 2 }, { category: 'C', amount: 3 }],
    );
    expect(custom.datasets[0].backgroundColor).toEqual(['#123456', '#654321', '#123456']);
  });
});

describe('ReportViewerComponent complex xt-type values', () => {
  const money = (amount: number, currency = 'EUR') => ({ amount, currency });
  const COMPLEX_ROWS = [
    { product: 'Keyboard', category: 'Hardware', amount: money(120) },
    { product: 'Mouse', category: 'Hardware', amount: money(45) },
    { product: 'Training', category: 'Services', amount: money(500) },
  ];

  it('groups complex values by AbstractTypeHandler.numberToCalculate', () => {
    const groupBy: ReportGroupBy = {
      field: 'amount',
      aggregates: [
        { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
        { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
      ],
    };
    const result = viewer.prepareRows(
      COMPLEX_ROWS,
      [],
      [],
      [{ field: 'amount', direction: ReportSortDirection.Ascending }],
      groupBy,
    );
    expect(result).toHaveLength(3);
    expect(result.map((row: any) => row.__groupKey)).toEqual(['45', '120', '500']);
    expect(result.map((row: any) => row.__label)).toEqual(['45 EUR', '120 EUR', '500 EUR']);
    expect(result[0].Total).toBe(45);
    expect(result[2].Total).toBe(500);
  });

  it('aggregates complex numeric fields', () => {
    const groupBy: ReportGroupBy = {
      field: 'category',
      aggregates: [
        { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
        { field: 'amount', operation: ReportAggregateOperation.Average, label: 'Average' },
        { field: 'amount', operation: ReportAggregateOperation.Minimum, label: 'Min' },
        { field: 'amount', operation: ReportAggregateOperation.Maximum, label: 'Max' },
      ],
    };
    const result = viewer.prepareRows(COMPLEX_ROWS, [], [], [], groupBy);
    expect(result[0]).toMatchObject({
      Total: 165,
      Average: 82.5,
      Min: 45,
      Max: 120,
    });
  });

  it('filters and sorts complex numeric fields', () => {
    const filtered = viewer.prepareRows(
      COMPLEX_ROWS,
      [],
      [{ field: 'amount', operator: '>', value: money(100) }],
      [{ field: 'amount', direction: ReportSortDirection.Descending }],
    );
    expect(filtered.map((row: any) => row.product)).toEqual(['Training', 'Keyboard']);
  });

  it('builds an xt-render-sub context with the resolved type for complex cells', () => {
    const value = money(120);
    const ctx = viewer.cellContext(value);
    expect(ctx?.valueType).toBe('test-money-amount');
    expect(ctx?.displayValue()).toEqual(value);
    expect(ctx?.displayMode).toBe('INLINE_VIEW');
    expect(viewer.cellContext(120)).toBeUndefined();
    expect(viewer.cellContext(value, 'test-money-amount')?.valueType).toBe('test-money-amount');
  });

  it('plots complex values via their numeric calculation', () => {
    const data = viewer.buildChartData(
      {
        kind: 'graph',
        type: 'bar',
        xField: 'category',
        yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total' }],
      },
      [
        { category: 'Hardware', 'Sum:amount': money(165) },
        { category: 'Services', 'Sum:amount': money(500) },
      ],
    );
    expect(data.datasets[0].data).toEqual([165, 500]);
  });
});
