import '@angular/compiler';
import { Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { of } from 'rxjs';
import { AbstractTypeHandler, SpecialFields, xtTypeManager } from 'xt-type';
import {
  DC_PROJECT_CONFIGURATION,
  DcWorkflowModel,
  WfwResolverService,
} from 'dc-workflow';
import {
  ReportDefinition,
  ReportFieldPart,
  ReportSortDirection,
  XtPluginRegistry,
  StoreSupport,
  XtBaseContext,
  XtResolverService,
  XtSimpleComponent,
} from 'xt-components';
import { registerReportPlugin } from '../register';
import { ReportViewerComponent } from '../report-viewer/report-viewer.component';
import { REPORT_WORKFLOW_TYPE, ReportWorkflowComponent } from './report-workflow.component';

class MoneyHandler extends AbstractTypeHandler<any> {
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
xtTypeManager().addRootType('wf-money', { numericField: 'amount' }, new MoneyHandler());

@Component({
  selector: 'xt-wf-money',
  template: `{{ displayValue()?.amount }}`,
})
class WfMoneyCellComponent extends XtSimpleComponent<any> {}

@Component({
  selector: 'xt-wf-primitive',
  template: `{{ displayValue() }}`,
})
class WfPrimitiveCellComponent extends XtSimpleComponent<any> {}

const ROWS = [
  { product: 'Keyboard', amount: { amount: 120, currency: 'EUR' } },
  { product: 'Mouse', amount: { amount: 45, currency: 'EUR' } },
];

const REPORT: ReportDefinition<any> = {
  id: 'sales-report',
  title: 'Sales',
  source: { entity: 'sales', type: 'wf-money' },
  sections: [
    {
      display: {
        kind: 'table',
        columns: [{ field: 'product', label: 'Product' }, { field: 'amount', label: 'Amount' }],
      },
    },
  ],
};

function registerPrimitiveCells(resolver: XtResolverService) {
  resolver.registerPlugin({
    name: 'Test Primitive Plugin',
    components: [
      {
        componentName: 'WfPrimitiveCell',
        componentClass: WfPrimitiveCellComponent,
        typesHandled: [
          XtPluginRegistry.ANY_PRIMITIVE_TYPE,
          'string', 'number', 'boolean', 'date', 'time', 'date-time',
        ],
      },
    ],
  });
}

function configure(resolver: XtResolverService) {
  registerReportPlugin(resolver);
  registerPrimitiveCells(resolver);
  resolver.registerPlugin({
    name: 'Test Money Plugin',
    components: [
      { componentName: 'WfMoneyCell', componentClass: WfMoneyCellComponent, typesHandled: ['wf-money'] },
    ],
  });
  const provider = {
    searchEntities: () => of(ROWS),
  };
  StoreSupport.setTestStoreManager({
    getProviderSafe: () => provider,
    getDefaultProviderSafe: () => provider,
    newStoreCriteria: (name: any, value: any, operator: any) => ({ name, value, operator }),
  } as any);
}

describe('Report workflow', () => {
  it('is resolved for workflow type "report"', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const resolver = TestBed.inject(XtResolverService);
    registerReportPlugin(resolver);
    const config: DcWorkflowModel = { entity: 'sales', workflow: REPORT_WORKFLOW_TYPE };
    const found = TestBed.inject(WfwResolverService).findBestWorkflow(config);
    expect(found?.componentClass).toBe(ReportWorkflowComponent);
  });

  it('reads an inline report definition from the workflow config and loads raw rows into the viewer context', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    configure(TestBed.inject(XtResolverService));

    const fixture = TestBed.createComponent(ReportWorkflowComponent);
    fixture.componentRef.setInput('config', { entity: 'sales', workflow: 'report', report: REPORT });
    await fixture.whenStable();

    const workflow = fixture.componentInstance;
    expect(workflow.definition()).toEqual(REPORT);
    expect(workflow.viewerContext.valueType).toBe('report');
    expect(workflow.viewerContext.value()).toEqual(ROWS);
    expect(workflow.error()).toBeUndefined();
  });

  it('resolves a report by id from the project configuration array', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DC_PROJECT_CONFIGURATION, useValue: () => ({ reports: [REPORT] }) },
      ],
    });
    configure(TestBed.inject(XtResolverService));

    const fixture = TestBed.createComponent(ReportWorkflowComponent);
    fixture.componentRef.setInput('config', {
      entity: 'sales',
      workflow: 'report',
      report: 'sales-report',
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.definition()).toEqual(REPORT);
    expect(fixture.componentInstance.viewerContext.value()).toEqual(ROWS);
  });

  it('falls back to a report whose id matches the entity when none is named', async () => {
    const entityReport: ReportDefinition<any> = { ...REPORT, id: 'sales' };
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DC_PROJECT_CONFIGURATION, useValue: () => ({ reports: [entityReport] }) },
      ],
    });
    configure(TestBed.inject(XtResolverService));

    const fixture = TestBed.createComponent(ReportWorkflowComponent);
    fixture.componentRef.setInput('config', { entity: 'sales', workflow: 'report' });
    await fixture.whenStable();

    expect(fixture.componentInstance.definition()).toEqual(entityReport);
  });

  it('leaves the definition undefined when no report matches the given id', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DC_PROJECT_CONFIGURATION, useValue: () => ({ reports: [REPORT] }) },
      ],
    });
    configure(TestBed.inject(XtResolverService));

    const fixture = TestBed.createComponent(ReportWorkflowComponent);
    fixture.componentRef.setInput('config', {
      entity: 'sales',
      workflow: 'report',
      report: 'missing-report',
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.definition()).toBeUndefined();
    expect(fixture.nativeElement.textContent).toContain('No report configuration found');
  });
});

describe('ReportViewerComponent data input', () => {
  it('renders raw rows from the context value field without a store manager', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    registerPrimitiveCells(TestBed.inject(XtResolverService));
    const ctx = new XtBaseContext<any>('FULL_VIEW');
    ctx.setDisplayValue(ROWS, 'report');

    const fixture = TestBed.createComponent(ReportViewerComponent);
    fixture.componentRef.setInput('context', ctx);
    fixture.componentRef.setInput('reportInput', REPORT);
    await fixture.whenStable();

    const viewer = fixture.componentInstance;
    expect(viewer.rawRows()).toEqual(ROWS);
    expect(viewer.sections()[0].rows).toHaveLength(2);
    expect(viewer.sections()[0].columns.map((c) => c.field)).toEqual(['product', 'amount']);
  });

  it('accepts a report definition and rows together in the context value', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const ctx = new XtBaseContext<any>('FULL_VIEW');
    ctx.setDisplayValue({ report: REPORT, rows: ROWS }, 'report');

    const fixture = TestBed.createComponent(ReportViewerComponent);
    fixture.componentRef.setInput('context', ctx);
    const viewer = fixture.componentInstance;
    expect(viewer.rawRows()).toEqual(ROWS);
    expect(viewer.title()).toBe('Sales');
  });

  it('resolves every section in sections, inheriting report-level defaults', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    registerPrimitiveCells(TestBed.inject(XtResolverService));

    const multiSection: ReportDefinition<any> = {
      id: 'sales-multi',
      title: 'Sales multi',
      source: { entity: 'sales' },
      sortBy: [{ field: 'product', direction: ReportSortDirection.Ascending }],
      sections: [
        { title: 'All products', display: { kind: 'table', columns: ['product'] } },
        {
          title: 'Mouse only',
          filters: [{ field: 'product', operator: '=', value: 'Mouse' }],
          display: { kind: 'list', fields: ['product'] },
        },
      ],
    };
    const fixture = TestBed.createComponent(ReportViewerComponent);
    fixture.componentRef.setInput('reportInput', multiSection);
    fixture.componentRef.setInput('rowsInput', [
      { product: 'Keyboard', amount: 120 },
      { product: 'Mouse', amount: 45 },
    ]);
    await fixture.whenStable();

    const sections = fixture.componentInstance.sections();
    expect(sections).toHaveLength(2);
    expect(sections[0].rows.map((r) => r['product'])).toEqual(['Keyboard', 'Mouse']);
    expect(sections[1].title).toBe('Mouse only');
    expect(sections[1].rows.map((r) => r['product'])).toEqual(['Mouse']);
  });

  it('renders all detail rows of a grouped table when a row has no value for an aggregated column', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const resolver = TestBed.inject(XtResolverService);
    registerPrimitiveCells(resolver);
    resolver.registerPlugin({
      name: 'Test Don Money Plugin',
      components: [
        {
          componentName: 'TestDonMoneyCell',
          componentClass: WfMoneyCellComponent,
          typesHandled: ['wf-money'],
        },
      ],
      types: {
        TestDonEntity: {
          children: { Montant: 'wf-money', Qui: 'string', Quand: 'date' },
        },
      },
      typeHandlers: [{ typesHandled: ['wf-money'], handlerClass: MoneyHandler }],
    });

    const definition: ReportDefinition<any> = {
      id: 'per-year',
      title: 'Synthèse des Dons',
      source: { entity: 'TestDon', type: 'TestDonEntity' },
      sections: [
        {
          title: 'Table',
          sortBy: [{ field: 'Quand' }],
          groupBy: {
            field: 'Quand',
            fieldPart: ReportFieldPart.Year,
            headerRows: true,
            aggregates: [
              { field: 'Montant', operation: 'Sum' as any },
              { field: 'Montant', operation: 'Count' as any },
            ],
          },
          display: {
            kind: 'table',
            columns: [{ field: 'Montant' }, { field: 'Qui' }, { field: 'Quand' }],
          },
        },
      ],
    };
    const dons = [
      { Montant: { amount: 100, currency: 'EUR' }, Qui: 'Alice', Quand: '2026-01-12' },
      { Qui: 'Bob', Quand: '2026-03-05' }, // no Montant at all
      { Montant: null, Qui: 'Charlie', Quand: '2026-06-20' },
      { Montant: { amount: 50, currency: 'EUR' }, Qui: 'Dana', Quand: '2027-02-01' },
      { Montant: { amount: 30, currency: 'EUR' }, Qui: 'Eve' }, // no Quand (grouped field)
    ];

    const fixture = TestBed.createComponent(ReportViewerComponent);
    fixture.componentRef.setInput('reportInput', definition);
    fixture.componentRef.setInput('rowsInput', dons);
    await fixture.whenStable();

    const host: HTMLElement = fixture.nativeElement;
    const detailRows = Array.from(host.querySelectorAll('tr.xt-report__detail-row'));
    const groupRows = host.querySelectorAll('tr.xt-report__group-row');
    expect(groupRows.length).toBe(3);
    expect(detailRows.length).toBe(5);
    expect(detailRows.every((tr) => tr.querySelectorAll('td').length === 3)).toBe(true);

    const byQui = (qui: string) =>
      detailRows.find((tr) => tr.querySelectorAll('td')[1].textContent?.trim() === qui)!;
    expect(byQui('Alice').querySelectorAll('td')[0].textContent?.trim()).toBe('100');
    expect(byQui('Bob').querySelectorAll('td')[0].textContent?.trim()).toBe('');
    expect(byQui('Charlie').querySelectorAll('td')[0].textContent?.trim()).toBe('');
    expect(byQui('Dana').querySelectorAll('td')[0].textContent?.trim()).toBe('50');
    expect(byQui('Eve').querySelectorAll('td')[2].textContent?.trim()).toBe('');
  });
});
