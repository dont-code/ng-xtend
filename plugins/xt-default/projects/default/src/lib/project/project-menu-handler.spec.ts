import { beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import {
  XT_PROJECT_TYPE,
  XtBaseContext,
  XtProjectDefinition,
  XtResolverService
} from 'xt-components';
import { ProjectMenuActionHandler, calculateProjectActions, iconForWorkflow } from './project-menu-handler';
import { registerDefaultPlugin } from '../register';

function projectContext(project: XtProjectDefinition) {
  return new XtBaseContext<XtProjectDefinition>('FULL_VIEW')
    .setDisplayValue(project, XT_PROJECT_TYPE);
}

const PROJECT: XtProjectDefinition = {
  name: 'Library',
  content: {
    creation: {
      entities: [
        { name: 'Book' },
        { name: 'Author' },
        { name: 'Note' }
      ],
      workflows: {
        'Book carousel': { entity: 'Book', workflow: 'carousel' },
        'Book stats': { entity: 'Book', workflow: 'report', report: 'book-by-year' },
        'Author list': {
          entity: 'Author',
          workflow: 'list-detail',
          data: { sort: { name: 'ascending' } }
        }
      },
      reports: [
        {
          id: 'book-by-year',
          title: 'Books per year',
          source: { entity: 'Book' },
          sections: [{ display: { kind: 'table' } }]
        },
        {
          id: 'author-summary',
          title: 'Authors summary',
          source: { entity: 'Author' },
          sections: [{ display: { kind: 'list' } }]
        }
      ]
    }
  }
};

describe('ProjectMenuActionHandler', () => {
  let resolver: XtResolverService;

  beforeEach(() => {
    resolver = TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()]
    }).inject(XtResolverService);
  });

  it('creates a default list-detail action for entities with no list/carousel workflow', () => {
    const actions = calculateProjectActions(projectContext(PROJECT));
    const note = actions.find((action) => action.name === 'entity:Note:default');

    expect(note).toBeDefined();
    expect(note!.info.label).toBe('Note');
    expect(note!.info.icon).toBe('pi pi-list');
    expect(note!.info.workflow).toEqual({ entity: 'Note', workflow: 'list-detail' });
    expect(note!.enabled()).toBe(true);
  });

  it('does not create a default action for entities with a carousel or list-detail workflow', () => {
    const actions = calculateProjectActions(projectContext(PROJECT));

    expect(actions.some((action) => action.name === 'entity:Book:default')).toBe(false);
    expect(actions.some((action) => action.name === 'entity:Author:default')).toBe(false);
  });

  it('creates an action for each workflow with an icon specific to its type', () => {
    const actions = calculateProjectActions(projectContext(PROJECT));

    expect(actions.find((action) => action.name === 'workflow:Book carousel')?.info).toMatchObject({
      label: 'Book carousel',
      icon: 'pi pi-th-large',
      workflow: { entity: 'Book', workflow: 'carousel' }
    });
    expect(actions.find((action) => action.name === 'workflow:Book stats')?.info).toMatchObject({
      label: 'Book stats',
      icon: 'pi pi-chart-bar',
      workflow: { entity: 'Book', workflow: 'report', report: 'book-by-year' }
    });
    expect(actions.find((action) => action.name === 'workflow:Author list')?.info).toMatchObject({
      label: 'Author list',
      icon: 'pi pi-list',
      workflow: {
        entity: 'Author',
        workflow: 'list-detail',
        data: { sort: { name: 'ascending' } }
      }
    });
  });

  it('creates report actions only for entities without a report workflow', () => {
    const actions = calculateProjectActions(projectContext(PROJECT));

    expect(actions.some((action) => action.name === 'report:book-by-year')).toBe(false);
    expect(actions.find((action) => action.name === 'report:author-summary')?.info).toMatchObject({
      label: 'Authors summary',
      icon: 'pi pi-chart-line',
      workflow: { entity: 'Author', workflow: 'report', report: 'author-summary' }
    });
  });

  it('uses icons declared by workflow plugins when available', () => {
    resolver.registerPlugin({
      name: 'CustomWorkflowPlugin',
      workflows: [{
        name: 'custom',
        class: null as any,
        workflowsHandled: ['special-workflow'],
        icon: 'pi pi-star'
      }]
    });

    expect(iconForWorkflow('special-workflow', resolver)).toBe('pi pi-star');
    expect(iconForWorkflow('unknown-workflow', resolver)).toBe('pi pi-circle');
  });

  it('is used by possibleActions when the default plugin is registered for the project type', () => {
    registerDefaultPlugin(resolver);

    const actions = resolver.possibleActions(projectContext(PROJECT));
    expect(actions.map((action) => action.name)).toEqual([
      'workflow:Book carousel',
      'workflow:Book stats',
      'workflow:Author list',
      'report:author-summary',
      'entity:Note:default'
    ]);
    expect(actions[0].info.handlerClass).toBe(ProjectMenuActionHandler);
  });

  it('returns no actions when no entities are declared', () => {
    expect(calculateProjectActions(
      projectContext({ name: 'Empty', content: { creation: {} } })
    )).toEqual([]);
  });
});
