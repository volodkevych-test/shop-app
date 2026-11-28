import type { Product } from '@shop/contracts';
import Link from 'next/link';
import { formatPrice } from '@/lib/format';

export function ProductGrid({ products }: { products: readonly Product[] }) {
  if (products.length === 0) {
    return (
      <p data-testid="catalog-empty" className="empty">
        No products are available right now.
      </p>
    );
  }
  return (
    <ul className="grid" data-testid="product-grid">
      {products.map((product) => (
        <li key={product.id} className="card" data-testid="product-card">
          <Link href={`/products/${encodeURIComponent(product.id)}`}>
            <span className="card-name" data-testid="product-name">
              {product.name}
            </span>
            <span className="card-price" data-testid="product-price">
              {formatPrice(product.priceCents)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
