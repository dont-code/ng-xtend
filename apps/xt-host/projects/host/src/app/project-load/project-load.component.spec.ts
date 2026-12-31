import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ProjectLoadComponent } from './project-load.component';
import { ProjectNotFoundError } from '../shared/app-config/app-config.service';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from '../app.routes';
import { provideHttpClient } from '@angular/common/http';
import { MessageService } from '@openng/optimus-ui/api';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

describe('ProjectLoadComponent', () => {
  let component: ProjectLoadComponent;
  let fixture: ComponentFixture<ProjectLoadComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProjectLoadComponent],
      providers: [provideZonelessChangeDetection(), provideRouter(routes), provideHttpClient(),
        MessageService]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ProjectLoadComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('renders a friendly error panel when the project is not found', () => {
    const error = new ProjectNotFoundError('TestDons', 404);
    (component as any).combinedloadingStatus.set({
      status: 'Error',
      item: 'Project',
      allLoaded: false,
      message: error.message,
      error
    });

    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')).toBeTruthy();
    expect(el.textContent).toContain('Project not found');
    expect(el.textContent).toContain('Project "TestDons" was not found');
    expect(el.textContent).toContain('assets/projects/<project>.json');
  });

  it('shows a CORS hint when remote plugins fail to load', () => {
    (component as any).combinedloadingStatus.set({
      status: 'Error',
      item: 'Plugin',
      allLoaded: false,
      message: 'Failed to fetch remoteEntry.json',
      error: new Error('Failed to fetch')
    });

    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Could not load plugins');
    expect(el.textContent).toContain('CORS');
    expect(el.textContent).toContain('?repository=local');
  });

});

