import { TestBed } from '@angular/core/testing';

import { AppConfigService } from './app-config.service';
import { provideZonelessChangeDetection } from '@angular/core';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

describe('AppConfigService', () => {
  let service: AppConfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()]
    });
    service = TestBed.inject(AppConfigService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('loads the repository config from the project API first', async () => {
    const repository = {name: 'api-default', plugins: []};
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => repository
    } as unknown as Response);

    const result = await (service as any).loadConfigFromApi('default');

    expect(result).toEqual(repository);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toContain('/api/project/repository/default');
  });

  it('falls back to the local config when the repository API has no config', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404
    } as unknown as Response);

    expect(await (service as any).loadConfigFromApi('default')).toBeUndefined();
  });

  it('falls back to the local config when the repository API is unavailable', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    expect(await (service as any).loadConfigFromApi('default')).toBeUndefined();
  });

  it('resolves relative URLs in repository configs against the base href', () => {
    const config = {
      name: 'Relative Repository',
      projectApiUrl: '../../api/project',
      storeApiUrl: '../../api/data',
      documentApiUrl: '../../api/documents',
      plugins: [{
        id: 'Web',
        'display-name': 'Web plugin',
        info: {'remote-entry': '../web-plugin/remoteEntry.json'},
        config: {}
      }]
    };

    const resolved = (service as any).resolveRepositoryUrls(config);

    expect(resolved.projectApiUrl).toBe(new URL('../../api/project', document.baseURI).toString());
    expect(resolved.storeApiUrl).toBe(new URL('../../api/data', document.baseURI).toString());
    expect(resolved.documentApiUrl).toBe(new URL('../../api/documents', document.baseURI).toString());
    expect(resolved.plugins[0].info['remote-entry'])
      .toBe(new URL('../web-plugin/remoteEntry.json', document.baseURI).toString());
  });

  it('keeps absolute URLs in repository configs unchanged', () => {
    const config = {
      name: 'Absolute Repository',
      projectApiUrl: 'https://collinfr.net/dont-code-next/api/project',
      plugins: [{
        id: 'Web',
        'display-name': 'Web plugin',
        info: {'remote-entry': 'https://collinfr.net/dont-code-next/apps/web-plugin/remoteEntry.json'},
        config: {}
      }]
    };

    const resolved = (service as any).resolveRepositoryUrls(config);

    expect(resolved.projectApiUrl).toBe(config.projectApiUrl);
    expect(resolved.plugins[0].info['remote-entry']).toBe(config.plugins[0].info['remote-entry']);
  });

  it('normalizes relative URLs when loading the config from the API', async () => {
    const repository = {
      name: 'API Relative',
      projectApiUrl: '../../api/project',
      plugins: []
    };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => repository
    } as unknown as Response);

    const resolved = await (service as any).loadConfig('default');

    expect(resolved.projectApiUrl)
      .toBe(new URL('../../api/project', document.baseURI).toString());
  });

  it('defaults projectApiUrl to the repository API base when missing from an API config', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({name: 'No Project URL', plugins: []})
    } as unknown as Response);

    const resolved = await (service as any).loadConfig('default');

    expect(resolved.projectApiUrl)
      .toBe(new URL('../../api/project', document.baseURI).toString().replace(/\/$/, ''));
  });
});
