import { Component, computed, effect, OnInit, inject, signal } from '@angular/core';
import {
  ReportAggregateOperation,
  ReportFieldPart,
  ReportDefinition,
  ReportGraphType,
  ReportSortDirection,
  XtResolverService,
} from 'xt-components';
import { DcWorkflowModel, WfwRender } from 'dc-workflow';
import { XtMemoryStoreProvider, XtStoreManagerService } from 'xt-store';
import { DemoMoneyAmount } from './demo-money-amount.model';
import { DemoMoneyAmountComponent } from './demo-money-amount.component';
import { DemoMoneyAmountHandler } from './demo-money-amount-handler';
import { DemoReportConfigService } from './demo-report-config.service';

type Sale = {
  _id?: string;
  product: string;
  category: string;
  amount: DemoMoneyAmount;
  region: string;
  date: string;
};

const money = (amount: number, currency = 'EUR'): DemoMoneyAmount => ({ amount, currency });

const SAMPLE_SALES: Sale[] = [
  { _id: '1', product: 'Keyboard', category: 'Hardware', amount: money(120), region: 'EU', date: '2026-01-12' },
  { _id: '2', product: 'Mouse', category: 'Hardware', amount: money(45), region: 'EU', date: '2026-01-25' },
  { _id: '3', product: 'Monitor', category: 'Hardware', amount: money(350, 'USD'), region: 'US', date: '2026-02-03' },
  { _id: '4', product: 'Support', category: 'Services', amount: money(200), region: 'US', date: '2026-02-18' },
  { _id: '5', product: 'Training', category: 'Services', amount: money(500), region: 'EU', date: '2026-03-09' },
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
  imports: [WfwRender],
  templateUrl: './report-test.component.html',
  styleUrl: './report-test.component.css',
})
export class ReportTestComponent implements OnInit {
  protected readonly storeMgr = inject(XtStoreManagerService);
  protected readonly resolver = inject(XtResolverService);
  protected readonly demoProjectConfig = inject(DemoReportConfigService);

  readonly chartTypes: ReportGraphType[] = ['bar', 'line', 'pie', 'donut', 'area', 'scatter'];
  readonly selectedChartType = signal<ReportGraphType>('bar');
  readonly selectedReport = signal<ReportKind>('dashboard');

  readonly report = signal<ReportDefinition<Sale>>(this.buildReport('dashboard'));

  readonly workflowConfig = computed<DcWorkflowModel>(() => ({
    entity: 'sales',
    workflow: 'report',
    report: this.report().id,
  }));

  constructor() {
    effect(() => {
      // The report workflow looks up the report by its id in the project configuration.
      this.demoProjectConfig.setReport(this.report());
    });
  }

  ngOnInit(): void {
    // Register the demo plugin (component + type handler + type hierarchy) so
    // xt-render-sub can display money amounts in tables and lists.
    this.resolver.registerPlugin({
      name: 'Demo Reporting Plugin',
      components: [
        {
          componentName: 'DemoMoneyAmount',
          componentClass: DemoMoneyAmountComponent,
          typesHandled: ['demo-money-amount'],
        },
      ],
      types: {
        'demo-money-amount': {
          numericField: 'amount',
          children: { amount: 'number', currency: 'string' },
        },
        sales: {
          children: {
            product: 'string',
            category: 'string',
            amount: 'demo-money-amount',
            region: 'string',
            date: 'date',
          },
        },
      },
      typeHandlers: [
        {
          typesHandled: ['demo-money-amount'],
          handlerClass: DemoMoneyAmountHandler,
        },
      ],
    });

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
      source: { entity: 'sales', type: 'sales' },
    };
    const chartType = this.selectedChartType();
    const chartColors = ['#93B5E1', '#F4B8A4', '#A8D8B9', '#F5D89A', '#C5B4E3', '#9DD4D4'];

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
              { field: 'date', fieldPart: ReportFieldPart.Month, direction: ReportSortDirection.Ascending },
            ],
            groupBy: {
              field: 'date',
              fieldPart: ReportFieldPart.Month,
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
        sections: [
          {
            sortBy: [{ field: 'category', direction: ReportSortDirection.Ascending }],
            groupBy: {
              field: 'category',
              aggregates: [
                { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total', type: 'demo-money-amount' },
                { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
              ],
            },
            display: {
              kind: 'graph',
              type: chartType,
              xField: 'category',
              yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total sales', type: 'demo-money-amount' }],
              xLabel: 'Category',
              yLabel: 'Amount',
              colors: chartColors,
            },
          },
        ],
      };
    }

    if (kind === 'by-month') {
      return {
        ...base,
        title: `Sales by month (${chartType} chart)`,
        sections: [
          {
            sortBy: [
              { field: 'date', fieldPart: ReportFieldPart.Month, direction: ReportSortDirection.Ascending },
            ],
            groupBy: {
              field: 'date',
              fieldPart: ReportFieldPart.Month,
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
          },
        ],
      };
    }

    if (kind === 'list') {
      return {
        ...base,
        title: 'Sales list',
        sections: [
          {
            sortBy: [{ field: 'amount', direction: ReportSortDirection.Descending }],
            display: {
              kind: 'list',
              titleField: 'product',
              fields: [...TABLE_COLUMNS],
            },
          },
        ],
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
        sections: [
          {
            sortBy: [
              { field: 'category', direction: ReportSortDirection.Ascending },
              { field: 'date', fieldPart: ReportFieldPart.Day, direction: ReportSortDirection.Descending },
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
          },
        ],
      };
    }

    return {
      ...base,
      title: 'Sales table',
      sections: [
        {
          sortBy: [{ field: 'date', fieldPart: ReportFieldPart.Day, direction: ReportSortDirection.Descending }],
          display: tableDisplay,
        },
      ],
    };
  }
}
