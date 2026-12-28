import { XtContext } from '../xt-context';
import { AnyReportDefinition } from '../definitions/report-definition';

/** Workflow configuration carried by an action item (compatible with `DcWorkflowModel`). */
export type XtActionWorkflow = {
  entity: string;
  workflow: string;
  report?: string | AnyReportDefinition;
  [key: string]: any;
}

/**
 * An action item calculated for a value of a given type (for example a project).
 * A host turns these items into menu entries without deciding their content.
 */
export type XtActionItem = {
  /** Stable identifier, unique among the action items of a context. */
  id: string;
  /** Text displayed in the menu. */
  label: string;
  /** Icon CSS class, e.g. `pi pi-list`. */
  icon?: string;
  /** Optional tooltip / description. */
  description?: string;
  /** Workflow to run when this item is selected. */
  workflow?: XtActionWorkflow;
  /** Optional router link; hosts may derive a link from `id` when omitted. */
  routerLink?: any[];
  /** Optional nested action items for submenus. */
  items?: XtActionItem[];
  /** Whether the item is disabled. */
  disabled?: boolean;
}

/** Plugin contribution that calculates the action items for one or more value types. */
export type XtActionItemProvider<T = any> = {
  typesHandled: string[];
  getActionItems: (context: XtContext<T>) => XtActionItem[];
}
