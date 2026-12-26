import { XtResolverService } from 'xt-components';
import { ReportViewerComponent } from './report-viewer/report-viewer.component';

/**
 * Registers the report plugin with the xt-components resolver.
 * Provides a `report-viewer` component that renders a ReportDefinition
 * (list, table or graph) against a data store.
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
  });
  return pluginName;
}

export function registerPlugin(resolverService: XtResolverService): string {
  return registerReportPlugin(resolverService);
}
