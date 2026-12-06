import { TestBed } from '@angular/core/testing';
import { AppComponent, dashboardUrlFromBaseHref } from './app.component';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from '@openng/optimus-ui/api';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

describe('AppComponent', () => {

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideZonelessChangeDetection(), provideRouter(routes), provideNoopAnimations(),
      MessageService],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('#mainTitle')?.textContent).toContain('Test');
  });

  it('should resolve the dashboard url from the app base href', () => {
    expect(dashboardUrlFromBaseHref('https://test.dont-code.net/demo/apps/host/'))
      .toBe('https://test.dont-code.net/');
    expect(dashboardUrlFromBaseHref('https://test.dont-code.net/demo/apps/host/'))
      .toBe('https://test.dont-code.net/');
    expect(dashboardUrlFromBaseHref('https://example.com/subpath/apps/host/'))
      .toBe('https://example.com/subpath/');
    expect(dashboardUrlFromBaseHref('https://example.com/subpath/apps/host/'))
      .toBe('https://example.com/subpath/');
    expect(dashboardUrlFromBaseHref('http://localhost:4200/'))
      .toBe('http://localhost:4200/');
  });
});
