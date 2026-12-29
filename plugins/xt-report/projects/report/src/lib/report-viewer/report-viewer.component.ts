import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UIChart } from '@openng/optimus-ui/chart';
import {
  ReportAggregate,
  ReportAggregateOperation,
  ReportDefinition,
  ReportDisplay,
  ReportFieldEntry,
  ReportFieldPart,
  ReportFilter,
  ReportGraphDisplay,
  ReportGroupBy,
  ReportSection,
  ReportSort,
  ReportSortDirection,
  XtBaseContext,
  XtContext,
  XtRenderSubComponent,
  XtSimpleComponent,
} from 'xt-components';
import { fieldPartOf, reportFieldPart } from './field-part';
import {
  aggregateComplexValue,
  displayForReport,
  fieldTypeName,
  isComplexValue,
  numberForCalculation,
  resolvedTypeName,
} from './report-value';

export type ReportSummaryItem = { label: string; value: unknown; type?: string };
type Row = Record<string, any> & {
  __groupKey?: string;
  __label?: string;
  __groupHeader?: boolean;
  __summary?: string;
  __summaryItems?: ReportSummaryItem[];
  /** Display values (possibly complex xt-types) keyed by aggregate column label. */
  __summaryValues?: Record<string, unknown>;
};
type GroupRow = Row;
type ChartKind = 'bar' | 'line' | 'scatter' | 'pie' | 'doughnut' | undefined;
type Column = {
  field: string;
  label: string;
  format?: string;
  type?: string;
  fieldPart?: ReportFieldPart;
};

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
 * Displays a ReportDefinition (one or more lists, tables or charts) from raw
 * rows supplied by the caller (typically via the context value field).
 *
 * The report definition is provided through `reportInput` or by the context
 * value itself; raw rows are read from the context value (an array of rows, or
 * an object with a `rows` array). This component has no dependency on the data
 * store — retrieving data from the store is the responsibility of the
 * `ReportWorkflowComponent` or the host application.
 *
 * Each section applies its own filters, sorting, grouping and aggregation
 * before rendering. Graphs are rendered with the OpenNG Optimus UI Chart
 * component (MIT), which is based on Chart.js.
 */
@Component({
  selector: 'xt-report-viewer',
  imports: [CommonModule, UIChart, XtRenderSubComponent],
  templateUrl: './report-viewer.component.html',
  styleUrl: './report-viewer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportViewerComponent extends XtSimpleComponent<ReportDefinition | Row[] | any> {
  /** Optional report definition passed directly as a component input. */
  reportInput = input<ReportDefinition | undefined>(undefined);

  /** Optional raw rows passed directly (takes precedence over context value). */
  rowsInput = input<Row[] | undefined>(undefined);

  private readonly contextValue = computed<unknown>(() => {
    const ctx = this.context();
    if (ctx == null) return undefined;
    try {
      return ctx.value();
    } catch {
      return undefined;
    }
  });

  /** Raw rows received from the context value field (before per-section preparation). */
  readonly rawRows = computed<Row[]>(() => {
    const rows = this.rowsInput();
    if (rows != null) return rows;
    const value = this.contextValue();
    if (Array.isArray(value)) return value as Row[];
    if (value != null && typeof value === 'object' && Array.isArray((value as any).rows)) {
      return (value as any).rows as Row[];
    }
    return [];
  });

  private readonly report = computed<ReportDefinition | undefined>(() => {
    const input = this.reportInput();
    if (input != null) return input;
    const value = this.contextValue();
    if (this.isReportDefinition(value)) return value;
    if (value != null && typeof value === 'object') {
      const nested = (value as any).report ?? (value as any).definition;
      if (this.isReportDefinition(nested)) return nested;
    }
    return undefined;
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
      const groupSpecs = this.groupSpecs(section.groupBy ?? definition.groupBy);
      const headerRows =
        groupSpecs.some((group) => group.headerRows === true) && display.kind !== 'graph';
      const rows = this.prepareRows(
        raw,
        definition.source.filters ?? [],
        [...(definition.filters ?? []), ...(section.filters ?? [])],
        section.sortBy ?? definition.sortBy,
        groupSpecs,
        section.limit ?? definition.limit,
        headerRows,
        sourceType,
      );
      const resolved: ResolvedReportSection = {
        key: section.id ?? `${definition.id ?? 'report'}-section-${index}`,
        title: section.title,
        display,
        rows,
        columns: this.columnsFor(display, rows, sourceType, groupSpecs, headerRows),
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

  private isReportDefinition(value: unknown): value is ReportDefinition {
    if (value == null || typeof value !== 'object') return false;
    const candidate = value as any;
    return (
      candidate.source?.entity != null &&
      (candidate.display?.kind != null ||
        (Array.isArray(candidate.sections) && candidate.sections.length > 0))
    );
  }

  private fieldType(field: string, sourceType?: string, explicit?: string): string | undefined {
    return explicit ?? fieldTypeName(sourceType, field);
  }

  /** Renders complex xt-type values using their type handler's display string. */
  displayCellValue(value: unknown, type?: string): unknown {
    return displayForReport(value, type);
  }

  /**
   * Builds a display context for cell values so `<xt-render-sub>` can
   * delegate their presentation to any plugin-registered component.
   */
  cellContext(value: unknown, type?: string): XtContext<any> | undefined {
    if( (value==null) && (type==null)) return undefined;
    const valueType = resolvedTypeName(value, type);
    const context = new XtBaseContext<any>('INLINE_VIEW');
    context.setDisplayValue(value, valueType);
    return context;
  }

  /** Applies a column's configured field part (e.g. Year) before display. */
  columnDisplayValue(row: Row, col: Column): unknown {
    return this.displayCellValue(this.columnRawValue(row, col), col.type);
  }

  /** Builds an `<xt-render-sub>` context for a column's cell value. */
  columnCellContext(row: Row, col: Column): XtContext<any> | undefined {
    return this.cellContext(this.columnRawValue(row, col), col.type);
  }

  private columnRawValue(row: Row, col: Column): unknown {
    const raw =
      row.__summaryValues != null && col.field in row.__summaryValues
        ? row.__summaryValues[col.field]
        : row[col.field];
    return col.fieldPart != null ? reportFieldPart(raw, col.fieldPart) : raw;
  }

  /** Normalizes `groupBy` from JSON configurations (single object or array). */
  private groupSpecs(groupBy?: ReportGroupBy | ReportGroupBy[]): ReportGroupBy[] {
    if (groupBy == null) return [];
    return (Array.isArray(groupBy) ? groupBy : [groupBy]).filter(
      (group): group is ReportGroupBy =>
        group != null && typeof group === 'object' && typeof group.field === 'string',
    );
  }

  private prepareRows(
    rows: Row[],
    sourceFilters: ReportFilter[],
    filters: ReportFilter[],
    sortBy?: ReportSort[],
    groupBy?: ReportGroupBy | ReportGroupBy[],
    limit?: number,
    groupHeaderRows?: boolean,
    sourceType?: string,
  ): Row[] {
    let result = rows.filter((row) => sourceFilters.every((f) => this.matches(row, f, sourceType)));
    result = result.filter((row) => filters.every((f) => this.matches(row, f, sourceType)));

    const sorts = sortBy ?? [];
    if (sorts.length > 0) {
      result = [...result].sort((a, b) => {
        for (const sort of sorts) {
          const type = this.fieldType(sort.field, sourceType, sort.type);
          const part = fieldPartOf(sort);
          const left = part
            ? reportFieldPart(a[sort.field], part)
            : this.sortValue(a[sort.field], type);
          const right = part
            ? reportFieldPart(b[sort.field], part)
            : this.sortValue(b[sort.field], type);
          if (left === right) continue;
          const cmp = left == null || left === '' ? -1 : right == null || right === '' ? 1 : left < right ? -1 : 1;
          if (sort.direction === ReportSortDirection.Descending) return -cmp;
          if (sort.direction !== ReportSortDirection.None) return cmp;
        }
        return 0;
      });
    }

    const specs = this.groupSpecs(groupBy);
    const headerRows = groupHeaderRows ?? specs.some((group) => group.headerRows === true);
    if (specs.length > 0) {
      result = headerRows
        ? this.groupedDetailRows(result, specs, sourceType)
        : this.summaryRows(result, specs, sourceType);
    }

    if (limit != null && limit >= 0) {
      result = result.slice(0, limit);
    }
    return result;
  }

  private groupKeyValue(
    row: Row,
    groupBy: ReportGroupBy,
    sourceType?: string,
  ): { key: string; label: string } {
    const type = this.fieldType(groupBy.field, sourceType, groupBy.type);
    const part = fieldPartOf(groupBy);
    const raw = row[groupBy.field];
    const numeric = numberForCalculation(raw, type);
    const key = part
      ? reportFieldPart(raw, part)
      : numeric != null
        ? String(numeric)
        : String(this.displayCellValue(raw, type) ?? '');
    // When grouping by a part of the field (e.g. Year), display that part
    // (e.g. '2026') instead of the full field value.
    const label =
      groupBy.label ?? (part ? key : String(this.displayCellValue(raw, type) ?? key));
    return { key, label };
  }

  private summaryRows(rows: Row[], specs: ReportGroupBy[], sourceType?: string): GroupRow[] {
    const groups = new Map<string, { bucket: Row[]; keys: { key: string; label: string }[] }>();
    for (const row of rows) {
      const keys = specs.map((spec) => this.groupKeyValue(row, spec, sourceType));
      const key = keys.map((k) => k.key).join('\u0000');
      let entry = groups.get(key);
      if (entry == null) {
        entry = { bucket: [], keys };
        groups.set(key, entry);
      }
      entry.bucket.push(row);
    }
    return Array.from(groups.values(), ({ bucket, keys }) =>
      this.buildGroupHeader(bucket, specs, keys, sourceType),
    );
  }

  private groupedDetailRows(rows: Row[], specs: ReportGroupBy[], sourceType?: string): Row[] {
    const [spec, ...rest] = specs;
    const groups = new Map<string, { bucket: Row[]; key: { key: string; label: string } }>();
    for (const row of rows) {
      const key = this.groupKeyValue(row, spec, sourceType);
      let entry = groups.get(key.key);
      if (entry == null) {
        entry = { bucket: [], key };
        groups.set(key.key, entry);
      }
      entry.bucket.push(row);
    }
    const result: Row[] = [];
    for (const { bucket, key } of groups.values()) {
      result.push(
        this.buildGroupHeader(bucket, [spec], [key], sourceType, true),
        ...(rest.length > 0 ? this.groupedDetailRows(bucket, rest, sourceType) : bucket),
      );
    }
    return result;
  }

  private buildGroupHeader(
    bucket: Row[],
    specs: ReportGroupBy[],
    keys: { key: string; label: string }[],
    sourceType?: string,
    isHeaderRow = false,
  ): GroupRow {
    const header: GroupRow = {};
    specs.forEach((spec, index) => {
      header[spec.field] = keys[index].label;
    });
    header.__groupKey = keys.map((k) => k.key).join('\u0000');
    header.__label = keys.map((k) => k.label).join(' · ');
    const summaryItems: ReportSummaryItem[] = [];
    for (const spec of specs) {
      for (const aggregate of spec.aggregates ?? []) {
        summaryItems.push(...this.aggregateInto(header, bucket, aggregate, sourceType));
      }
    }
    header.__summaryItems = summaryItems;
    header.__summaryValues = Object.fromEntries(
      summaryItems.map((item) => [item.label, item.value]),
    );
    header.__summary = summaryItems
      .map((item) => `${item.label}: ${displayForReport(item.value, item.type)}`)
      .join(' · ');
    if (isHeaderRow) {
      header.__groupHeader = true;
    }
    return header;
  }

  private operationOf(
    operation?: ReportAggregateOperation | string,
  ): ReportAggregateOperation | undefined {
    if (operation == null) return undefined;
    return Object.values(ReportAggregateOperation).find(
      (value) => value.toLowerCase() === String(operation).toLowerCase(),
    );
  }

  private aggregateInto(
    target: Row,
    bucket: Row[],
    aggregate: ReportAggregate,
    sourceType?: string,
  ): ReportSummaryItem[] {
    const type = this.fieldType(aggregate.field, sourceType, aggregate.type);
    const operation = this.operationOf(aggregate.operation);
    const value = this.aggregate(bucket, aggregate.field, operation, type);
    // Rebuild complex aggregate results (Sum/Average/Min/Max of money amounts, ...)
    // so <xt-render-sub> renders them with the same plugin as individual cells.
    const displayValue =
      operation === ReportAggregateOperation.Count
        ? value
        : this.aggregateDisplayValue(bucket, aggregate.field, value, type);
    const colLabel =
      aggregate.label ?? `${operation ?? aggregate.operation} of ${aggregate.field}`;
    // Keep the numeric aggregate under `${Operation}:${field}` and the column
    // label for chart/data consumers; complex display values are carried in
    // `__summaryValues` so tables/lists can render them via <xt-render-sub>.
    if (operation != null) target[`${operation}:${aggregate.field}`] = value;
    target[colLabel] = value;
    return [{ label: colLabel, value: displayValue, type }];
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
    operation?: ReportAggregateOperation,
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

  /**
   * Converts a numeric aggregate back into a complex value of the same xt-type
   * as the aggregated field, so it can be rendered by `<xt-render-sub>`.
   */
  private aggregateDisplayValue(
    bucket: Row[],
    field: string,
    value: number,
    type?: string,
  ): unknown {
    const sample = bucket.find((row) => isComplexValue(row[field]))?.[field];
    return aggregateComplexValue(sample, value, type);
  }

  private columnsFor(
    display: ReportDisplay,
    rows: Row[],
    sourceType?: string,
    groupSpecs: ReportGroupBy[] = [],
    headerRows = false,
  ): Column[] {
    const fields: ReportFieldEntry[] | undefined =
      display.kind === 'table'
        ? display.columns
        : display.kind === 'list'
          ? display.fields
          : undefined;
    const columns: Column[] =
      fields?.map((entry) => {
        // Tolerate plain field names in JSON project configurations.
        const c = typeof entry === 'string' ? { field: entry } : entry;
        return {
          field: c.field,
          label: c.label ?? c.field,
          format: c.format,
          // Only an explicit fieldPart on the display column truncates cell
          // values; groupBy.fieldPart applies to group keys/headers only, so
          // detail rows keep showing the real date via the registered renderer.
          fieldPart: c.fieldPart,
          type: this.fieldType(c.field, sourceType, c.type),
        };
      }) ?? this.defaultColumns(rows, sourceType);

    if (!headerRows && groupSpecs.length > 0) {
      // Summary rows expose group keys and aggregates; ensure they are shown
      // even when display.columns only lists detail fields (or plain names).
      const addColumn = (column: Column) => {
        if (!columns.some((existing) => existing.field === column.field)) {
          columns.push(column);
        }
      };
      for (const spec of groupSpecs) {
        const part = fieldPartOf(spec);
        if (part != null || spec.label != null) {
          addColumn({
            field: spec.field,
            label: spec.label ?? spec.field,
            type: this.fieldType(spec.field, sourceType, spec.type),
          });
        }
        for (const aggregate of spec.aggregates ?? []) {
          const operation = this.operationOf(aggregate.operation);
          const label =
            aggregate.label ?? `${operation ?? aggregate.operation} of ${aggregate.field}`;
          addColumn({
            field: label,
            label,
            type: this.fieldType(aggregate.field, sourceType, aggregate.type),
          });
        }
      }
    }
    return columns;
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
