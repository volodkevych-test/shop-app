import { afterEach, describe, expect, it, vi } from 'vitest';
import { serverApiClient } from '@/lib/server-api';

afterEach(() => vi.unstubAllEnvs());

describe('serverApiClient', () => {
  it('fails fast when API_URL is not set', () => {
    vi.stubEnv('API_URL', '');
    expect(() => serverApiClient()).toThrow('API_URL');
  });

  it('rejects an API_URL that is not a URL', () => {
    vi.stubEnv('API_URL', 'not a url');
    expect(() => serverApiClient()).toThrow('API_URL');
  });

  it('creates a client when API_URL is set', () => {
    vi.stubEnv('API_URL', 'http://api.test:8080');
    expect(serverApiClient()).toHaveProperty('listProducts');
  });
});
