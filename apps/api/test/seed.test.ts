import { describe, expect, it } from 'vitest';
import { ProductSchema } from '@shop/contracts';
import { InMemoryShopRepository } from '../src/repositories/memory.js';
import { SEED_PRODUCTS, seedCatalog } from '../src/seed.js';

describe('seedCatalog', () => {
  it('ships about eight valid products with unique ids', () => {
    expect(SEED_PRODUCTS.length).toBe(8);
    for (const product of SEED_PRODUCTS) {
      expect(ProductSchema.safeParse(product).success).toBe(true);
    }
    expect(new Set(SEED_PRODUCTS.map((p) => p.id)).size).toBe(SEED_PRODUCTS.length);
  });

  it('inserts every product into an empty catalog', async () => {
    const repository = new InMemoryShopRepository();
    const inserted = await seedCatalog(repository);
    expect(inserted).toBe(SEED_PRODUCTS.length);
    expect(await repository.listProducts()).toHaveLength(SEED_PRODUCTS.length);
  });

  it('is idempotent and never overwrites existing products', async () => {
    const first = SEED_PRODUCTS[0]!;
    const edited = { ...first, priceCents: first.priceCents + 1 };
    const repository = new InMemoryShopRepository([edited]);

    expect(await seedCatalog(repository)).toBe(SEED_PRODUCTS.length - 1);
    expect(await seedCatalog(repository)).toBe(0);
    expect(await repository.getProduct(first.id)).toEqual(edited);
  });
});
