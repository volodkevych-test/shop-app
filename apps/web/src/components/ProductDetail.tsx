'use client';

import type { Product } from '@shop/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GENERIC_ERROR_MESSAGE, errorMessage } from '@/lib/client-errors';
import { formatPrice } from '@/lib/format';

export function ProductDetail({ product }: { product: Product }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addToCart() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/cart/items', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ productId: product.id, quantity: 1 }),
      });
      if (!response.ok) {
        setError(await errorMessage(response));
        return;
      }
      router.push('/cart');
    } catch {
      setError(GENERIC_ERROR_MESSAGE);
    } finally {
      setPending(false);
    }
  }

  return (
    <article className="product" data-testid="product-detail">
      <h1 data-testid="product-name">{product.name}</h1>
      <p data-testid="product-description">{product.description}</p>
      <p className="price" data-testid="product-price">
        {formatPrice(product.priceCents)}
      </p>
      <button type="button" data-testid="add-to-cart" onClick={addToCart} disabled={pending}>
        {pending ? 'Adding…' : 'Add to cart'}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </article>
  );
}
