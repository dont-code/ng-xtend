import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HostMenuComponent } from './host-menu.component';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it } from 'vitest';
import { XT_REGISTRY_TOKEN, XtPluginRegistry, XtResolverService } from 'xt-components';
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
      reports: {
        'book-stats': {
          title: 'Book stats',
          source: { entity: 'Book' },
          display: { kind: 'table' }
        }
      }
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

    registerDefaultPlugin(TestBed.inject(XtResolverService));
    TestBed.inject(ApplicationModelManagerService).setModel(PROJECT);

    fixture = TestBed.createComponent(HostMenuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('converts only the plugin-provided action items into menu entries', () => {
    expect(component.menus()).toEqual([
      {
        label: 'Book carousel',
        icon: 'pi pi-th-large',
        title: undefined,
        disabled: undefined,
        routerLink: ['action', 'workflow:Book carousel'],
        items: undefined
      },
      {
        label: 'Book stats',
        icon: 'pi pi-chart-line',
        title: undefined,
        disabled: undefined,
        routerLink: ['action', 'report:book-stats'],
        items: undefined
      }
    ]);
  });
});
