import { TestBed } from '@angular/core/testing';

import { AppConfigService, ProjectNotFoundError } from './app-config.service';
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

  it('loads the project from the project API first when projectApiUrl is defined', async () => {
    const project = {name: 'TestDons', content: {creation: {entities: []}}};
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => project
    } as unknown as Response);

    const result = await (service as any).loadProject('TestDons', 'http://localhost/api/project');

    expect(result).toEqual(project);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toBe('http://localhost/api/project/TestDons');
  });

  it('falls back to the local project file when the project API returns 404', async () => {
    const localProject = {name: 'Dons', content: {creation: {entities: [{name: 'Versement'}]}}};
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = input.toString();
      if (url.includes('/api/project/')) {
        return {ok: false, status: 404, json: async () => ({})} as unknown as Response;
      }
      return {ok: true, status: 200, json: async () => localProject} as unknown as Response;
    });

    const result = await (service as any).loadProject('TestDons', 'http://localhost/api/project');

    expect(result).toEqual(localProject);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[0][0]).toBe('http://localhost/api/project/TestDons');
    expect(fetchSpy.mock.calls[1][0]).toBe('assets/projects/TestDons.json');
  });

  it('falls back to the local project file when the project API is unavailable or returns invalid JSON', async () => {
    const localProject = {name: 'Dons'};
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ok: true, status: 200, json: async () => localProject} as unknown as Response);

    expect(await (service as any).loadProject('TestDons', 'http://localhost/api/project')).toEqual(localProject);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('loads the project directly from the local file when projectApiUrl is not defined', async () => {
    const localProject = {name: 'Coffee Beans Evaluation'};
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => localProject
    } as unknown as Response);

    const result = await (service as any).loadProject('Coffee Beans Evaluation', undefined);

    expect(result).toEqual(localProject);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy.mock.calls[0][0]).toBe('assets/projects/Coffee%20Beans%20Evaluation.json');
  });

  it('fails with a meaningful error when neither the API nor the local project file has the project', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({})
    } as unknown as Response);

    await expect((service as any).loadProject('MissingProject', 'http://localhost/api/project'))
      .rejects.toThrow(ProjectNotFoundError);
    await expect((service as any).loadProject('MissingProject', 'http://localhost/api/project'))
      .rejects.toThrow('Project "MissingProject" was not found in the project API or in local assets (assets/projects/MissingProject.json).');
  });
});
