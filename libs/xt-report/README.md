# xt-report

TypeScript model for describing reports in the ng-xtend / Dont-code ecosystem.

A `ReportDefinition` describes how to read data from a store and present it as a
**list**, **table**, or **graph**, with optional **filters**, **sorting**, and
**grouping/aggregation**. The model is pure TypeScript (no Angular dependency) so
it can be shared between frontend, backend, and tooling.

## Concepts

- **source** – which entity/collection to read from the data store (plus base filters).
- **display** – how to present the data: `list`, `table`, or `graph` (bar/line/pie/donut/area/scatter).
- **filters** – criteria applied to the data (`=`, `!=`, `<`, `contains`, `in`, `between`, ...).
- **sortBy** – one or more sort fields and directions.
- **groupBy** – group rows by a field and compute aggregates (`Count`, `Sum`, `Average`, `Minimum`, `Maximum`).

## Example

```ts
import {
  ReportDefinition,
  ReportSortDirection,
  ReportAggregateOperation,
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

## Build

```bash
pnpm install
pnpm run build
```
