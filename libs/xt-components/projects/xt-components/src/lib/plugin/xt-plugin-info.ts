import { XtTypeInfo } from 'xt-type';
import { XtOutputType } from '../xt-component';
import { XtWorkflow } from '../workflow/xt-workflow';
import { XtProjectWorkflow } from '../definitions/project-definition';

/** Information about a registered component plugin */
export type XtComponentInfo<T> = {
    componentName: string;
    componentClass: T;
    typesHandled: string[];
    outputs?: XtOutputType[]
}

/** Information about a registered workflow plugin */
export type XtWorkflowInfo<T extends XtWorkflow> = {
  name: string;
  class: T;
  workflowsHandled: string[];
  /** Optional icon CSS class used when the workflow is exposed as a menu action. */
  icon?: string;
}

/** Information about a registered type handler plugin */
export type XtTypeHandlerInfo<T> = {
  typesHandled: string[];
  handlerClass: T;
}

/** Information about a registered action */
export type XtActionInfo<T> = {
  description: string,
  visible: boolean,
  handlerClass: any,
  iconUrl?: string,
  /** Text displayed when the action is shown as a menu entry (defaults to its name). */
  label?: string,
  /** Icon CSS class used when the action is shown as a menu entry, e.g. `pi pi-list`. */
  icon?: string,
  /** Workflow configuration to run when this action is selected. */
  workflow?: XtProjectWorkflow,
  /** Optional router link; hosts may derive a link from the action name when omitted. */
  routerLink?: any[]
}

/** Information about a registered action handler that groups actions by type */
export type XtActionHandlerInfo<T> = {
  types: string[];
  actions: {
    [name: string]: XtActionInfo<T>;
  }
}

/** Information about a registered plugin containing components, workflows, types, and action handlers */
export type XtPluginInfo ={
    name: string;
    uriLogo?: string;
    /** Optional list of CSS file URLs to load when this plugin is registered.
     * URLs may be absolute or relative to the plugin's base URL (the directory containing remoteEntry.json). */
    cssUrls?: string[];
    components?: XtComponentInfo<any>[];
    workflows?: XtWorkflowInfo<any>[];
    types?: XtTypeInfo;
    typeHandlers?: XtTypeHandlerInfo<any>[];
    actionHandlers?: XtActionHandlerInfo<any>[];
}
