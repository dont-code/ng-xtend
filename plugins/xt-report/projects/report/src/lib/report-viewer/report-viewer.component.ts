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
  ReportGroupBy,
  ReportSection,
  ReportSort,
  ReportSortDirection,
  StoreSupport,
  XtBaseContext,
  XtContext,
  XtRenderSubComponent,
  XtSimpleComponent,
} from 'xt-components';
import { reportDateBucket } from './date-bucket';
import {
  displayForReport,
  fieldTypeName,
  isComplexValue,
  numberForCalculation,
  resolvedTypeName,
} from './report-value';

type Row = Record<string, any> & {
  __groupKey?: string;
  __label?: string;
  __groupHeader?: boolean;
  __summary?: string;
};
type GroupRow = Row;
type ChartKind = 'bar' | 'line' | 'scatter' | 'pie' | 'doughnut' | undefined;
type Column = { field: string; label: string; format?: string; type?: string };

/** A resolved section with prepared rows and presentation data. */
export interface ResolvedReportSection {
  key: string;
  title?: string;
  display: ReportDisplay;
  rows: Row[];
  columns: Column[];
  listTitleField?: string;
  listTitleType?: string;
  chartType?: ChartKind;
  chartData?: { labels: string[]; datasets: any[] };
  chartOptions?: Record<string, unknown>;
}

/**
 * Displays a ReportDefinition (one or more lists, tables or charts) against the
 * ng-xtend data store.
 *
 * The ReportDefinition is provided as the component's display value (or as the
 * `reportInput` signal). Rows are loaded once from the configured store entity;
 * each section then applies its own filters, sorting, grouping and aggregation
 * before rendering.
 *
 * Graphs are rendered with the OpenNG Optimus UI Chart component (MIT), which
 * is based on Chart.js — the open-source charting library already used across
 * ng-xtend plugins.
 */
@Component({
  selector: 'xt-report-viewer',
  imports: [CommonModule, UIChart, XtRenderSubComponent],
  templateUrl: './report-viewer.component.html',
  styleUrl: './report-viewer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportViewerComponent extends XtSimpleComponent<ReportDefinition | any> {
  /** Optional report definition passed directly as a component input. */
  reportInput = signal<ReportDefinition | undefined>(undefined);

  /** Raw rows loaded from the store (before per-section preparation). */
  rawRows = signal<Row[]>([]);
  loading = signal(false);
  error = signal<string | undefined>(undefined);

  private readonly report = computed<ReportDefinition | undefined>(() => {
    const value = this.reportInput() ?? this.context()?.displayValue();
    return this.isReportDefinition(value) ? value : undefined;
  });

  readonly title = computed(() => this.report()?.title ?? '');
  readonly display = computed<ReportDisplay | undefined>(() => this.report()?.display);

  /** All resolved sections (tables, lists, charts) of the report. */
  readonly sections = computed<ResolvedReportSection[]>(() => {
    const definition = this.report();
    if (definition == null) return [];
    const raw = this.rawRows();
    const entries: ReportSection[] =
      definition.sections != null && definition.sections.length > 0
        ? definition.sections
        : definition.display != null
          ? [{ display: definition.display }]
          : [];

    const sourceType = definition.source.type;
    return entries.map((section, index) => {
      const display = section.display;
      const rows = this.prepareRows(
        raw,
        definition.source.filters ?? [],
        [...(definition.filters ?? []), ...(section.filters ?? [])],
        section.sortBy ?? definition.sortBy,
        section.groupBy ?? definition.groupBy,
        section.limit ?? definition.limit,
        (section.groupBy ?? definition.groupBy)?.headerRows === true &&
          display.kind !== 'graph',
        sourceType,
      );
      const resolved: ResolvedReportSection = {
        key: section.id ?? `${definition.id ?? 'report'}-section-${index}`,
        title: section.title,
        display,
        rows,
        columns: this.columnsFor(display, rows, sourceType),
        listTitleField: display.kind === 'list' ? display.titleField : undefined,
        listTitleType:
          display.kind === 'list' && display.titleField != null
            ? this.fieldType(display.titleField, sourceType)
            : undefined,
      };
      if (display.kind === 'graph') {
        resolved.chartType = this.chartTypeFor(display);
        resolved.chartData = this.buildChartData(display, rows, sourceType);
        resolved.chartOptions = this.buildChartOptions(display);
      }
      return resolved;
    });
  });

  /** Convenience accessor for the first section's prepared rows. */
  readonly rows = computed<Row[]>(() => this.sections()[0]?.rows ?? []);

  constructor() {
    super();
    effect(() => {
      const definition = this.report();
      void this.loadRows(definition);
    });
  }

  /** Allows callers to override the loaded data (useful for testing / static reports). */
  setRows(rows: Row[]): void {
    this.rawRows.set(rows);
  }

  private isReportDefinition(value: unknown): value is ReportDefinition {
    if (value == null || typeof value !== 'object') return false;
    const candidate = value as any;
    return (
      candidate.source?.entity != null &&
      (candidate.display?.kind != null ||
        (Array.isArray(candidate.sections) && candidate.sections.length > 0))
    );
  }

  private async loadRows(definition?: ReportDefinition): Promise<void> {
    if (definition == null) {
      this.rawRows.set([]);
      return;
    }
    if (!StoreSupport.isStoreManagerAvailable()) {
      this.error.set('No data store manager is available.');
      this.rawRows.set([]);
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
      const loaded = await firstValueFrom(
        provider.searchEntities(definition.source.entity, ...criteria),
      );
      this.rawRows.set((loaded ?? []) as Row[]);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : String(err));
      this.rawRows.set([]);
    } finally {
      this.loading.set(false);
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

  private fieldType(field: string, sourceType?: string, explicit?: string): string | undefined {
    return explicit ?? fieldTypeName(sourceType, field);
  }

  /** Renders complex xt-type values using their type handler's display string. */
  displayCellValue(value: unknown, type?: string): unknown {
    return displayForReport(value, type);
  }

  /**
   * Builds a display context for complex cell values so `<xt-render-sub>` can
   * delegate their presentation to any plugin-registered component.
   * Returns undefined for primitive values, which are interpolated directly.
   */
  cellContext(value: unknown, type?: string): XtContext<any> | undefined {
    if (!isComplexValue(value)) return undefined;
    const valueType = resolvedTypeName(value, type);
    const context = new XtBaseContext<any>('INLINE_VIEW');
    context.setDisplayValue(value, valueType);
    return context;
  }

  private prepareRows(
    rows: Row[],
    sourceFilters: ReportFilter[],
    filters: ReportFilter[],
    sortBy?: ReportSort[],
    groupBy?: ReportGroupBy,
    limit?: number,
    groupHeaderRows = false,
    sourceType?: string,
  ): Row[] {
    let result = rows.filter((row) => sourceFilters.every((f) => this.matches(row, f, sourceType)));
    result = result.filter((row) => filters.every((f) => this.matches(row, f, sourceType)));

    const sorts = sortBy ?? [];
    if (sorts.length > 0) {
      result = [...result].sort((a, b) => {
        for (const sort of sorts) {
          const type = this.fieldType(sort.field, sourceType, sort.type);
          const left = sort.datePart
            ? reportDateBucket(a[sort.field], sort.datePart)
            : this.sortValue(a[sort.field], type);
          const right = sort.datePart
            ? reportDateBucket(b[sort.field], sort.datePart)
            : this.sortValue(b[sort.field], type);
          if (left === right) continue;
          const cmp = left == null || left === '' ? -1 : right == null || right === '' ? 1 : left < right ? -1 : 1;
          if (sort.direction === ReportSortDirection.Descending) return -cmp;
          if (sort.direction !== ReportSortDirection.None) return cmp;
        }
        return 0;
      });
    }

    if (groupBy != null) {
      const groupType = this.fieldType(groupBy.field, sourceType, groupBy.type);
      const groups = new Map<string, Row[]>();
      for (const row of result) {
        const raw = row[groupBy.field];
        const numeric = numberForCalculation(raw, groupType);
        const key = groupBy.datePart
          ? reportDateBucket(raw, groupBy.datePart)
          : numeric != null
            ? String(numeric)
            : String(this.displayCellValue(raw, groupType) ?? '');
        const bucket = groups.get(key) ?? [];
        bucket.push(row);
        groups.set(key, bucket);
      }
      const grouped: GroupRow[] = [];
      for (const [key, bucket] of groups.entries()) {
        const label = groupBy.label ?? String(this.displayCellValue(bucket[0]?.[groupBy.field], groupType) ?? key);
        const header: GroupRow = {
          [groupBy.field]: label,
          __groupKey: key,
          __label: label,
        };
        const summary: string[] = [];
        for (const aggregate of groupBy.aggregates ?? []) {
          const value = this.aggregate(
            bucket,
            aggregate.field,
            aggregate.operation,
            this.fieldType(aggregate.field, sourceType, aggregate.type),
          );
          const colLabel = aggregate.label ?? `${aggregate.operation} of ${aggregate.field}`;
          header[`${aggregate.operation}:${aggregate.field}`] = value;
          header[colLabel] = value;
          summary.push(`${colLabel}: ${value}`);
        }
        if (groupHeaderRows) {
          header.__groupHeader = true;
          header.__summary = summary.join(' · ');
          grouped.push(header, ...bucket);
        } else {
          grouped.push(header);
        }
      }
      result = grouped;
    }

    if (limit != null && limit >= 0) {
      result = result.slice(0, limit);
    }
    return result;
  }

  private sortValue(value: unknown, type?: string): unknown {
    if (!isComplexValue(value)) return value;
    return numberForCalculation(value, type) ?? this.displayCellValue(value, type);
  }

  private matches(row: Row, filter: ReportFilter, sourceType?: string): boolean {
    const type = this.fieldType(filter.field, sourceType, filter.type);
    const left = row[filter.field];
    const right = filter.value;
    const leftNumeric = numberForCalculation(left, type);
    const rightNumeric = numberForCalculation(right, type);
    switch (filter.operator ?? '=') {
      case '=':
        return isComplexValue(left) || isComplexValue(right)
          ? this.equalsValue(left, right, type)
          : left == right;
      case '!=':
        return isComplexValue(left) || isComplexValue(right)
          ? !this.equalsValue(left, right, type)
          : left != right;
      case '<':
        return leftNumeric != null && rightNumeric != null && leftNumeric < rightNumeric;
      case '<=':
        return leftNumeric != null && rightNumeric != null && leftNumeric <= rightNumeric;
      case '>':
        return leftNumeric != null && rightNumeric != null && leftNumeric > rightNumeric;
      case '>=':
        return leftNumeric != null && rightNumeric != null && leftNumeric >= rightNumeric;
      case 'contains':
        return String(this.displayCellValue(left, type) ?? '')
          .toLowerCase()
          .includes(String(this.displayCellValue(right, type) ?? '').toLowerCase());
      case 'in':
        return Array.isArray(right) && right.some((item) => this.equalsValue(left, item, type));
      case 'between': {
        if (!Array.isArray(right) || right.length < 2 || leftNumeric == null) return false;
        const low = numberForCalculation(right[0], type);
        const high = numberForCalculation(right[1], type);
        return low != null && high != null && leftNumeric >= low && leftNumeric <= high;
      }
      default:
        return true;
    }
  }

  private equalsValue(left: unknown, right: unknown, type?: string): boolean {
    if (isComplexValue(left) || isComplexValue(right)) {
      const l = numberForCalculation(left, type);
      const r = numberForCalculation(right, type);
      if (l != null && r != null) return l === r;
      return this.displayCellValue(left, type) === this.displayCellValue(right, type);
    }
    return left == right;
  }

  private aggregate(
    rows: Row[],
    field: string,
    operation: ReportAggregateOperation,
    type?: string,
  ): number {
    if (operation === ReportAggregateOperation.Count) return rows.length;
    const values = rows
      .map((r) => numberForCalculation(r[field], type))
      .filter((v): v is number => v != null);
    switch (operation) {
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

  private columnsFor(display: ReportDisplay, rows: Row[], sourceType?: string): Column[] {
    const fields = display.kind === 'table'
      ? display.columns
      : display.kind === 'list'
        ? display.fields
        : undefined;
    return (
      fields?.map((c) => ({
        field: c.field,
        label: c.label ?? c.field,
        format: c.format,
        type: this.fieldType(c.field, sourceType, c.type),
      })) ?? this.defaultColumns(rows, sourceType)
    );
  }

  private defaultColumns(rows: Row[], sourceType?: string): Column[] {
    const sample = rows.find((row) => !row.__groupHeader);
    if (sample == null) return [];
    return Object.keys(sample)
      .filter((key) => !key.startsWith('__'))
      .slice(0, 8)
      .map((field) => ({ field, label: field, type: this.fieldType(field, sourceType) }));
  }

  private chartTypeFor(display: ReportGraphDisplay): ChartKind {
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
  }

  /** Default soft pastel palette used when no colors are configured. */
  private static readonly DEFAULT_COLORS = [
    '#93B5E1', // pastel blue
    '#F4B8A4', // peach
    '#A8D8B9', // mint
    '#F5D89A', // butter
    '#C5B4E3', // lavender
    '#F2B6C6', // rose
    '#9DD4D4', // aqua
    '#F0CFA0', // apricot
    '#B9CCA8', // sage
    '#E3BABA', // blush
  ];

  private static readonly PIE_BORDER = '#ffffff';

  private colorAt(palette: string[], index: number): string {
    return palette[index % palette.length];
  }

  private toRgba(color: string, alpha: number): string {
    const m = /^#?([0-9a-f]{6})$/i.exec(color);
    if (m == null) return color;
    const hex = m[1];
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private buildChartOptions(display: ReportGraphDisplay): Record<string, unknown> {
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
  }

  private buildChartData(display: ReportGraphDisplay, rows: Row[], sourceType?: string) {
    const xType = this.fieldType(display.xField, sourceType, display.xFieldType);
    const labels = rows.map((row) =>
      String(this.displayCellValue(row[display.xField], xType) ?? ''),
    );
    const isPie = display.type === 'pie' || display.type === 'donut';
    const palette = display.colors?.length
      ? display.colors
      : ReportViewerComponent.DEFAULT_COLORS;
    const datasets = display.yFields.map((y, index) => {
      const yType = this.fieldType(y.field, sourceType, y.type);
      const data = rows.map((row) =>
        numberForCalculation(
          y.aggregate != null
            ? (row[`${y.aggregate}:${y.field}`] ?? row[y.field])
            : row[y.field],
          yType,
        ) ?? 0,
      );
      const seriesColor = y.color ?? this.colorAt(palette, index);
      const sliceColors = isPie
        ? y.colors?.length
          ? labels.map((_, i) => this.colorAt(y.colors!, i))
          : labels.map((_, i) => this.colorAt(palette, i))
        : undefined;
      return {
        label: y.label ?? y.field,
        data,
        backgroundColor: isPie
          ? sliceColors
          : display.type === 'area'
            ? this.toRgba(seriesColor, 0.35)
            : seriesColor,
        borderColor: isPie ? ReportViewerComponent.PIE_BORDER : seriesColor,
        pointBackgroundColor: isPie ? undefined : seriesColor,
        borderWidth: isPie ? 2 : 2,
        fill: display.type === 'area',
        tension: display.type === 'line' || display.type === 'area' ? 0.25 : undefined,
      };
    });
    return { labels, datasets };
  }
}
