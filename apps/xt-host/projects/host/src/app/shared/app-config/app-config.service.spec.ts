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
});
