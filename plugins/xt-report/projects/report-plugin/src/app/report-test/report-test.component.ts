import { Component, OnInit, inject, signal } from '@angular/core';
import {
  ReportAggregateOperation,
  ReportDatePart,
  ReportDefinition,
  ReportGraphType,
  ReportSortDirection,
  XtRenderComponent,
  XtResolverService,
} from 'xt-components';
import { XtMemoryStoreProvider, XtStoreManagerService } from 'xt-store';

type Sale = {
  _id?: string;
  product: string;
  category: string;
  amount: number;
  region: string;
  date: string;
};

const SAMPLE_SALES: Sale[] = [
  { _id: '1', product: 'Keyboard', category: 'Hardware', amount: 120, region: 'EU', date: '2026-01-12' },
  { _id: '2', product: 'Mouse', category: 'Hardware', amount: 45, region: 'EU', date: '2026-01-25' },
  { _id: '3', product: 'Monitor', category: 'Hardware', amount: 350, region: 'US', date: '2026-02-03' },
  { _id: '4', product: 'Support', category: 'Services', amount: 200, region: 'US', date: '2026-02-18' },
  { _id: '5', product: 'Training', category: 'Services', amount: 500, region: 'EU', date: '2026-03-09' },
];

const TABLE_COLUMNS = [
  { field: 'date', label: 'Date' },
  { field: 'product', label: 'Product' },
  { field: 'category', label: 'Category' },
  { field: 'amount', label: 'Amount' },
  { field: 'region', label: 'Region' },
] as const;

type ReportKind = 'dashboard' | 'graph' | 'by-month' | 'list' | 'table' | 'grouped-table';

@Component({
  selector: 'app-report-test',
  imports: [XtRenderComponent],
  templateUrl: './report-test.component.html',
  styleUrl: './report-test.component.css',
})
export class ReportTestComponent implements OnInit {
  protected readonly storeMgr = inject(XtStoreManagerService);
  protected readonly resolver = inject(XtResolverService);

  readonly chartTypes: ReportGraphType[] = ['bar', 'line', 'pie', 'donut', 'area', 'scatter'];
  readonly selectedChartType = signal<ReportGraphType>('bar');
  readonly selectedReport = signal<ReportKind>('dashboard');

  readonly report = signal<ReportDefinition<Sale>>(this.buildReport('dashboard'));

  ngOnInit(): void {
    const provider = new XtMemoryStoreProvider<any>();
    // Register the provider and seed data synchronously before child report
    // components run their effects (StoreSupport reads the global manager).
    this.storeMgr.setDefaultStoreProvider(provider);
    for (const sale of SAMPLE_SALES) {
      void provider.storeEntity('sales', sale);
    }
  }

  selectChartType(type: ReportGraphType): void {
    this.selectedChartType.set(type);
    const kind = this.selectedReport();
    this.useReport(kind === 'list' || kind === 'table' || kind === 'grouped-table' ? 'graph' : kind);
  }

  useReport(kind: ReportKind): void {
    this.selectedReport.set(kind);
    this.report.set(this.buildReport(kind));
  }

  private buildReport(kind: ReportKind): ReportDefinition<Sale> {
    const base = {
      id: `sales-${kind}`,
      source: { entity: 'sales' },
    };
    const chartType = this.selectedChartType();
    const chartColors = ['#0ea5e9', '#f97316', '#10b981', '#e11d48', '#8b5cf6', '#14b8a6'];

    if (kind === 'dashboard') {
      return {
        ...base,
        title: 'Sales dashboard',
        sections: [
          {
            title: `Sales by category (${chartType} chart)`,
            sortBy: [{ field: 'category', direction: ReportSortDirection.Ascending }],
            groupBy: {
              field: 'category',
              aggregates: [
                { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
                { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
              ],
            },
            display: {
              kind: 'graph',
              type: chartType,
              xField: 'category',
              yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
              xLabel: 'Category',
              yLabel: 'Amount',
              colors: chartColors,
            },
          },
          {
            title: `Sales by month (${chartType} chart)`,
            sortBy: [
              { field: 'date', datePart: ReportDatePart.Month, direction: ReportSortDirection.Ascending },
            ],
            groupBy: {
              field: 'date',
              datePart: ReportDatePart.Month,
              aggregates: [
                { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
              ],
            },
            display: {
              kind: 'graph',
              type: chartType,
              xField: 'date',
              yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
              xLabel: 'Month',
              yLabel: 'Amount',
              colors: chartColors,
            },
          },
          {
            title: 'Sales detail (table)',
            display: {
              kind: 'table',
              columns: [...TABLE_COLUMNS],
            },
          },
        ],
      };
    }

    if (kind === 'graph') {
      return {
        ...base,
        title: `Sales by category (${chartType} chart)`,
        sortBy: [{ field: 'category', direction: ReportSortDirection.Ascending }],
        groupBy: {
          field: 'category',
          aggregates: [
            { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
            { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
          ],
        },
        display: {
          kind: 'graph',
          type: chartType,
          xField: 'category',
          yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
          xLabel: 'Category',
          yLabel: 'Amount',
          colors: chartColors,
        },
      };
    }

    if (kind === 'by-month') {
      return {
        ...base,
        title: `Sales by month (${chartType} chart)`,
        sortBy: [
          { field: 'date', datePart: ReportDatePart.Month, direction: ReportSortDirection.Ascending },
        ],
        groupBy: {
          field: 'date',
          datePart: ReportDatePart.Month,
          aggregates: [
            { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
            { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
          ],
        },
        display: {
          kind: 'graph',
          type: chartType,
          xField: 'date',
          yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
          xLabel: 'Month',
          yLabel: 'Amount',
          colors: chartColors,
        },
      };
    }

    if (kind === 'list') {
      return {
        ...base,
        title: 'Sales list',
        sortBy: [{ field: 'amount', direction: ReportSortDirection.Descending }],
        display: {
          kind: 'list',
          titleField: 'product',
          fields: [...TABLE_COLUMNS],
        },
      };
    }

    const tableDisplay = {
      kind: 'table' as const,
      columns: [...TABLE_COLUMNS],
    };

    if (kind === 'grouped-table') {
      return {
        ...base,
        title: 'Sales grouped by category',
        sortBy: [
          { field: 'category', direction: ReportSortDirection.Ascending },
          { field: 'date', datePart: ReportDatePart.Day, direction: ReportSortDirection.Descending },
        ],
        groupBy: {
          field: 'category',
          headerRows: true,
          aggregates: [
            { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
            { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
          ],
        },
        display: tableDisplay,
      };
    }

    return {
      ...base,
      title: 'Sales table',
      sortBy: [{ field: 'date', datePart: ReportDatePart.Day, direction: ReportSortDirection.Descending }],
      display: tableDisplay,
    };
  }
}
