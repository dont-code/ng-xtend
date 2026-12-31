import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HostMenuComponent } from './host-menu.component';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { XT_REGISTRY_TOKEN, XT_PROJECT_TYPE, XtBaseContext, XtPluginRegistry, XtResolverService } from 'xt-components';
import { registerDefaultPlugin } from 'xt-plugin-default';
import { ApplicationModelManagerService } from '../application-model-manager/application-model-manager.service';
import { DcApplicationModel } from '../shared/models/dc-application-model';

const PROJECT: DcApplicationModel = {
  name: 'Menu Test',
  content: {
    creation: {
      entities: [{ name: 'Book', fields: [{ name: 'title', type: 'string' }] }],
      workflows: {
        'Book carousel': { entity: 'Book', workflow: 'carousel' }
      },
      reports: [
        {
          id: 'book-stats',
          title: 'Book stats',
          source: { entity: 'Book' },
          sections: [{ display: { kind: 'table' } }]
        }
      ]
    }
  }
};

describe('HostMenuComponent', () => {
  let component: HostMenuComponent;
  let fixture: ComponentFixture<HostMenuComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostMenuComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideNoopAnimations(),
        provideRouter([]),
        { provide: XT_REGISTRY_TOKEN, useFactory: () => new XtPluginRegistry() }
      ]
    })
    .compileComponents();

    const resolver = TestBed.inject(XtResolverService);
    registerDefaultPlugin(resolver);
    const appMgr = TestBed.inject(ApplicationModelManagerService);
    appMgr.setModel(PROJECT);
    const projectContext = new XtBaseContext('FULL_VIEW')
      .setDisplayValue(appMgr.getModel(), XT_PROJECT_TYPE);
    appMgr.setActions(resolver.possibleActions(projectContext));

    fixture = TestBed.createComponent(HostMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('converts only the plugin-calculated actions into menu entries', () => {
    expect(component.menus()).toEqual([
      {
        label: 'Book carousel',
        icon: 'pi pi-th-large',
        title: 'Book carousel',
        disabled: false,
        routerLink: ['action', 'workflow:Book carousel']
      },
      {
        label: 'Book stats',
        icon: 'pi pi-chart-line',
        title: 'Book stats',
        disabled: false,
        routerLink: ['action', 'report:book-stats']
      }
    ]);
  });
});
