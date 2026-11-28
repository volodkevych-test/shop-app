import { ProductGrid } from '@/components/ProductGrid';
import { serverApiClient } from '@/lib/server-api';

// API_URL only exists at runtime, so the catalog must never be prerendered at build time.
export const dynamic = 'force-dynamic';

export default async function CatalogPage() {
  const products = await serverApiClient().listProducts();
  return (
    <>
      <h1>Catalog</h1>
      <ProductGrid products={products} />
    </>
  );
}
