# xt-report

TypeScript model for describing reports in the ng-xtend / Dont-code ecosystem.

A `ReportDefinition` describes how to read data from a store and present it as
one or more **lists**, **tables**, or **graphs**, with optional **filters**,
**sorting**, and **grouping/aggregation**. Use `display` for a single view or
`sections` to combine multiple tables and charts in one report (each section can
have its own title, filters, sortBy, groupBy and limit). The model is pure
TypeScript (no Angular dependency) so it can be shared between frontend, backend,
and tooling.

## Concepts

- **source** – which entity/collection to read from the data store (plus base filters).
- **display** – how to present the data: `list`, `table`, or `graph` (bar/line/pie/donut/area/scatter).
- **filters** – criteria applied to the data (`=`, `!=`, `<`, `contains`, `in`, `between`, ...).
- **sortBy** – one or more sort fields and directions. On date fields, set `datePart` to `ReportDatePart.Year | Month | Week | Day` to sort by that granularity.
- **groupBy** – group rows by a field and compute aggregates (`Count`, `Sum`, `Average`, `Minimum`, `Maximum`). On date fields, set `datePart` to `ReportDatePart.Year | Month | Week | Day` to group by year, month, ISO week or day. Buckets are UTC-formatted and chronologically sortable (`2026`, `2026-03`, `2026-W12`, `2026-03-15`).

## Example

```ts
import {
  ReportDefinition,
  ReportSortDirection,
  ReportAggregateOperation,
  ReportDatePart,
} from 'xt-report';

type Sale = { product: string; category: string; amount: number; date: string };

const salesByCategory: ReportDefinition<Sale> = {
  id: 'sales-by-category',
  title: 'Sales by category',
  source: { entity: 'sales' },
  filters: [{ field: 'date', operator: '>=', value: '2026-01-01' }],
  groupBy: {
    field: 'category',
    aggregates: [
      { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
      { field: 'amount', operation: ReportAggregateOperation.Count, label: 'Orders' },
    ],
  },
  sortBy: [{ field: 'category', direction: ReportSortDirection.Ascending }],
  display: {
    kind: 'graph',
    type: 'bar',
    xField: 'category',
    yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total' }],
  },
};
```

### Grouping and sorting a date field by month / year / week / day

```ts
const salesByMonth: ReportDefinition<Sale> = {
  title: 'Sales by month',
  source: { entity: 'sales' },
  sortBy: [
    { field: 'date', datePart: ReportDatePart.Month, direction: ReportSortDirection.Ascending },
  ],
  groupBy: {
    field: 'date',
    datePart: ReportDatePart.Month,
    aggregates: [
      { field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' },
    ],
  },
  display: {
    kind: 'graph',
    type: 'line',
    xField: 'date',
    yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum, label: 'Total' }],
  },
};
```

### Multiple tables and charts in one report

```ts
const salesDashboard: ReportDefinition<Sale> = {
  title: 'Sales dashboard',
  source: { entity: 'sales' },
  sections: [
    {
      title: 'Sales by category',
      groupBy: { field: 'category' },
      display: { kind: 'graph', type: 'bar', xField: 'category', yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum }] },
    },
    {
      title: 'Sales by month',
      groupBy: { field: 'date', datePart: ReportDatePart.Month },
      display: { kind: 'graph', type: 'line', xField: 'date', yFields: [{ field: 'amount', aggregate: ReportAggregateOperation.Sum }] },
    },
    {
      title: 'Sales detail',
      display: { kind: 'table', columns: [{ field: 'date' }, { field: 'product' }, { field: 'amount' }] },
    },
  ],
};
```



## Build

```bash
pnpm install
pnpm run build
```
