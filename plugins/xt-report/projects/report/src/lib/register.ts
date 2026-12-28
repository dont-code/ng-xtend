import { XtResolverService } from 'xt-components';
import { ReportViewerComponent } from './report-viewer/report-viewer.component';
import { REPORT_WORKFLOW_TYPE, ReportWorkflowComponent } from './report-workflow/report-workflow.component';

/**
 * Registers the report plugin with the xt-components resolver.
 * Provides a `report-viewer` component that renders a ReportDefinition
 * (list, table or graph) from raw rows, and a `report` workflow that reads
 * the report configuration from the project configuration and retrieves rows
 * from the data store.
 */
export function registerReportPlugin(resolverService: XtResolverService): string {
  const pluginName = 'Plugin Report';
  console.info('Registering ' + pluginName);
  resolverService.registerPlugin({
    name: pluginName,
    components: [
      {
        componentName: 'ReportViewer',
        componentClass: ReportViewerComponent,
        typesHandled: ['report', 'report-definition'],
      },
    ],
    types: {
      report: 'object',
      'report-definition': 'object',
    },
    workflows: [
      {
        name: 'wfwReport',
        class: ReportWorkflowComponent,
        workflowsHandled: [REPORT_WORKFLOW_TYPE],
        icon: 'pi pi-chart-bar',
      },
    ],
  });
  return pluginName;
}

export function registerPlugin(resolverService: XtResolverService): string {
  return registerReportPlugin(resolverService);
}
