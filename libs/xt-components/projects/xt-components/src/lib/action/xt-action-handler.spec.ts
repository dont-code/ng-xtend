import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { XtResolverService } from '../angular/xt-resolver.service';
import { XT_REGISTRY_TOKEN } from '../angular/xt-tokens';
import { XtPluginRegistry } from '../registry/xt-plugin-registry';
import { XT_PROJECT_TYPE, XtProjectDefinition } from '../definitions/project-definition';
import { XtAction } from './xt-action';
import { XtActionHandler, XtActionResult } from './xt-action-handler';
import { XtBaseContext, XtContext } from '../xt-context';

const PROJECT: XtProjectDefinition = {
  name: 'Demo',
  content: { creation: { entities: [{ name: 'Book' }] } }
};

function newProjectContext() {
  return new XtBaseContext<XtProjectDefinition>('FULL_VIEW')
    .setDisplayValue(PROJECT, XT_PROJECT_TYPE);
}

class ProjectActionHandler implements XtActionHandler<XtProjectDefinition> {
  listActions(context: XtContext<XtProjectDefinition>): Array<XtAction<XtProjectDefinition>> {
    const entity = context.value()?.content.creation.entities?.[0]?.name;
    return entity == null ? [] : [new XtAction<XtProjectDefinition>(
      `entity:${entity}`,
      {
        description: entity,
        visible: true,
        handlerClass: ProjectActionHandler,
        label: entity,
        icon: 'pi pi-list',
        workflow: { entity, workflow: 'list-detail' }
      },
      true
    )];
  }

  async runAction(): Promise<XtActionResult<XtProjectDefinition>> {
    return { status: 'none' };
  }
}

describe('Action handlers for the project root type', () => {
  let resolver: XtResolverService;

  beforeEach(() => {
    resolver = TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: XT_REGISTRY_TOKEN, useFactory: () => new XtPluginRegistry() }
      ]
    }).inject(XtResolverService);
  });

  it('registers the root project type by default', () => {
    expect(resolver.typeResolver.findType(XT_PROJECT_TYPE)).toBeTruthy();
  });

  it('lets a registered action handler calculate actions via possibleActions', () => {
    resolver.registerPlugin({
      name: 'ProjectActionTestPlugin',
      actionHandlers: [{
        types: [XT_PROJECT_TYPE],
        actions: {
          'project-menu': {
            description: 'Calculate project actions',
            visible: true,
            handlerClass: ProjectActionHandler
          }
        }
      }]
    });

    const actions = resolver.possibleActions(newProjectContext());
    expect(actions).toHaveLength(1);
    expect(actions[0].name).toBe('entity:Book');
    expect(actions[0].enabled()).toBe(true);
    expect(actions[0].info).toMatchObject({
      label: 'Book',
      icon: 'pi pi-list',
      workflow: { entity: 'Book', workflow: 'list-detail' }
    });
  });
});
