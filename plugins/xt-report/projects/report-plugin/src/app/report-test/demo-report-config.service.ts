import { Injectable, signal } from '@angular/core';
import { ReportDefinition } from 'xt-components';

/**
 * Holds the demo project's report definitions so `DC_PROJECT_CONFIGURATION`
 * can expose them to the report workflow just like a loaded project file does.
 */
@Injectable({ providedIn: 'root' })
export class DemoReportConfigService {
  readonly reports = signal<{ [key: string]: ReportDefinition<any> }>({});

  setReport(name: string, definition: ReportDefinition<any>): void {
    this.reports.update((current) => ({ ...current, [name]: definition }));
  }
}
