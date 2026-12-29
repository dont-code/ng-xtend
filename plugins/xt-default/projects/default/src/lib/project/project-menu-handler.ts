import {
  AnyReportDefinition,
  XtAction,
  XtActionHandler,
  XtActionInfo,
  XtActionResult,
  XtContext,
  XtProjectDefinition,
  XtResolverService
} from 'xt-components';

/** Default icons used for the known workflow types when no plugin declares one. */
export const WORKFLOW_TYPE_ICONS: { [workflow: string]: string } = {
  'list-detail': 'pi pi-list',
  'carousel': 'pi pi-th-large',
  'report': 'pi pi-chart-bar'
};

export const DEFAULT_WORKFLOW_ICON = 'pi pi-circle';
export const REPORT_ACTION_ICON = 'pi pi-chart-line';

/**
 * Action handler registered by the default plugin for the `'project'` root type.
 * It calculates the actions (menus) offered for a project definition whose
 * content is the value of the `'project'` context.
 *
 * For each entity declared in the project:
 * - if no `list-detail` or `carousel` workflow exists for it, offer a default
 *   `list-detail` action;
 * - offer an action for every workflow declared for it, with an icon specific
 *   to the workflow type;
 * - if reports are declared for it and no `report` workflow exists for it,
 *   offer an action for each of those reports.
 */
export class ProjectMenuActionHandler<T extends XtProjectDefinition = XtProjectDefinition>
  implements XtActionHandler<T> {

  listActions (context: XtContext<T>, resolver: XtResolverService): Array<XtAction<T>> {
    return calculateProjectActions(context, resolver);
  }

  async runAction (_context: XtContext<T>, _actionName: string, _resolver: XtResolverService): Promise<XtActionResult<T>> {
    // The host navigates using the workflow carried by each calculated action.
    return { status: 'none' };
  }
}

/** Builds the list of actions (menu entries) for a project context. */
export function calculateProjectActions<T extends XtProjectDefinition>(
  context: XtContext<T>,
  resolverService?: XtResolverService
): Array<XtAction<T>> {
  const project = context.value();
  const creation = project?.content?.creation;
  if (creation == null) return [];

  const entities = creation.entities ?? [];
  const workflowEntries = Object.entries(creation.workflows ?? {});
  const reportEntries = Object.entries(creation.reports ?? {});
  const actions: Array<XtAction<T>> = [];

  for (const entity of entities) {
    const entityWorkflows = workflowEntries.filter(([, wfw]) => wfw?.entity === entity.name);
    const hasListOrCarousel = entityWorkflows.some(
      ([, wfw]) => wfw.workflow === 'list-detail' || wfw.workflow === 'carousel'
    );

    if (!hasListOrCarousel) {
      actions.push(projectAction(`entity:${entity.name}:default`, entity.name, {
        icon: iconForWorkflow('list-detail', resolverService),
        workflow: { entity: entity.name, workflow: 'list-detail' }
      }));
    }

    for (const [workflowName, workflow] of entityWorkflows) {
      actions.push(projectAction(`workflow:${workflowName}`, workflowName, {
        icon: iconForWorkflow(workflow.workflow, resolverService),
        workflow: { ...workflow }
      }));
    }

    const hasReportWorkflow = entityWorkflows.some(([, wfw]) => wfw.workflow === 'report');
    if (!hasReportWorkflow) {
      for (const [reportKey, report] of reportEntries) {
        if (reportForEntity(report, entity.name)) {
          actions.push(projectAction(`report:${reportKey}`, report.title ?? reportKey, {
            icon: REPORT_ACTION_ICON,
            workflow: { entity: entity.name, workflow: 'report', report: reportKey }
          }));
        }
      }
    }
  }

  return actions;
}

function projectAction<T extends XtProjectDefinition>(
  name: string,
  label: string,
  extra: Partial<XtActionInfo<T>>
): XtAction<T> {
  return new XtAction<T>(name, {
    description: label,
    visible: true,
    handlerClass: ProjectMenuActionHandler,
    label,
    ...extra
  }, true);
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
