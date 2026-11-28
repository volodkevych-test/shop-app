import type { Product } from '@shop/contracts';
import type { ShopRepository } from './repository.js';

export const SEED_PRODUCTS: readonly Product[] = [
  { id: 'ceramic-mug', name: 'Ceramic Mug', description: 'A 350 ml stoneware mug with a matte glaze.', priceCents: 1400 },
  { id: 'linen-tote', name: 'Linen Tote Bag', description: 'A roomy tote made from washed linen.', priceCents: 2200 },
  { id: 'dot-notebook', name: 'Dot Grid Notebook', description: 'A5, 160 pages of 100 gsm paper.', priceCents: 1600 },
  { id: 'gel-pen-set', name: 'Gel Pen Set', description: 'Five quick-drying 0.5 mm gel pens.', priceCents: 900 },
  { id: 'desk-plant', name: 'Desk Plant', description: 'A small succulent in a concrete pot.', priceCents: 1800 },
  { id: 'wool-socks', name: 'Wool Socks', description: 'Warm merino socks, one size.', priceCents: 1500 },
  { id: 'water-bottle', name: 'Steel Water Bottle', description: 'Insulated 750 ml bottle.', priceCents: 2800 },
  { id: 'cork-coasters', name: 'Cork Coasters', description: 'A set of four natural cork coasters.', priceCents: 800 },
];

/** Inserts any missing seed products without overwriting existing ones. Returns the number inserted. */
export async function seedCatalog(repository: ShopRepository): Promise<number> {
  let inserted = 0;
  for (const product of SEED_PRODUCTS) {
    if (await repository.putProductIfAbsent(product)) {
      inserted += 1;
    }
  }
  return inserted;
}
