import { describe, expect, it } from 'vitest';
import {
  AddCartItemRequestSchema,
  CartIdSchema,
  CartSchema,
  OrderSchema,
  PlaceOrderRequestSchema,
  ProductSchema,
  MAX_ITEM_QUANTITY,
  cartTotalCents,
} from './index.js';

const product = {
  id: 'p-1',
  name: 'Ceramic Mug',
  description: 'A sturdy mug.',
  priceCents: 1299,
  imageUrl: 'https://example.com/mug.png',
};

describe('ProductSchema', () => {
  it('accepts a valid product', () => {
    expect(ProductSchema.parse(product)).toEqual(product);
  });

  it('allows a product without an image', () => {
    const { imageUrl: _imageUrl, ...withoutImage } = product;
    expect(ProductSchema.safeParse(withoutImage).success).toBe(true);
  });

  it.each([
    ['negative price', { priceCents: -1 }],
    ['fractional price', { priceCents: 1.5 }],
    ['empty name', { name: '' }],
    ['empty id', { id: '' }],
  ])('rejects %s', (_label, override) => {
    expect(ProductSchema.safeParse({ ...product, ...override }).success).toBe(false);
  });
});

describe('CartIdSchema', () => {
  it('accepts a uuid', () => {
    expect(CartIdSchema.safeParse('3f0d2a52-8a9b-4c6e-9f43-0d1c1b9c2a11').success).toBe(true);
  });

  it.each(['', 'has spaces', 'a'.repeat(65), '../etc/passwd'])('rejects %j', (value) => {
    expect(CartIdSchema.safeParse(value).success).toBe(false);
  });
});

describe('AddCartItemRequestSchema', () => {
  it('accepts a product id and quantity', () => {
    expect(AddCartItemRequestSchema.parse({ productId: 'p-1', quantity: 2 })).toEqual({
      productId: 'p-1',
      quantity: 2,
    });
  });

  it('defaults the quantity to 1', () => {
    expect(AddCartItemRequestSchema.parse({ productId: 'p-1' }).quantity).toBe(1);
  });

  it.each([0, -1, 1.5, MAX_ITEM_QUANTITY + 1])('rejects quantity %d', (quantity) => {
    expect(AddCartItemRequestSchema.safeParse({ productId: 'p-1', quantity }).success).toBe(false);
  });

  it('rejects a missing product id', () => {
    expect(AddCartItemRequestSchema.safeParse({ quantity: 1 }).success).toBe(false);
  });
});

describe('PlaceOrderRequestSchema', () => {
  it('requires a valid cart id', () => {
    expect(PlaceOrderRequestSchema.safeParse({ cartId: 'cart-1' }).success).toBe(true);
    expect(PlaceOrderRequestSchema.safeParse({}).success).toBe(false);
    expect(PlaceOrderRequestSchema.safeParse({ cartId: 'bad id' }).success).toBe(false);
  });
});

describe('CartSchema and OrderSchema', () => {
  const items = [
    { productId: 'p-1', name: 'Ceramic Mug', unitPriceCents: 1299, quantity: 2 },
    { productId: 'p-2', name: 'Notebook', unitPriceCents: 500, quantity: 1 },
  ];

  it('computes the cart total', () => {
    expect(cartTotalCents(items)).toBe(3098);
    expect(cartTotalCents([])).toBe(0);
  });

  it('accepts a cart', () => {
    const cart = { id: 'cart-1', items, totalCents: 3098 };
    expect(CartSchema.parse(cart)).toEqual(cart);
  });

  it('accepts a confirmed order', () => {
    const order = {
      id: 'order-1',
      cartId: 'cart-1',
      items,
      totalCents: 3098,
      status: 'confirmed',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    expect(OrderSchema.parse(order)).toEqual(order);
  });

  it('rejects an order with an unknown status or bad timestamp', () => {
    const base = { id: 'o', cartId: 'c', items, totalCents: 3098, createdAt: '2026-01-01T00:00:00.000Z' };
    expect(OrderSchema.safeParse({ ...base, status: 'lost' }).success).toBe(false);
    expect(OrderSchema.safeParse({ ...base, status: 'confirmed', createdAt: 'yesterday' }).success).toBe(false);
  });
});
