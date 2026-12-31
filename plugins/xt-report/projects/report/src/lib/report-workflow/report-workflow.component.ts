import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  OnDestroy,
  signal,
  untracked,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  AbstractDcWorkflowBase,
  DC_PROJECT_CONFIGURATION,
  DcWorkflowModel,
} from 'dc-workflow';
import {
  ReportDefinition,
  ReportFilter,
  StoreSupport,
  XtBaseContext,
} from 'xt-components';
import { isComplexValue } from '../report-viewer/report-value';
import { ReportViewerComponent } from '../report-viewer/report-viewer.component';

/** Workflow type handled by the report workflow. */
export const REPORT_WORKFLOW_TYPE = 'report';

type Row = Record<string, any>;

/**
 * Workflow that displays a `ReportDefinition` from the project configuration.
 *
 * It resolves the report definition from `DcWorkflowModel.report` (an inline
 * definition or the `id` of a report in `content.creation.reports`), retrieves
 * the raw rows from the store, and passes those rows to `ReportViewerComponent`
 * through the context value field. The viewer itself is store-agnostic.
 */
@Component({
  selector: 'wfw-report',
  imports: [ReportViewerComponent],
  template: `
    @if (definition(); as report) {
      @if (error(); as message) {
        <p class="wfw-report__error">{{ message }}</p>
      } @else if (loading()) {
        <p class="wfw-report__status">Loading report…</p>
      } @else {
        <xt-report-viewer [context]="viewerContext" [reportInput]="report" />
      }
    } @else {
      <p class="wfw-report__status">No report configuration found for {{ config().entity }}.</p>
    }
  `,
  styles: [
    `
      .wfw-report__status {
        padding: 1rem;
        opacity: 0.75;
      }
      .wfw-report__error {
        padding: 1rem;
        color: #b42318;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportWorkflowComponent extends AbstractDcWorkflowBase implements OnDestroy {
  /** Optional host-provided project configuration used to resolve named reports. */
  private readonly projectConfiguration = inject(DC_PROJECT_CONFIGURATION, { optional: true });

  private destroyed = false;
  private loadVersion = 0;

  readonly loading = signal(false);
  readonly error = signal<string | undefined>(undefined);

  /**
   * Context passed to the report viewer. Its value holds the raw rows loaded
   * from the store, with `valueType` set to `'report'`.
   */
  readonly viewerContext = new XtBaseContext<Row[]>('FULL_VIEW');

  /** Report definition resolved from the project/workflow configuration. */
  readonly definition = computed<ReportDefinition<any> | undefined>(() => {
    const config = this.config();
    const report = config.report;
    if (report != null && typeof report !== 'string') return report;

    const configured = this.projectConfiguration?.()?.reports;
    const reports = Array.isArray(configured) ? configured : [];
    const byId = (id: string) => reports.find((candidate) => candidate.id === id);
    if (typeof report === 'string') {
      return byId(report);
    }
    // Convenience: a report in project configuration whose id matches the entity or workflow.
    return byId(config.entity) ?? byId(config.workflow);
  });

  constructor() {
    super();
    this.viewerContext.setDisplayValue([], 'report');
    effect(() => {
      const definition = this.definition();
      // loadRows updates context/signal state; run it untracked so its internal
      // reads/writes never feed back into this effect's dependencies.
      untracked(() => void this.loadRows(definition));
    });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
  }

  /** Loads raw rows from the configured store provider. */
  private async loadRows(definition?: ReportDefinition<any>): Promise<void> {
    const version = ++this.loadVersion;
    const isCurrent = () => !this.destroyed && version === this.loadVersion;

    if (definition == null) {
      this.viewerContext.setDisplayValue([]);
      this.loading.set(false);
      this.error.set(undefined);
      return;
    }
    if (!StoreSupport.isStoreManagerAvailable()) {
      this.error.set('No data store manager is available.');
      this.viewerContext.setDisplayValue([]);
      return;
    }

    this.loading.set(true);
    this.error.set(undefined);
    try {
      const manager = StoreSupport.getStoreManager();
      const provider = definition.source.store
        ? manager.getProviderSafe(definition.source.store)
        : manager.getDefaultProviderSafe();
      const criteria = [...(definition.source.filters ?? []), ...(definition.filters ?? [])]
        // Complex values are compared by their type handler locally, not by store criteria.
        .filter((filter) => this.toStoreOperator(filter) != null && !isComplexValue(filter.value))
        .map((filter) =>
          StoreSupport.newStoreCriteria(
            filter.field as never,
            filter.value,
            this.toStoreOperator(filter)!,
          ),
        );
      const entity = definition.source.entity || this.config().entity;
      const loaded = await firstValueFrom(provider.searchEntities(entity, ...criteria));
      if (isCurrent()) {
        this.viewerContext.setDisplayValue((loaded ?? []) as Row[]);
      }
    } catch (err) {
      if (isCurrent()) {
        this.error.set(err instanceof Error ? err.message : String(err));
        this.viewerContext.setDisplayValue([]);
      }
    } finally {
      if (isCurrent()) {
        this.loading.set(false);
      }
    }
  }

  /** Only operators supported by StoreSupport are pushed down to the store query. */
  private toStoreOperator(filter: ReportFilter): '=' | '<' | '<=' | undefined {
    const operator = filter.operator ?? '=';
    switch (operator) {
      case '=':
      case '<':
      case '<=':
        return operator;
      default:
        return undefined;
    }
  }
}

/** Alias for the workflow configuration accepted by this component. */
export type ReportWorkflowConfig = DcWorkflowModel;
