/**
 * Direction options for sorting report results.
 */
export enum ReportSortDirection {
  None = 'None',
  Ascending = 'Ascending',
  Descending = 'Descending',
}

/**
 * Granularity used when sorting or grouping by a part of a field's value.
 *
 * Currently supports date fields; values are formatted in UTC and are
 * chronologically sortable as strings:
 * - Year: `2026`
 * - Month: `2026-03`
 * - Week: `2026-W12` (ISO week-numbering year and week)
 * - Day: `2026-03-15`
 */
export enum ReportFieldPart {
  Year = 'Year',
  Month = 'Month',
  Week = 'Week',
  Day = 'Day',
}

/** @deprecated Use `ReportFieldPart` instead. */
export const ReportDatePart = ReportFieldPart;
/** @deprecated Use `ReportFieldPart` instead. */
export type ReportDatePart = ReportFieldPart;

/**
 * Sort specification for a single field.
 */
export interface ReportSort<T = Record<string, unknown>> {
  /** Field to sort by. */
  field: keyof T & string;
  /** Sort direction. Defaults to Ascending when omitted. */
  direction?: ReportSortDirection;
  /** Sort by this part of `field` (e.g. Year/Month/Week/Day for dates) instead of the full value. */
  fieldPart?: ReportFieldPart;
  /** @deprecated Use `fieldPart` instead. */
  datePart?: ReportFieldPart;
  /** Optional xt-type name of `field` (for complex types such as `money-amount`). */
  type?: string;
}

/**
 * Supported comparison operators for report filters.
 */
export type ReportFilterOperator =
  | '='
  | '!='
  | '<'
  | '<='
  | '>'
  | '>='
  | 'contains'
  | 'in'
  | 'between';

/**
 * A filter criterion applied to the report data source.
 */
export interface ReportFilter<T = Record<string, unknown>> {
  /** Field to filter on. */
  field: keyof T & string;
  /** Comparison operator. Defaults to '=' when omitted. */
  operator?: ReportFilterOperator;
  /** Value to compare against (or values for 'in' / 'between'). */
  value: unknown;
  /** Optional xt-type name of `field` (for complex types such as `money-amount`). */
  type?: string;
}

/**
 * Supported aggregation operations for grouped reports.
 */
export enum ReportAggregateOperation {
  Count = 'Count',
  Sum = 'Sum',
  Average = 'Average',
  Minimum = 'Minimum',
  Maximum = 'Maximum',
}

/**
 * A single aggregate computed for a group.
 */
export interface ReportAggregate<T = Record<string, unknown>> {
  /** Field to aggregate. */
  field: keyof T & string;
  /** Aggregation operation. */
  operation: ReportAggregateOperation;
  /** Optional display label for the aggregated value. */
  label?: string;
  /** Optional xt-type name of `field` (for complex types such as `money-amount`). */
  type?: string;
}

/**
 * Controls which group value is shown when grouping is applied.
 */
export enum ReportGroupShow {
  All = 'All',
  OnlyLowest = 'OnlyLowest',
  OnlyHighest = 'OnlyHighest',
}

/**
 * Grouping specification for a report.
 */
export interface ReportGroupBy<T = Record<string, unknown>> {
  /** Field to group rows by. */
  field: keyof T & string;
  /** Group by this part of `field` (e.g. Year/Month/Week/Day for dates) instead of the full value. */
  fieldPart?: ReportFieldPart;
  /** @deprecated Use `fieldPart` instead. */
  datePart?: ReportFieldPart;
  /**
   * Optional xt-type name of `field`. Complex types are grouped using their
   * `AbstractTypeHandler.numberToCalculate()` numeric value.
   */
  type?: string;
  /** Aggregates to compute per group. */
  aggregates?: ReportAggregate<T>[];
  /** Which group(s) to display. Defaults to All. */
  show?: ReportGroupShow;
  /** Optional display label for the group. */
  label?: string;
  /**
   * For table/list displays, render each group as a bold header row (containing
   * the group label and its aggregates) followed by the group's detail rows,
   * instead of a single summary row per group.
   */
  headerRows?: boolean;
}

/**
 * Kind of visual presentation for a report.
 */
export type ReportDisplayKind = 'list' | 'table' | 'graph';

/**
 * Supported graph/chart types.
 */
export type ReportGraphType = 'bar' | 'line' | 'pie' | 'donut' | 'area' | 'scatter';

/**
 * Describes a field/column shown by the report.
 */
export interface ReportField<T = Record<string, unknown>> {
  /** Field key from the data source. */
  field: keyof T & string;
  /** Display label. Defaults to the field name when omitted. */
  label?: string;
  /** Optional formatting hint (e.g. 'currency', 'date', 'percent', or a custom id). */
  format?: string;
  /** Display only this part of `field` (e.g. Year/Month/Week/Day for dates). */
  fieldPart?: ReportFieldPart;
  /** Optional xt-type name of `field` (for complex types such as `money-amount`). */
  type?: string;
}

/** Field entry in a display configuration: a `ReportField` or a plain field name. */
export type ReportFieldEntry<T = Record<string, unknown>> = ReportField<T> | (keyof T & string);

/**
 * Display configuration for a list presentation.
 */
export interface ReportListDisplay<T = Record<string, unknown>> {
  kind: 'list';
  /** Fields to display. When omitted, the source/default fields are used. */
  fields?: ReportFieldEntry<T>[];
  /** Optional field used as the primary item label. */
  titleField?: keyof T & string;
}

/**
 * Display configuration for a table presentation.
 */
export interface ReportTableDisplay<T = Record<string, unknown>> {
  kind: 'table';
  /** Columns to display, in order. When omitted, the source/default fields are used. */
  columns?: ReportFieldEntry<T>[];
}

/**
 * A value/series definition for a graph.
 */
export interface ReportGraphValue<T = Record<string, unknown>> {
  /** Numeric field to plot. */
  field: keyof T & string;
  /** Aggregation to apply (useful when grouped). Defaults to Sum when grouped. */
  aggregate?: ReportAggregateOperation;
  /** Optional xt-type name of `field` (for complex types such as `money-amount`). */
  type?: string;
  /** Display label for this series. */
  label?: string;
  /**
   * Color for this series (CSS color). For pie/donut charts, use `colors` to
   * provide one color per slice; for other charts this colors the series.
   */
  color?: string;
  /** Per-point/slice colors for this series (overrides `color` and chart `colors`). */
  colors?: string[];
}

/**
 * Display configuration for a graph/chart presentation.
 */
export interface ReportGraphDisplay<T = Record<string, unknown>> {
  kind: 'graph';
  /** Chart type. */
  type: ReportGraphType;
  /** Field used for the x axis / categories / slices. */
  xField: keyof T & string;
  /** Optional xt-type name of `xField` (for complex types). */
  xFieldType?: string;
  /** Value(s) plotted on the y axis / as slice values. */
  yFields: ReportGraphValue<T>[];
  /** Optional field used to split data into series. */
  seriesField?: keyof T & string;
  /** Optional axis/title labels. */
  xLabel?: string;
  yLabel?: string;
  /**
   * Optional color palette for the chart (CSS colors). For pie/donut charts
   * these are slice colors; for other charts they are used as series colors.
   * When omitted, a built-in accessible palette is used.
   */
  colors?: string[];
}

/**
 * Display configuration for a report. Discriminated by `kind`.
 */
export type ReportDisplay<T = Record<string, unknown>> =
  | ReportListDisplay<T>
  | ReportTableDisplay<T>
  | ReportGraphDisplay<T>;

/**
 * Describes where the report reads its data from.
 */
export interface ReportSource<T = Record<string, unknown>> {
  /** Entity / collection name in the data store. */
  entity: string;
  /** Optional xt-type name of the entity, used to resolve field types. */
  type?: string;
  /** Optional store/provider name when multiple stores are in use. */
  store?: string;
  /** Base filters always applied when querying this source. */
  filters?: ReportFilter<T>[];
}

/**
 * A single visual section within a report (a table, list, or chart).
 *
 * Sections share the report's data source and base filters, but can override
 * sorting, grouping, limit and add their own filters so a report can contain
 * multiple tables and charts over the same dataset.
 */
export interface ReportSection<T = Record<string, unknown>> {
  /** Unique identifier for the section within the report. */
  id?: string;
  /** Optional section heading. */
  title?: string;
  /** Visual presentation for this section. */
  display: ReportDisplay<T>;
  /** Additional filters applied to this section on top of the report filters. */
  filters?: ReportFilter<T>[];
  /** Section-specific sort order (falls back to the report's sortBy). */
  sortBy?: ReportSort<T>[];
  /** Section-specific grouping (falls back to the report's groupBy). */
  groupBy?: ReportGroupBy<T> | ReportGroupBy<T>[];
  /** Section-specific maximum number of rows/items (falls back to the report's limit). */
  limit?: number;
}

/**
 * Common properties of a report definition.
 */
export interface ReportDefinitionBase<T = Record<string, unknown>> {
  /** Unique identifier for the report (used to reference it in workflows). */
  id: string;
  /** Human-readable report title. */
  title: string;
  /** Optional longer description. */
  description?: string;
  /** Data source for the report. */
  source: ReportSource<T>;
  /** User/configurable filters applied on top of the source filters. */
  filters?: ReportFilter<T>[];
  /** Default sort order applied to the report results. */
  sortBy?: ReportSort<T>[];
  /** Default grouping applied to the report results (one or more grouping levels). */
  groupBy?: ReportGroupBy<T> | ReportGroupBy<T>[];
  /** Default maximum number of rows/items to return. */
  limit?: number;
}

/**
 * A complete, serializable description of a report.
 *
 * A report selects data from a store source and presents it through its
 * `sections` (tables, lists, charts — a report with a single view simply has
 * one section), with optional filtering, sorting, and grouping shared by its
 * sections as defaults.
 */
export interface ReportDefinition<T = Record<string, unknown>> extends ReportDefinitionBase<T> {
  /** Visual sections (tables, lists, charts) of the report. */
  sections: ReportSection<T>[];
}

/**
 * A convenience alias for a report definition over an untyped record.
 */
export type AnyReportDefinition = ReportDefinition<Record<string, unknown>>;
