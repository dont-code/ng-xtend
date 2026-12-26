/**
 * Direction options for sorting report results.
 */
export enum ReportSortDirection {
  None = 'None',
  Ascending = 'Ascending',
  Descending = 'Descending',
}

/**
 * Date granularity used when sorting or grouping on a date field.
 *
 * Values are formatted in UTC and are chronologically sortable as strings:
 * - Year: `2026`
 * - Month: `2026-03`
 * - Week: `2026-W12` (ISO week-numbering year and week)
 * - Day: `2026-03-15`
 */
export enum ReportDatePart {
  Year = 'Year',
  Month = 'Month',
  Week = 'Week',
  Day = 'Day',
}

/**
 * Sort specification for a single field.
 */
export interface ReportSort<T = Record<string, unknown>> {
  /** Field to sort by. */
  field: keyof T & string;
  /** Sort direction. Defaults to Ascending when omitted. */
  direction?: ReportSortDirection;
  /** When `field` holds dates, sort by this date part instead of the full value. */
  datePart?: ReportDatePart;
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
  /** When `field` holds dates, group rows by this date part (year/month/week/day). */
  datePart?: ReportDatePart;
  /** Aggregates to compute per group. */
  aggregates?: ReportAggregate<T>[];
  /** Which group(s) to display. Defaults to All. */
  show?: ReportGroupShow;
  /** Optional display label for the group. */
  label?: string;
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
}

/**
 * Display configuration for a list presentation.
 */
export interface ReportListDisplay<T = Record<string, unknown>> {
  kind: 'list';
  /** Fields to display. When omitted, the source/default fields are used. */
  fields?: ReportField<T>[];
  /** Optional field used as the primary item label. */
  titleField?: keyof T & string;
}

/**
 * Display configuration for a table presentation.
 */
export interface ReportTableDisplay<T = Record<string, unknown>> {
  kind: 'table';
  /** Columns to display, in order. When omitted, the source/default fields are used. */
  columns?: ReportField<T>[];
}

/**
 * A value/series definition for a graph.
 */
export interface ReportGraphValue<T = Record<string, unknown>> {
  /** Numeric field to plot. */
  field: keyof T & string;
  /** Aggregation to apply (useful when grouped). Defaults to Sum when grouped. */
  aggregate?: ReportAggregateOperation;
  /** Display label for this series. */
  label?: string;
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
  /** Value(s) plotted on the y axis / as slice values. */
  yFields: ReportGraphValue<T>[];
  /** Optional field used to split data into series. */
  seriesField?: keyof T & string;
  /** Optional axis/title labels. */
  xLabel?: string;
  yLabel?: string;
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
  /** Optional store/provider name when multiple stores are in use. */
  store?: string;
  /** Base filters always applied when querying this source. */
  filters?: ReportFilter<T>[];
}

/**
 * A complete, serializable description of a report.
 *
 * A report selects data from a store source and presents it as a list, table, or
 * graph, with optional filtering, sorting, and grouping.
 */
export interface ReportDefinition<T = Record<string, unknown>> {
  /** Unique identifier for the report. */
  id?: string;
  /** Human-readable report title. */
  title: string;
  /** Optional longer description. */
  description?: string;
  /** Data source for the report. */
  source: ReportSource<T>;
  /** How the report is presented. */
  display: ReportDisplay<T>;
  /** User/configurable filters applied on top of the source filters. */
  filters?: ReportFilter<T>[];
  /** Sort order applied to the report results. */
  sortBy?: ReportSort<T>[];
  /** Grouping applied to the report results. */
  groupBy?: ReportGroupBy<T>;
  /** Maximum number of rows/items to return. */
  limit?: number;
}

/**
 * A convenience alias for a report definition over an untyped record.
 */
export type AnyReportDefinition = ReportDefinition<Record<string, unknown>>;
