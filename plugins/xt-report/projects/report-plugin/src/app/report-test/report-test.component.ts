import { Component, OnInit, inject, signal } from '@angular/core';
import {
  ReportAggregateOperation,
  ReportDatePart,
  ReportDefinition,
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

type ReportKind = 'dashboard' | 'graph' | 'list' | 'table' | 'by-month';

@Component({
  selector: 'app-report-test',
  imports: [XtRenderComponent],
  templateUrl: './report-test.component.html',
  styleUrl: './report-test.component.css',
})
export class ReportTestComponent implements OnInit {
  protected readonly storeMgr = inject(XtStoreManagerService);
  protected readonly resolver = inject(XtResolverService);

  readonly selectedReport = signal<ReportKind>('dashboard');

  readonly report = signal<ReportDefinition<Sale>>({
    id: 'sales-dashboard',
    title: 'Sales dashboard',
    source: { entity: 'sales' },
    sections: [
      {
        id: 'sales-by-category',
        title: 'Sales by category (bar chart)',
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
          type: 'bar',
          xField: 'category',
          yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
          xLabel: 'Category',
          yLabel: 'Amount',
        },
      },
      {
        id: 'sales-by-month',
        title: 'Sales by month (line chart)',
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
          type: 'line',
          xField: 'date',
          yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
          xLabel: 'Month',
          yLabel: 'Amount',
        },
      },
      {
        id: 'sales-table',
        title: 'Sales detail (table)',
        sortBy: [{ field: 'date', datePart: ReportDatePart.Day, direction: ReportSortDirection.Descending }],
        display: {
          kind: 'table',
          columns: [
            { field: 'date', label: 'Date' },
            { field: 'product', label: 'Product' },
            { field: 'category', label: 'Category' },
            { field: 'amount', label: 'Amount' },
            { field: 'region', label: 'Region' },
          ],
        },
      },
    ],
  });

  ngOnInit(): void {
    const provider = new XtMemoryStoreProvider<any>();
    // Register the provider and seed data synchronously before child report
    // components run their effects (StoreSupport reads the global manager).
    this.storeMgr.setDefaultStoreProvider(provider);
    for (const sale of SAMPLE_SALES) {
      void provider.storeEntity('sales', sale);
    }
  }

  useReport(kind: ReportKind): void {
    this.selectedReport.set(kind);
    const base = {
      id: `sales-${kind}`,
      source: { entity: 'sales' },
    };
    if (kind === 'dashboard') {
      this.report.set({
        ...base,
        title: 'Sales dashboard',
        sections: [
          {
            title: 'Sales by category (bar chart)',
            sortBy: [{ field: 'category', direction: ReportSortDirection.Ascending }],
            groupBy: {
              field: 'category',
              aggregates: [
                { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
              ],
            },
            display: {
              kind: 'graph',
              type: 'bar',
              xField: 'category',
              yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
            },
          },
          {
            title: 'Sales by month (line chart)',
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
              type: 'line',
              xField: 'date',
              yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
            },
          },
          {
            title: 'Sales detail (table)',
            display: {
              kind: 'table',
              columns: [
                { field: 'date', label: 'Date' },
                { field: 'product', label: 'Product' },
                { field: 'amount', label: 'Amount' },
              ],
            },
          },
        ],
      });
    } else if (kind === 'graph') {
      this.report.set({
        ...base,
        title: 'Sales by category',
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
          type: 'bar',
          xField: 'category',
          yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
          xLabel: 'Category',
          yLabel: 'Amount',
        },
      });
    } else if (kind === 'by-month') {
      this.report.set({
        ...base,
        title: 'Sales by month',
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
          type: 'line',
          xField: 'date',
          yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales' }],
          xLabel: 'Month',
          yLabel: 'Amount',
        },
      });
    } else if (kind === 'list') {
      this.report.set({
        ...base,
        title: 'Sales list',
        sortBy: [{ field: 'amount', direction: ReportSortDirection.Descending }],
        display: {
          kind: 'list',
          titleField: 'product',
          fields: [
            { field: 'product', label: 'Product' },
            { field: 'category', label: 'Category' },
            { field: 'amount', label: 'Amount' },
            { field: 'date', label: 'Date' },
          ],
        },
      });
    } else {
      this.report.set({
        ...base,
        title: 'Sales table',
        sortBy: [{ field: 'date', datePart: ReportDatePart.Day, direction: ReportSortDirection.Descending }],
        display: {
          kind: 'table',
          columns: [
            { field: 'date', label: 'Date' },
            { field: 'product', label: 'Product' },
            { field: 'category', label: 'Category' },
            { field: 'amount', label: 'Amount' },
            { field: 'region', label: 'Region' },
          ],
        },
      });
    }
  }
}
