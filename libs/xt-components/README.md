![ng-xtend logo](https://dont-code.net/assets/images/logos/logo-xtend-angular-red-small.png)
# XT-Components

This is the core of [ng-xtend framework](https://github.com/dont-code/ng-xtend/blob/main/README.md), where xt-components are defined.

Include this library in all your projects using ng-xtend.

## Report definitions

`src/lib/definitions/report-definition.ts` contains the pure TypeScript model
(`ReportDefinition`, `ReportSection`, `ReportDisplay`) used to describe reports
rendered by `xt-plugin-report`:

- **source** – store entity (and optional provider name) plus base filters.
- **id** – unique report identifier, referenced by `workflow: 'report'` configs.
- **sections[]** – visual sections (tables, lists and charts); a single-view
  report declares one section.
- **filters / sortBy / groupBy / limit** – data transformations, overridable per section.
- **sortBy[].fieldPart / groupBy.fieldPart / display.columns[].fieldPart** –
  `ReportFieldPart.Year | Month | Week | Day` for UTC-chronological date parts
  (`2026`, `2026-03`, `2026-W12`, `2026-03-15`). `sortBy` and `groupBy` use it
  for sorting and group headers; detail rows keep the real value unless the
  display field itself declares `fieldPart`. (`datePart` remains as a deprecated
  alias.)
- **groupBy.headerRows** – for tables/lists, render each group as a bold header
  row (with aggregate summary) followed by the group's detail rows.

```ts
const salesByCategory: ReportDefinition<Sale> = {
  id: 'sales-by-category',
  title: 'Sales by category',
  source: { entity: 'sales' },
  sections: [
    {
      groupBy: {
        field: 'category',
        headerRows: true,
        aggregates: [{ field: 'amount', operation: ReportAggregateOperation.Sum, label: 'Total' }],
      },
      display: {
        kind: 'table',
        columns: [{ field: 'date' }, { field: 'product' }, { field: 'amount' }],
      },
    },
  ],
};
```


