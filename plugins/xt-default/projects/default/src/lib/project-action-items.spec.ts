import { beforeEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import {
  XT_PROJECT_TYPE,
  XtBaseContext,
  XtProjectDefinition,
  XtResolverService
} from 'xt-components';
import { calculateProjectActionItems, iconForWorkflow } from './project-action-items';
import { registerDefaultPlugin } from './register';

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
      reports: {
        'book-by-year': {
          title: 'Books per year',
          source: { entity: 'Book' },
          display: { kind: 'table' }
        },
        'author-summary': {
          title: 'Authors summary',
          source: { entity: 'Author' },
          display: { kind: 'list' }
        }
      }
    }
  }
};

describe('calculateProjectActionItems', () => {
  let resolver: XtResolverService;

  beforeEach(() => {
    resolver = TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()]
    }).inject(XtResolverService);
  });

  it('creates a default list-detail action item for entities with no list/carousel workflow', () => {
    const items = calculateProjectActionItems(projectContext(PROJECT));
    const note = items.find((item) => item.id === 'entity:Note:default');

    expect(note).toBeDefined();
    expect(note!.label).toBe('Note');
    expect(note!.icon).toBe('pi pi-list');
    expect(note!.workflow).toEqual({ entity: 'Note', workflow: 'list-detail' });
  });

  it('does not create a default item for entities with a carousel or list-detail workflow', () => {
    const items = calculateProjectActionItems(projectContext(PROJECT));

    expect(items.some((item) => item.id === 'entity:Book:default')).toBe(false);
    expect(items.some((item) => item.id === 'entity:Author:default')).toBe(false);
  });

  it('creates an action item for each workflow with an icon specific to its type', () => {
    const items = calculateProjectActionItems(projectContext(PROJECT));

    expect(items.find((item) => item.id === 'workflow:Book carousel')).toMatchObject({
      label: 'Book carousel',
      icon: 'pi pi-th-large',
      workflow: { entity: 'Book', workflow: 'carousel' }
    });
    expect(items.find((item) => item.id === 'workflow:Book stats')).toMatchObject({
      label: 'Book stats',
      icon: 'pi pi-chart-bar',
      workflow: { entity: 'Book', workflow: 'report', report: 'book-by-year' }
    });
    expect(items.find((item) => item.id === 'workflow:Author list')).toMatchObject({
      label: 'Author list',
      icon: 'pi pi-list',
      workflow: {
        entity: 'Author',
        workflow: 'list-detail',
        data: { sort: { name: 'ascending' } }
      }
    });
  });

  it('creates report action items only for entities without a report workflow', () => {
    const items = calculateProjectActionItems(projectContext(PROJECT));

    expect(items.some((item) => item.id === 'report:book-by-year')).toBe(false);
    expect(items.find((item) => item.id === 'report:author-summary')).toMatchObject({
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

  it('is registered by the default plugin for the root project type', () => {
    registerDefaultPlugin(resolver);

    const items = resolver.listActionItemsFor(XT_PROJECT_TYPE, PROJECT);
    expect(items.map((item) => item.id)).toEqual([
      'workflow:Book carousel',
      'workflow:Book stats',
      'workflow:Author list',
      'report:author-summary',
      'entity:Note:default'
    ]);
  });

  it('returns no items when no entities are declared', () => {
    expect(calculateProjectActionItems(
      projectContext({ name: 'Empty', content: { creation: {} } })
    )).toEqual([]);
  });
});
