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
  title: 'Sales',
  source: { entity: 'sales', type: 'wf-money' },
  display: {
    kind: 'table',
    columns: [{ field: 'product', label: 'Product' }, { field: 'amount', label: 'Amount' }],
  },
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

  it('resolves a named report from the project configuration', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: DC_PROJECT_CONFIGURATION, useValue: () => ({ reports: { 'sales-report': REPORT } }) },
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
});
