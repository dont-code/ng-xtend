import { XtTypeInfo } from 'xt-type';
import { XtOutputType } from '../xt-component';
import { XtWorkflow } from '../workflow/xt-workflow';
import { XtActionItemProvider } from '../action/xt-action-item';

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
  /** Optional icon CSS class used when the workflow is exposed as a menu action item. */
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
  iconUrl?: string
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
    /** Providers calculating the action items (e.g. menu entries) for the declared value types. */
    actionItems?: XtActionItemProvider<any>[];
}
