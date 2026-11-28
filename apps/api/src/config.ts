import { z } from 'zod';

const EnvSchema = z
  .object({
    HOST: z.string().min(1).default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
    SEED_ON_START: z.enum(['true', 'false']).default('false'),
    STORE: z.enum(['dynamodb', 'memory']).default('dynamodb'),
    TABLE_NAME: z.string().min(1).optional(),
    AWS_REGION: z.string().min(1).optional(),
  })
  .refine((env) => env.STORE === 'memory' || env.TABLE_NAME, {
    message: 'TABLE_NAME is required unless STORE=memory',
    path: ['TABLE_NAME'],
  });

export type StoreConfig = { kind: 'memory' } | { kind: 'dynamodb'; tableName: string; region: string | undefined };

export interface Config {
  host: string;
  port: number;
  logLevel: string;
  seedOnStart: boolean;
  store: StoreConfig;
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`invalid configuration: ${details}`);
  }
  const e = parsed.data;
  return {
    host: e.HOST,
    port: e.PORT,
    logLevel: e.LOG_LEVEL,
    seedOnStart: e.SEED_ON_START === 'true',
    store:
      e.STORE === 'memory'
        ? { kind: 'memory' }
        : { kind: 'dynamodb', tableName: e.TABLE_NAME as string, region: e.AWS_REGION },
  };
}
