import { InjectionToken } from '@angular/core';
import { ReportDefinition } from 'xt-components';

/**
 * Workflow type name.
 *
 * `'list-detail'` and `'carousel'` are the built-in workflows provided by
 * `xt-plugin-workflow`; `'report'` is provided by `xt-plugin-report`.
 * Any other string can be registered by a plugin through
 * `XtResolverService.registerPlugin`, which is what makes custom workflows
 * resolvable by `wfw-render`.
 */
export type DcWorkflowType = 'list-detail' | 'carousel' | 'report' | (string & {});

/**
 * Core configuration model for dc-workflow components.
 * Defines the entity to manage, workflow type, and optional behaviors
 * for sorting, display filtering, and automatic selection.
 */
export type DcWorkflowModel = {
  /** Entity name to manage (resolved via XtResolverService) */
  entity: string,
  /** Workflow display type: 'list-detail', 'carousel', 'report' or a plugin-provided type */
  workflow: DcWorkflowType,
  /** Data configuration including sorting rules */
  data?: {
    /** Sort configuration applied to entity queries */
    sort?: DcWorkflowSortModel
  },
  /** Display filtering rules applied to fetched entities */
  display?: DcWorkflowDisplayModel,
  /** Automatic selection rules for pre-selecting an entity */
  selection?: DcWorkflowSelectionModel,
  /**
   * Report configuration for `workflow: 'report'`.
   * Either an inline `ReportDefinition` or the name of a report in the
   * project configuration's `content.creation.reports` map.
   */
  report?: ReportDefinition<any> | string
}

/** Project-level configuration exposed to workflow plugins by the host application. */
export type DcProjectConfiguration = {
  /** Named report definitions declared by the project configuration. */
  reports?: { [key: string]: ReportDefinition<any> }
}

/**
 * Injection token through which a host application exposes its project
 * configuration to workflows (e.g. so the report workflow can resolve a report
 * definition by name). The value is a function returning the current project
 * configuration, allowing it to change when another project is loaded.
 */
export const DC_PROJECT_CONFIGURATION = new InjectionToken<() => DcProjectConfiguration | undefined>(
  'DC_PROJECT_CONFIGURATION'
);

/** Sort configuration map: each key is a field name or metadata type mapped to a sort direction */
export type DcWorkflowSortModel = {
  [key in DcMetadataTypes|string]: DcWorkflowSortOption
}

/** Sort direction: simple string shorthand or detailed object with direction and sort type */
export type DcWorkflowSortOption = 'ascending' | 'descending' | {
  direction: 'ascending' | 'descending',
  /** 'metadata' for built-in fields (not yet supported), 'field' for entity fields */
  type: 'metadata'|'field',
}

/**
 * Display filter configuration.
 * Currently supports 'current-and-after' filtering which hides entities
 * whose date field value is in the past.
 */
export type DcWorkflowDisplayModel = {
  fields?: {
    [key:string]:'current-and-after'
  }
}

/**
 * Automatic selection configuration.
 * Determines which entity should be pre-selected when the workflow loads.
 */
export type DcWorkflowSelectionModel = {
  /** Select based on a date field value relative to current date */
  field?: {
    /** The entity field key to evaluate (must be a Date-compatible field) */
    key: string,
    /** 'closest-after': next future date, 'closest-before': most recent past date */
    type: 'closest-after' | 'closest-before'
  },

  /** Select based on built-in metadata fields */
  metadata?: {
    [key in DcMetadataTypes]: 'last' | 'fist' | 'current-user'
  }
}

/** Built-in metadata field types for sorting and selection */
export type DcMetadataTypes = 'creation-date' | 'last-update-date' | 'owner';
