import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Product } from '@shop/contracts';
import { buildApp } from '../src/app.js';
import { InMemoryShopRepository } from '../src/repositories/memory.js';
import { CartConflictError } from '../src/errors.js';

const mug: Product = { id: 'mug', name: 'Ceramic Mug', description: 'A mug.', priceCents: 1200 };
const pen: Product = { id: 'pen', name: 'Gel Pen', description: 'A pen.', priceCents: 250 };

describe('api routes', () => {
  let repository: InMemoryShopRepository;
  let app: FastifyInstance;

  beforeEach(async () => {
    repository = new InMemoryShopRepository([mug, pen]);
    app = buildApp({ repository, logger: false });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
  });

  const addItem = (cartId: string, payload: unknown) =>
    app.inject({ method: 'POST', url: `/api/cart/${cartId}/items`, payload: payload as object });

  it('GET /health reports ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('GET /api/products lists the catalog', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/products' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ products: [mug, pen] });
  });

  it('GET /api/products/:id returns one product', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/products/pen' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(pen);
  });

  it('GET /api/products/:id returns 404 for an unknown product', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/products/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: 'not_found' });
  });

  it('GET /api/cart/:cartId returns 404 for an unknown cart', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/cart/c-1' });
    expect(res.statusCode).toBe(404);
  });

  it('GET /api/cart/:cartId returns 400 for a malformed cart id', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/cart/bad%20id' });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: 'bad_request' });
  });

  it('POST /api/cart/:cartId/items creates the cart and merges quantities', async () => {
    const first = await addItem('c-1', { productId: 'mug', quantity: 2 });
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual({
      id: 'c-1',
      items: [{ productId: 'mug', name: 'Ceramic Mug', unitPriceCents: 1200, quantity: 2 }],
      totalCents: 2400,
    });

    await addItem('c-1', { productId: 'pen' });
    const third = await addItem('c-1', { productId: 'mug', quantity: 1 });
    expect(third.json()).toEqual({
      id: 'c-1',
      items: [
        { productId: 'mug', name: 'Ceramic Mug', unitPriceCents: 1200, quantity: 3 },
        { productId: 'pen', name: 'Gel Pen', unitPriceCents: 250, quantity: 1 },
      ],
      totalCents: 3850,
    });

    const fetched = await app.inject({ method: 'GET', url: '/api/cart/c-1' });
    expect(fetched.json()).toEqual(third.json());
  });

  it.each([
    ['missing product id', { quantity: 1 }],
    ['zero quantity', { productId: 'mug', quantity: 0 }],
    ['string quantity', { productId: 'mug', quantity: 'two' }],
  ])('POST /api/cart/:cartId/items returns 400 for %s', async (_label, payload) => {
    const res = await addItem('c-1', payload);
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: 'bad_request' });
  });

  it('POST /api/cart/:cartId/items returns 400 for malformed JSON', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/cart/c-1/items',
      headers: { 'content-type': 'application/json' },
      payload: '{not json',
    });
    expect(res.statusCode).toBe(400);
  });

  it('POST /api/cart/:cartId/items returns 400 when the quantity limit is exceeded', async () => {
    await addItem('c-1', { productId: 'mug', quantity: 99 });
    const res = await addItem('c-1', { productId: 'mug', quantity: 1 });
    expect(res.statusCode).toBe(400);
  });

  it('POST /api/cart/:cartId/items returns 404 for an unknown product', async () => {
    const res = await addItem('c-1', { productId: 'nope' });
    expect(res.statusCode).toBe(404);
  });

  it('POST /api/orders places an order and empties the cart', async () => {
    await addItem('c-1', { productId: 'pen', quantity: 4 });
    const res = await app.inject({ method: 'POST', url: '/api/orders', payload: { cartId: 'c-1' } });
    expect(res.statusCode).toBe(201);
    const order = res.json();
    expect(order).toMatchObject({
      cartId: 'c-1',
      status: 'confirmed',
      totalCents: 1000,
      items: [{ productId: 'pen', quantity: 4 }],
    });
    expect(order.id).toEqual(expect.any(String));
    expect(Number.isNaN(Date.parse(order.createdAt))).toBe(false);
    expect(repository.orders.get(order.id)).toEqual(order);

    const cart = await app.inject({ method: 'GET', url: '/api/cart/c-1' });
    expect(cart.statusCode).toBe(404);
  });

  it('POST /api/orders returns 404 for an unknown cart', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/orders', payload: { cartId: 'c-404' } });
    expect(res.statusCode).toBe(404);
  });

  it('POST /api/orders returns 400 for an invalid body', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/orders', payload: { cartId: '' } });
    expect(res.statusCode).toBe(400);
  });

  it('POST /api/orders returns 409 when the cart was ordered concurrently', async () => {
    await addItem('c-1', { productId: 'pen' });
    repository.placeOrder = async () => {
      throw new CartConflictError('c-1');
    };
    const res = await app.inject({ method: 'POST', url: '/api/orders', payload: { cartId: 'c-1' } });
    expect(res.statusCode).toBe(409);
  });

  it('returns a generic 500 without leaking internal errors', async () => {
    repository.listProducts = async () => {
      throw new Error('secret connection string');
    };
    const res = await app.inject({ method: 'GET', url: '/api/products' });
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain('secret');
    expect(res.json()).toEqual({ error: 'internal_error', message: 'Internal server error' });
  });

  it('returns 404 JSON for unknown routes', async () => {
    const res = await app.inject({ method: 'GET', url: '/nope' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: 'not_found' });
  });
});
