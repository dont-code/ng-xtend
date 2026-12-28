import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { XtResolverService } from '../angular/xt-resolver.service';
import { XT_REGISTRY_TOKEN } from '../angular/xt-tokens';
import { XtPluginRegistry } from '../registry/xt-plugin-registry';
import { XT_PROJECT_TYPE, XtProjectDefinition } from '../definitions/project-definition';
import { XtActionItemProvider } from './xt-action-item';

const PROJECT: XtProjectDefinition = {
  name: 'Demo',
  content: { creation: { entities: [{ name: 'Book' }] } }
};

describe('Action items for the project root type', () => {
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

  it('lets plugins compute action items from the project definition value', () => {
    const provider: XtActionItemProvider<XtProjectDefinition> = {
      typesHandled: [XT_PROJECT_TYPE],
      getActionItems: (context) => [{
        id: `entity:${context.value()?.content.creation.entities?.[0].name}`,
        label: context.value()?.content.creation.entities?.[0].name ?? '',
        icon: 'pi pi-list',
        workflow: { entity: 'Book', workflow: 'list-detail' }
      }]
    };

    resolver.registerPlugin({ name: 'ActionItemTestPlugin', actionItems: [provider] });

    expect(resolver.listActionItemsFor(XT_PROJECT_TYPE, PROJECT)).toEqual([{
      id: 'entity:Book',
      label: 'Book',
      icon: 'pi pi-list',
      workflow: { entity: 'Book', workflow: 'list-detail' }
    }]);
  });

  it('removes action item providers when a plugin is unregistered', () => {
    resolver.registerPlugin({
      name: 'TemporaryActionItemPlugin',
      actionItems: [{
        typesHandled: [XT_PROJECT_TYPE],
        getActionItems: () => [{ id: 'temp', label: 'Temp' }]
      }]
    });
    expect(resolver.listActionItemsFor(XT_PROJECT_TYPE, PROJECT)).toHaveLength(1);

    expect(resolver.unregisterPlugin('TemporaryActionItemPlugin')).toBe(true);
    expect(resolver.listActionItemsFor(XT_PROJECT_TYPE, PROJECT)).toEqual([]);
  });
});
