import { XtTypeInfo } from 'xt-type';
import { AnyReportDefinition } from './report-definition';

/** Root type name for a project definition value. */
export const XT_PROJECT_TYPE = 'project';

/** An entity declared in a project definition. */
export type XtProjectEntity = {
  name: string;
  fields?: Array<any>;
  compatibleWith?: string[];
  from?: string;
}

/** A workflow declared in a project definition, keyed by its display name. */
export type XtProjectWorkflow = {
  entity: string;
  workflow: string;
  report?: string | AnyReportDefinition;
  [key: string]: any;
}

/** The `content.creation` section of a project definition. */
export type XtProjectCreation = {
  type?: string;
  name?: string;
  entities?: Array<XtProjectEntity>;
  workflows?: { [key: string]: XtProjectWorkflow };
  reports?: Array<AnyReportDefinition>;
  sharing?: { with?: string };
}

/**
 * Structural description of the project definition carried by the `'project'`
 * root type. Host project models (such as `DcApplicationModel`) satisfy this
 * shape without `xt-components` depending on the host or on `dc-workflow`.
 */
export type XtProjectDefinition = {
  name: string;
  description?: string;
  imgUrl?: string;
  content: {
    creation: XtProjectCreation;
    [key: string]: any;
  }
}

/** Root type hierarchy registered by `xt-components` for the `'project'` type. */
export const XT_PROJECT_TYPE_INFO: XtTypeInfo = {
  [XT_PROJECT_TYPE]: {
    name: 'string',
    description: 'string',
    content: {
      creation: {
        type: 'string',
        name: 'string',
        entities: { name: 'string' },
        workflows: { entity: 'string', workflow: 'string', report: 'string' },
        reports: { id: 'string', title: 'string' }
      }
    }
  }
}
