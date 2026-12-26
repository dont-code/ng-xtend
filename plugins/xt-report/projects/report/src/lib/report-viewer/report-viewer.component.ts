import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { UIChart } from '@openng/optimus-ui/chart';
import {
  ReportAggregateOperation,
  ReportDefinition,
  ReportDisplay,
  ReportFilter,
  ReportGraphDisplay,
  ReportSortDirection,
} from 'xt-report';
import { StoreSupport, XtSimpleComponent } from 'xt-components';
import { reportDateBucket } from './date-bucket';

type Row = Record<string, any>;
type GroupRow = Row & { __groupKey?: string; __label?: string };

/**
 * Displays a ReportDefinition (list, table or graph) against the ng-xtend data store.
 *
 * The ReportDefinition is provided as the component's display value (or as the
 * `reportInput` signal); rows are loaded from the configured store entity and
 * then filtered, sorted, grouped and aggregated locally before rendering.
 *
 * Graphs are rendered with the OpenNG Optimus UI Chart component (MIT), which
 * is based on Chart.js — the open-source charting library already used across
 * ng-xtend plugins.
 */
@Component({
  selector: 'xt-report-viewer',
  imports: [CommonModule, UIChart],
  templateUrl: './report-viewer.component.html',
  styleUrl: './report-viewer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportViewerComponent extends XtSimpleComponent<ReportDefinition | any> {
  /** Optional report definition passed directly as a component input. */
  reportInput = signal<ReportDefinition | undefined>(undefined);

  rows = signal<Row[]>([]);
  loading = signal(false);
  error = signal<string | undefined>(undefined);

  private readonly report = computed<ReportDefinition | undefined>(() => {
    const value = this.reportInput() ?? this.context()?.displayValue();
    return this.isReportDefinition(value) ? value : undefined;
  });

  readonly title = computed(() => this.report()?.title ?? '');
  readonly display = computed<ReportDisplay | undefined>(() => this.report()?.display);

  readonly columns = computed(() => {
    const display = this.display();
    const fields = display?.kind === 'table'
      ? display.columns
      : display?.kind === 'list'
        ? display.fields
        : undefined;
    return (
      fields?.map((c) => ({
        field: c.field,
        label: c.label ?? c.field,
        format: c.format,
      })) ?? this.defaultColumns()
    );
  });

  readonly listTitleField = computed<string | undefined>(() => {
    const display = this.display();
    return display?.kind === 'list' ? display.titleField : undefined;
  });

  readonly chartType = computed<
    'bar' | 'line' | 'scatter' | 'pie' | 'doughnut' | undefined
  >(() => {
    const display = this.display();
    if (display?.kind !== 'graph') return undefined;
    switch (display.type) {
      case 'donut':
        return 'doughnut';
      case 'area':
        return 'line';
      case 'bar':
      case 'line':
      case 'pie':
      case 'scatter':
        return display.type;
      default:
        return 'bar';
    }
  });

  readonly chartData = computed(() => {
    const display = this.display();
    if (display?.kind !== 'graph') return undefined;
    return this.buildChartData(display, this.rows());
  });

  readonly chartOptions = computed(() => {
    const display = this.display();
    if (display?.kind !== 'graph') return undefined;
    const isPie = display.type === 'pie' || display.type === 'donut';
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        title: { display: false },
        legend: { display: true },
      },
      scales: isPie
        ? {}
        : {
            x: { title: { display: display.xLabel != null, text: display.xLabel } },
            y: { title: { display: display.yLabel != null, text: display.yLabel } },
          },
    };
  });

  constructor() {
    super();
    effect(() => {
      const definition = this.report();
      void this.loadRows(definition);
    });
  }

  /** Allows callers to override the loaded data (useful for testing / static reports). */
  setRows(rows: Row[]): void {
    this.rows.set(rows);
  }

  private isReportDefinition(value: unknown): value is ReportDefinition {
    return (
      value != null &&
      typeof value === 'object' &&
      'source' in value &&
      'display' in value &&
      (value as any).source?.entity != null &&
      (value as any).display?.kind != null
    );
  }

  private async loadRows(definition?: ReportDefinition): Promise<void> {
    if (definition == null) {
      this.rows.set([]);
      return;
    }
    if (!StoreSupport.isStoreManagerAvailable()) {
      this.error.set('No data store manager is available.');
      this.rows.set([]);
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
        .map((filter) =>
          StoreSupport.newStoreCriteria(
            filter.field as never,
            filter.value,
            this.toStoreOperator(filter),
          ),
        );
      const loaded = await firstValueFrom(
        provider.searchEntities(definition.source.entity, ...criteria),
      );
      this.rows.set(this.prepareRows((loaded ?? []) as Row[], definition));
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      this.rows.set([]);
    } finally {
      this.loading.set(false);
    }
  }

  private toStoreOperator(filter: ReportFilter): '=' | '<' | '<=' {
    switch (filter.operator) {
      case '<':
      case '<=':
        return filter.operator;
      default:
        return '=';
    }
  }

  private prepareRows(rows: Row[], definition: ReportDefinition): Row[] {
    let result = rows.filter(
      (row) => definition.source.filters?.every((f) => this.matches(row, f)) ?? true,
    );
    result = result.filter(
      (row) => definition.filters?.every((f) => this.matches(row, f)) ?? true,
    );

    const sortBy = definition.sortBy ?? [];
    if (sortBy.length > 0) {
      result = [...result].sort((a, b) => {
        for (const sort of sortBy) {
          const left = sort.datePart
            ? reportDateBucket(a[sort.field], sort.datePart)
            : a[sort.field];
          const right = sort.datePart
            ? reportDateBucket(b[sort.field], sort.datePart)
            : b[sort.field];
          if (left === right) continue;
          const cmp = left == null || left === '' ? -1 : right == null || right === '' ? 1 : left < right ? -1 : 1;
          if (sort.direction === ReportSortDirection.Descending) return -cmp;
          if (sort.direction !== ReportSortDirection.None) return cmp;
        }
        return 0;
      });
    }

    const groupBy = definition.groupBy;
    if (groupBy != null) {
      const groups = new Map<string, Row[]>();
      for (const row of result) {
        const key = groupBy.datePart
          ? reportDateBucket(row[groupBy.field], groupBy.datePart)
          : String(row[groupBy.field] ?? '');
        const bucket = groups.get(key) ?? [];
        bucket.push(row);
        groups.set(key, bucket);
      }
      const grouped: GroupRow[] = [];
      for (const [key, bucket] of groups.entries()) {
        const out: GroupRow = {
          [groupBy.field]: key,
          __groupKey: key,
          __label: groupBy.label ?? key,
        };
        for (const aggregate of groupBy.aggregates ?? []) {
          const value = this.aggregate(
            bucket,
            aggregate.field,
            aggregate.operation,
          );
          out[`${aggregate.operation}:${aggregate.field}`] = value;
          out[aggregate.label ?? `${aggregate.operation} of ${aggregate.field}`] = value;
        }
        grouped.push(out);
      }
      result = grouped;
    }

    if (definition.limit != null && definition.limit >= 0) {
      result = result.slice(0, definition.limit);
    }
    return result;
  }

  private matches(row: Row, filter: ReportFilter): boolean {
    const left = row[filter.field];
    const right = filter.value;
    switch (filter.operator ?? '=') {
      case '=':
        return left == right;
      case '!=':
        return left != right;
      case '<':
        return Number(left) < Number(right);
      case '<=':
        return Number(left) <= Number(right);
      case '>':
        return Number(left) > Number(right);
      case '>=':
        return Number(left) >= Number(right);
      case 'contains':
        return String(left ?? '').toLowerCase().includes(String(right ?? '').toLowerCase());
      case 'in':
        return Array.isArray(right) && right.includes(left);
      case 'between':
        return (
          Array.isArray(right) &&
          right.length >= 2 &&
          Number(left) >= Number(right[0]) &&
          Number(left) <= Number(right[1])
        );
      default:
        return true;
    }
  }

  private aggregate(
    rows: Row[],
    field: string,
    operation: ReportAggregateOperation,
  ): number {
    const values = rows
      .map((r) => Number(r[field]))
      .filter((v) => Number.isFinite(v));
    switch (operation) {
      case ReportAggregateOperation.Count:
        return rows.length;
      case ReportAggregateOperation.Sum:
        return values.reduce((sum, v) => sum + v, 0);
      case ReportAggregateOperation.Average:
        return values.length === 0 ? 0 : values.reduce((sum, v) => sum + v, 0) / values.length;
      case ReportAggregateOperation.Minimum:
        return values.length === 0 ? 0 : Math.min(...values);
      case ReportAggregateOperation.Maximum:
        return values.length === 0 ? 0 : Math.max(...values);
      default:
        return 0;
    }
  }

  private defaultColumns(): { field: string; label: string }[] {
    const rows = this.rows();
    if (rows.length === 0) return [];
    return Object.keys(rows[0])
      .filter((key) => !key.startsWith('__'))
      .slice(0, 8)
      .map((field) => ({ field, label: field }));
  }

  private buildChartData(display: ReportGraphDisplay, rows: Row[]) {
    const labels = rows.map((row) => String(row[display.xField] ?? ''));
    const isPie = display.type === 'pie' || display.type === 'donut';
    const datasets = display.yFields.map((y, index) => {
      const data = rows.map((row) =>
        y.aggregate != null
          ? Number(row[`${y.aggregate}:${y.field}`] ?? row[y.field] ?? 0)
          : Number(row[y.field] ?? 0),
      );
      return {
        label: y.label ?? y.field,
        data,
        backgroundColor: isPie
          ? labels.map((_, i) => `hsl(${(i * 360) / Math.max(labels.length, 1)}, 70%, 55%)`)
          : `hsl(${(index * 360) / Math.max(display.yFields.length, 1)}, 70%, 55%)`,
        borderColor: isPie
          ? '#ffffff'
          : `hsl(${(index * 360) / Math.max(display.yFields.length, 1)}, 70%, 40%)`,
        borderWidth: 1,
        fill: display.type === 'area',
      };
    });
    return { labels, datasets };
  }
}
