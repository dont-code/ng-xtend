import '@angular/compiler';
import { describe, expect, it } from 'vitest';
import { AbstractTypeHandler, SpecialFields, xtTypeManager } from 'xt-type';
import {
  ReportAggregateOperation,
  ReportFieldPart,
  ReportGroupBy,
  ReportSortDirection,
} from 'xt-components';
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
    // Simple types also get a context so xt-render-sub can delegate to the
    // registered primitive/date renderers.
    expect(viewer.cellContext(120)?.displayValue()).toBe(120);
    expect(viewer.cellContext(null)).toBeUndefined();
    expect(viewer.cellContext(null, 'test-money-amount')).toBeUndefined();
    expect(viewer.cellContext(undefined, 'test-money-amount')).toBeUndefined();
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

describe('ReportViewerComponent fieldPart grouping', () => {
  const DATE_ROWS = [
    { Quand: '2026-01-12T10:00:00Z', Montant: 100, Qui: 'Alice' },
    { Quand: '2026-01-25T10:00:00Z', Montant: 45, Qui: 'Bob' },
    { Quand: '2027-03-09T10:00:00Z', Montant: 200, Qui: 'Carol' },
  ];

  it('displays the in-line part value (e.g. year) in grouped rows instead of the full date', () => {
    const groupBy: ReportGroupBy = {
      field: 'Quand',
      fieldPart: ReportFieldPart.Year,
      aggregates: [{ field: 'Montant', operation: ReportAggregateOperation.Sum, label: 'Total' }],
    };
    const result = viewer.prepareRows(
      DATE_ROWS,
      [],
      [],
      [{ field: 'Quand', fieldPart: ReportFieldPart.Year, direction: ReportSortDirection.Ascending }],
      groupBy,
    );
    expect(result.map((row: any) => row.__label)).toEqual(['2026', '2027']);
    expect(result.map((row: any) => row.Quand)).toEqual(['2026', '2027']);
    expect(result.map((row: any) => row['Sum:Montant'])).toEqual([145, 200]);
  });

  it('accepts legacy datePart and plain string column names', () => {
    const groupBy: ReportGroupBy = {
      field: 'Quand',
      datePart: ReportFieldPart.Month,
      aggregates: [{ field: 'Montant', operation: ReportAggregateOperation.Count, label: 'Count' }],
    };
    const result = viewer.prepareRows(DATE_ROWS, [], [], [], groupBy);
    expect(result.map((row: any) => row.__label)).toEqual(['2026-01', '2027-03']);

    const columns = viewer.columnsFor(
      { kind: 'table', columns: ['Montant', 'Quand'] },
      DATE_ROWS,
    );
    expect(columns).toEqual([
      { field: 'Montant', label: 'Montant', format: undefined, type: undefined, fieldPart: undefined },
      { field: 'Quand', label: 'Quand', format: undefined, type: undefined, fieldPart: undefined },
    ]);
  });

  it('supports the array-shaped groupBy and string columns from JSON project configs', () => {
    const groupBy: any = [
      {
        field: 'Quand',
        fieldPart: ReportFieldPart.Year,
        headerRows: true,
        aggregates: [
          { field: 'Montant', operation: 'Sum' },
          { field: 'Montant', operation: 'count' },
        ],
      },
    ];
    const rows = viewer.prepareRows(
      DATE_ROWS,
      [],
      [],
      [{ field: 'Quand', fieldPart: ReportFieldPart.Year }],
      groupBy,
    );
    const columns = viewer.columnsFor(
      { kind: 'table', columns: ['Montant', 'Qui', 'Quand'] },
      rows,
      undefined,
      viewer.groupSpecs(groupBy),
      true,
    );
    const quandColumn = columns.find((c: any) => c.field === 'Quand');
    expect(quandColumn.fieldPart).toBeUndefined();
    expect(rows[0]).toMatchObject({
      __groupHeader: true,
      __label: '2026',
      'Sum:Montant': 145,
      'Count:Montant': 2,
      __summary: 'Sum of Montant: 145 · Count of Montant: 2',
    });
    // Group headers use the year part, detail rows keep the real date.
    expect(viewer.columnDisplayValue(rows[1], quandColumn)).toBe('2026-01-12T10:00:00Z');
    expect(viewer.columnDisplayValue(rows[4], quandColumn)).toBe('2027-03-09T10:00:00Z');
  });

  it('appends group and aggregate columns for summary tables with plain string columns', () => {
    const groupBy: any = {
      field: 'Quand',
      fieldPart: ReportFieldPart.Year,
      aggregates: [{ field: 'Montant', operation: ReportAggregateOperation.Sum }],
    };
    const rows = viewer.prepareRows(DATE_ROWS, [], [], [], groupBy);
    const specs = viewer.groupSpecs(groupBy);
    const columns = viewer.columnsFor(
      { kind: 'table', columns: ['Montant', 'Qui', 'Quand'] },
      rows,
      undefined,
      specs,
      false,
    );
    expect(columns.map((c: any) => [c.field, c.fieldPart ?? null])).toEqual([
      ['Montant', null],
      ['Qui', null],
      ['Quand', null],
      ['Sum of Montant', null],
    ]);
    // Summary rows already carry the year bucket in the grouped field.
    expect(viewer.columnDisplayValue(rows[0], columns[2])).toBe('2026');
    expect(viewer.columnDisplayValue(rows[0], columns[3])).toBe(145);
  });

  it('shows the real date in detail rows of a grouped table with headerRows', () => {
    const groupBy: ReportGroupBy = {
      field: 'Quand',
      fieldPart: ReportFieldPart.Year,
      headerRows: true,
      aggregates: [{ field: 'Montant', operation: ReportAggregateOperation.Sum }],
    };
    const rows = viewer.prepareRows(
      DATE_ROWS,
      [],
      [],
      [{ field: 'Quand', fieldPart: ReportFieldPart.Year }],
      groupBy,
    );
    const specs = viewer.groupSpecs(groupBy);
    const columns = viewer.columnsFor(
      { kind: 'table', columns: [{ field: 'Montant' }, { field: 'Qui' }, { field: 'Quand' }] },
      rows,
      undefined,
      specs,
      true,
    );
    const quand = columns.find((c: any) => c.field === 'Quand');
    expect(quand.fieldPart).toBeUndefined();
    expect(rows.map((r: any) => r.__groupHeader === true)).toEqual([true, false, false, true, false]);
    expect(rows[0].__label).toBe('2026');
    expect(viewer.columnDisplayValue(rows[1], quand)).toBe('2026-01-12T10:00:00Z');
    expect(viewer.columnDisplayValue(rows[4], quand)).toBe('2027-03-09T10:00:00Z');
    expect(rows[0].__summaryItems[0].value).toBe(145);
  });

  it('still honors an explicit fieldPart on a display column', () => {
    const column = { field: 'Quand', label: 'Année', fieldPart: ReportFieldPart.Year };
    expect(viewer.columnDisplayValue(DATE_ROWS[0], column)).toBe('2026');
    expect(viewer.columnCellContext(DATE_ROWS[0], column)?.displayValue()).toBe('2026');
  });

  it('renders complex summary aggregates via xt-render-sub in summary tables', () => {
    const money = (amount: number) => ({ amount, currency: 'EUR' });
    const rows = viewer.prepareRows(
      [{ category: 'Hardware', amount: money(120) }, { category: 'Hardware', amount: money(45) }],
      [],
      [],
      [],
      {
        field: 'category',
        aggregates: [{ field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' }],
      },
    );
    const column = { field: 'Total', label: 'Total', type: 'test-money-amount' };
    expect(rows[0].Total).toBe(165);
    expect(viewer.columnDisplayValue(rows[0], column)).toBe('165 EUR');
    expect(viewer.columnCellContext(rows[0], column)?.valueType).toBe('test-money-amount');
  });
});
