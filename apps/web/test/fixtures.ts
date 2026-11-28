import type { Cart, Order, Product } from '@shop/contracts';

export const API_URL = 'http://api.test:8080';

export const mug: Product = {
  id: 'ceramic-mug',
  name: 'Ceramic Mug',
  description: 'A stoneware mug.',
  priceCents: 1400,
};
export const tote: Product = { id: 'linen-tote', name: 'Linen Tote Bag', description: 'A tote.', priceCents: 2200 };

export const cart: Cart = {
  id: 'cart-1',
  items: [{ productId: 'ceramic-mug', name: 'Ceramic Mug', unitPriceCents: 1400, quantity: 2 }],
  totalCents: 2800,
};

export const order: Order = {
  id: 'order-1',
  cartId: 'cart-1',
  items: cart.items,
  totalCents: 2800,
  status: 'confirmed',
  createdAt: '2026-01-01T00:00:00.000Z',
};
