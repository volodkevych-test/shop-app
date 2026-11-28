import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { buildApp } from './app.js';
import { type StoreConfig, loadConfig } from './config.js';
import { DynamoDbShopRepository } from './repositories/dynamodb.js';
import { InMemoryShopRepository } from './repositories/memory.js';
import type { ShopRepository } from './repository.js';
import { seedCatalog } from './seed.js';

function createRepository(store: StoreConfig): ShopRepository {
  if (store.kind === 'memory') {
    return new InMemoryShopRepository();
  }
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: store.region }));
  return new DynamoDbShopRepository(client, store.tableName);
}

async function main(): Promise<void> {
  const config = loadConfig(process.env);
  const repository = createRepository(config.store);
  const app = buildApp({ repository, logger: { level: config.logLevel, base: { service: 'shop-api' } } });

  if (config.seedOnStart) {
    const inserted = await seedCatalog(repository);
    app.log.info({ inserted, store: config.store.kind }, 'catalog seeded');
  }

  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.once(signal, () => {
      app.log.info({ signal }, 'shutting down');
      void app.close().then(() => process.exit(0));
    });
  }

  await app.listen({ host: config.host, port: config.port });
}

main().catch((error: unknown) => {
  console.error(JSON.stringify({ level: 'fatal', msg: 'api failed to start', err: String(error) }));
  process.exit(1);
});
