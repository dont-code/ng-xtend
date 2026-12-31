import { Injectable, signal } from '@angular/core';
import { ReportDefinition } from 'xt-components';

/**
 * Holds the demo project's report definitions so `DC_PROJECT_CONFIGURATION`
 * can expose them to the report workflow just like a loaded project file does.
 */
@Injectable({ providedIn: 'root' })
export class DemoReportConfigService {
  readonly reports = signal<ReportDefinition<any>[]>([]);

  setReport(definition: ReportDefinition<any>): void {
    this.reports.update((current) => {
      const index = current.findIndex((report) => report.id === definition.id);
      if (index === -1) return [...current, definition];
      return current.map((report, i) => (i === index ? definition : report));
    });
  }
}
