# xt-plugin-report

An ng-xtend plugin that renders `xt-components` `ReportDefinition` objects (from `xt-components/src/lib/definitions`) as **lists**,
**tables**, or **graphs** from raw data rows, plus a `'report'` workflow that
resolves report configuration from the project configuration and retrieves rows
from the ng-xtend data store.

## Open-source reporting library

Graphs use the **OpenNG Optimus UI Chart** component (`@openng/optimus-ui/chart`,
MIT license), which wraps **[Chart.js](https://www.chartjs.org/)** (MIT). `chart.js`
is declared as a dependency of this plugin and shared via native federation so the
chart specifier resolves both in the demo and when the plugin is loaded remotely.
Tables and lists are rendered by the plugin itself, applying the
`xt-components` filter/sort/group/aggregate pipeline.

## Registration

```ts
import { XtResolverService } from 'xt-components';
import { registerReportPlugin } from 'xt-plugin-report';

registerReportPlugin(resolverService);
```

This registers:

- `ReportViewerComponent` for the `report` and `report-definition` value types,
  so a report can be displayed through `xt-render` with raw rows supplied by the
  caller (an array of rows, or an object with `report`/`rows` fields) in the
  context value:

```html
<xt-render valueType="report" displayMode="FULL_VIEW" [value]="reportDefinition" />
```
  If you use `ReportViewerComponent` directly, pass `[reportInput]="reportDefinition"`
  and `[rowsInput]="rows"`, or set the context value to the rows. The viewer has
  no dependency on the store provider.
- `ReportWorkflowComponent` for workflow type `'report'` (via `wfw-render`).
  The workflow reads the `ReportDefinition` from the workflow config
  (`config.report`, an inline definition or the `id` of a report in the
  project configuration's `content.creation.reports` array, also exposed through
  the `DC_PROJECT_CONFIGURATION` injection token), retrieves raw rows from the
  configured store entity with `StoreSupport`, and hands those rows to
  `ReportViewerComponent` through its context value field.

Project configuration example:

```json
{
  "content": {
    "creation": {
      "entities": [{ "name": "sales" }],
      "workflows": {
        "sales-report": { "entity": "sales", "workflow": "report", "report": "sales-report" }
      },
      "reports": [
        {
          "id": "sales-report",
          "title": "Sales",
          "source": { "entity": "sales" },
          "sections": [
            { "display": { "kind": "table", "columns": [{ "field": "product" }] } }
          ]
        }
      ]
    }
  }
}
```

Host applications expose their project configuration by providing
`DC_PROJECT_CONFIGURATION` (a factory returning the current project's reports).

## Supported features

- Data source: `ReportDefinition.source.entity` (and optional `source.store`)
  queried by `ReportWorkflowComponent` via `StoreSupport` / `xt-store`; the
  viewer itself only consumes raw rows.
- Filtering: source filters + report filters (all `ReportFilterOperator` values).
- Sorting: multi-field `report.sortBy` with ascending/descending direction.
- Grouping & aggregation: `report.groupBy` with `Count`, `Sum`, `Average`,
  `Minimum`, `Maximum` (results also exposed as `${Operation}:${field}` keys for charts).
- Field granularity: `sortBy[].fieldPart`, `groupBy.fieldPart` and
  `display.columns[].fieldPart` (or `fields[].fieldPart`) accept
  `ReportFieldPart.Year | Month | Week | Day` on date fields (UTC parts:
  `2026`, `2026-03`, `2026-W12`, `2026-03-15`). `sortBy`/`groupBy` use it for
  sorting and group headers (e.g. `2026`), while detail rows display the real
  date through the registered renderer unless the display field explicitly
  declares `fieldPart`. The legacy `datePart` name is still accepted for
  compatibility.
- Group header rows: `groupBy.headerRows: true` renders each group in a bold
  header row with its aggregate summary, followed by the group's detail rows.
- JSON project configurations may use plain field names in `display.columns` /
  `display.fields`, and `groupBy` may be an object or an array of grouping
  specifications.
- Display: `list` (optional `titleField`), `table` (`columns`), and `graph`
  (`bar`, `line`, `pie`, `donut`, `area`, `scatter` via Chart.js).
- Sections: every report declares `sections[]` (one entry for a single
  table/list/chart). Each `ReportSection` has its own `display` and optional
  `title`, `filters`, `sortBy`, `groupBy` and `limit` (falling back to the
  report's defaults) while sharing the report's `source` and base filters.
  Reports are identified by their required `id` in `content.creation.reports`.
- Pagination/limit: `report.limit` (or `section.limit`).
- Chart colors: a built-in soft pastel palette is used by default; override it
  with `display.colors`, `yFields[].color` (series color) or `yFields[].colors`
  (per-slice colors for pie/donut charts).
- Complex types from `xt-type`: fields holding complex values (e.g.
  `money-amount` objects `{ amount, currency }`) are sorted, grouped, filtered,
  aggregated and charted using the registered type handler's
  `AbstractTypeHandler.numberToCalculate()` value. Configure `source.type` (the
  entity's xt-type name) to resolve field types from the type hierarchy, or set
  `type` on an individual `ReportField`, `ReportAggregate`, `ReportSort`,
  `ReportGroupBy`, `ReportFilter`, `ReportGraphValue` or
  `ReportGraphDisplay.xFieldType`. When no type is given, the handler is
  discovered from values via `xtTypeManager()`. For example,
  `MoneyAmountHandler` implements `numberToCalculate()` returning `value.amount`.
- Plugin-extensible display of complex values: table and list cells render
  complex values with `<xt-render-sub [context]="..." />` using an `INLINE_VIEW`
  `XtContext` whose `valueType` is resolved from the field/value type, so any
  plugin-registered component handles their presentation. Graph labels and
  group headers use the same plugin's `XtTypeHandler.stringToDisplay()` (Chart.js
  draws to canvas and cannot host Angular components). The tester app registers
  a `demo-money-amount` plugin (`DemoMoneyAmountComponent` +
  `DemoMoneyAmountHandler`) to demonstrate this.

## Tester app

```bash
pnpm start
```
