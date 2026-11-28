import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('applies defaults', () => {
    expect(loadConfig({ TABLE_NAME: 'shop-dev', AWS_REGION: 'us-west-2' })).toEqual({
      host: '0.0.0.0',
      port: 8080,
      logLevel: 'info',
      seedOnStart: false,
      store: { kind: 'dynamodb', tableName: 'shop-dev', region: 'us-west-2' },
    });
  });

  it('reads explicit values', () => {
    const config = loadConfig({
      PORT: '9000',
      HOST: '127.0.0.1',
      LOG_LEVEL: 'debug',
      SEED_ON_START: 'true',
      TABLE_NAME: 't',
      AWS_REGION: 'eu-west-1',
    });
    expect(config).toMatchObject({ port: 9000, host: '127.0.0.1', logLevel: 'debug', seedOnStart: true });
  });

  it('uses the in-memory store only when explicitly requested', () => {
    expect(loadConfig({ STORE: 'memory' }).store).toEqual({ kind: 'memory' });
  });

  it.each([
    ['missing table name', { AWS_REGION: 'us-west-2' }],
    ['invalid port', { TABLE_NAME: 't', PORT: 'abc' }],
    ['out of range port', { TABLE_NAME: 't', PORT: '70000' }],
    ['invalid seed flag', { TABLE_NAME: 't', SEED_ON_START: 'yes' }],
    ['unknown store', { STORE: 'redis' }],
  ])('fails fast on %s', (_label, env) => {
    expect(() => loadConfig(env)).toThrow();
  });
});
