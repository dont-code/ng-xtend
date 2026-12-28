import {
  XtActionItem,
  XtActionWorkflow,
  XtContext,
  XtProjectDefinition,
  XtResolverService
} from 'xt-components';
import { AnyReportDefinition } from 'xt-components';

/** Default icons used for the known workflow types when no plugin declares one. */
export const WORKFLOW_TYPE_ICONS: { [workflow: string]: string } = {
  'list-detail': 'pi pi-list',
  'carousel': 'pi pi-th-large',
  'report': 'pi pi-chart-bar'
};

export const DEFAULT_WORKFLOW_ICON = 'pi pi-circle';
export const REPORT_ACTION_ICON = 'pi pi-chart-line';

/**
 * Calculates the action items for a `'project'` context whose value is the
 * project definition itself.
 *
 * For each entity declared in the project:
 * - if no `list-detail` or `carousel` workflow exists for it, offer a default
 *   `list-detail` action item;
 * - offer an action item for every workflow declared for it, with an icon
 *   specific to the workflow type;
 * - if reports are declared for it and no `report` workflow exists for it,
 *   offer an action item for each of those reports.
 */
export function calculateProjectActionItems<T extends XtProjectDefinition>(
  context: XtContext<T>,
  resolverService?: XtResolverService
): XtActionItem[] {
  const project = context.value();
  const creation = project?.content?.creation;
  if (creation == null) return [];

  const entities = creation.entities ?? [];
  const workflowEntries = Object.entries(creation.workflows ?? {});
  const reportEntries = Object.entries(creation.reports ?? {});
  const items: XtActionItem[] = [];

  for (const entity of entities) {
    const entityWorkflows = workflowEntries.filter(([, wfw]) => wfw?.entity === entity.name);
    const hasListOrCarousel = entityWorkflows.some(
      ([, wfw]) => wfw.workflow === 'list-detail' || wfw.workflow === 'carousel'
    );

    if (!hasListOrCarousel) {
      items.push({
        id: `entity:${entity.name}:default`,
        label: entity.name,
        icon: iconForWorkflow('list-detail', resolverService),
        workflow: { entity: entity.name, workflow: 'list-detail' }
      });
    }

    for (const [workflowName, workflow] of entityWorkflows) {
      items.push({
        id: `workflow:${workflowName}`,
        label: workflowName,
        icon: iconForWorkflow(workflow.workflow, resolverService),
        workflow: { ...workflow } as XtActionWorkflow
      });
    }

    const hasReportWorkflow = entityWorkflows.some(([, wfw]) => wfw.workflow === 'report');
    if (!hasReportWorkflow) {
      for (const [reportKey, report] of reportEntries) {
        if (reportForEntity(report, entity.name)) {
          items.push({
            id: `report:${reportKey}`,
            label: report.title ?? reportKey,
            icon: REPORT_ACTION_ICON,
            workflow: { entity: entity.name, workflow: 'report', report: reportKey }
          });
        }
      }
    }
  }

  return items;
}

/** Returns the icon declared by a workflow plugin, or the built-in icon for the workflow type. */
export function iconForWorkflow(
  workflowType: string,
  resolverService?: XtResolverService
): string {
  if (resolverService != null) {
    const declared = resolverService.pluginRegistry
      .listWorkflowsForType(workflowType)
      .find((wfw) => wfw.icon != null)?.icon;
    if (declared != null) return declared;
  }
  return WORKFLOW_TYPE_ICONS[workflowType] ?? DEFAULT_WORKFLOW_ICON;
}

function reportForEntity(report: AnyReportDefinition, entityName: string): boolean {
  const source = (report as { source?: { entity?: string } })?.source;
  return source?.entity === entityName;
}
