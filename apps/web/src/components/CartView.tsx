'use client';

import { type Cart, type Order, OrderSchema } from '@shop/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GENERIC_ERROR_MESSAGE, errorMessage } from '@/lib/client-errors';
import { formatPrice } from '@/lib/format';

function OrderConfirmation({ order }: { order: Order }) {
  return (
    <section className="confirmation" data-testid="order-confirmation">
      <h2>Thank you for your order</h2>
      <p>
        Order number <strong data-testid="order-id">{order.id}</strong>
      </p>
      <p>
        Total <strong data-testid="order-total">{formatPrice(order.totalCents)}</strong>
      </p>
    </section>
  );
}

export function CartView({ cart }: { cart: Cart | null }) {
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function placeOrder() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/orders', { method: 'POST' });
      if (!response.ok) {
        setError(await errorMessage(response));
        return;
      }
      setOrder(OrderSchema.parse(await response.json()));
      // The cart cookie is cleared by the order route; refresh so the header and server data follow.
      router.refresh();
    } catch {
      setError(GENERIC_ERROR_MESSAGE);
    } finally {
      setPending(false);
    }
  }

  if (order) {
    return <OrderConfirmation order={order} />;
  }

  if (!cart || cart.items.length === 0) {
    return (
      <p className="empty" data-testid="cart-empty">
        Your cart is empty.
      </p>
    );
  }

  return (
    <section data-testid="cart">
      <ul className="cart-items">
        {cart.items.map((item) => (
          <li key={item.productId} className="cart-item" data-testid="cart-item">
            <span data-testid="cart-item-name">{item.name}</span>
            <span>
              Qty <span data-testid="cart-item-quantity">{item.quantity}</span>
            </span>
            <span>{formatPrice(item.unitPriceCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="total">
        Total <strong data-testid="cart-total">{formatPrice(cart.totalCents)}</strong>
      </p>
      <button type="button" data-testid="place-order" onClick={placeOrder} disabled={pending}>
        {pending ? 'Placing order…' : 'Place order'}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
