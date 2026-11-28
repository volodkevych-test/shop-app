import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ApiError, createApiClient } from '@/lib/api-client';
import { API_URL, cart, mug, order, tote } from './fixtures';

const server = setupServer();
const client = createApiClient(API_URL);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('api client', () => {
  it('lists products', async () => {
    server.use(http.get(`${API_URL}/api/products`, () => HttpResponse.json({ products: [mug, tote] })));
    expect(await client.listProducts()).toEqual([mug, tote]);
  });

  it('gets a product and returns null when it is missing', async () => {
    server.use(
      http.get(`${API_URL}/api/products/:id`, ({ params }) =>
        params.id === mug.id
          ? HttpResponse.json(mug)
          : HttpResponse.json({ error: 'not_found', message: 'nope' }, { status: 404 }),
      ),
    );
    expect(await client.getProduct(mug.id)).toEqual(mug);
    expect(await client.getProduct('missing')).toBeNull();
  });

  it('url-encodes path parameters', async () => {
    let seenPath = '';
    server.use(
      http.get(`${API_URL}/api/products/:id`, ({ request }) => {
        seenPath = new URL(request.url).pathname;
        return HttpResponse.json(mug);
      }),
    );
    await client.getProduct('a/b');
    expect(seenPath).toBe('/api/products/a%2Fb');
  });

  it('gets a cart and returns null when it is missing', async () => {
    server.use(
      http.get(`${API_URL}/api/cart/:cartId`, ({ params }) =>
        params.cartId === cart.id ? HttpResponse.json(cart) : new HttpResponse(null, { status: 404 }),
      ),
    );
    expect(await client.getCart(cart.id)).toEqual(cart);
    expect(await client.getCart('other')).toBeNull();
  });

  it('adds an item with a JSON body', async () => {
    let body: unknown;
    server.use(
      http.post(`${API_URL}/api/cart/:cartId/items`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(cart);
      }),
    );
    expect(await client.addCartItem('cart-1', { productId: mug.id, quantity: 2 })).toEqual(cart);
    expect(body).toEqual({ productId: mug.id, quantity: 2 });
  });

  it('places an order', async () => {
    server.use(http.post(`${API_URL}/api/orders`, () => HttpResponse.json(order, { status: 201 })));
    expect(await client.placeOrder({ cartId: 'cart-1' })).toEqual(order);
  });

  it('throws ApiError with the upstream status and message', async () => {
    server.use(
      http.post(`${API_URL}/api/orders`, () =>
        HttpResponse.json({ error: 'not_found', message: "cart 'x' was not found" }, { status: 404 }),
      ),
    );
    const error = await client.placeOrder({ cartId: 'x' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 404, message: "cart 'x' was not found" });
  });

  it('rejects responses that do not match the contract', async () => {
    server.use(http.get(`${API_URL}/api/products`, () => HttpResponse.json({ products: [{ id: 1 }] })));
    await expect(client.listProducts()).rejects.toThrow();
  });

  it('throws ApiError on server errors', async () => {
    server.use(http.get(`${API_URL}/api/products`, () => new HttpResponse('boom', { status: 500 })));
    await expect(client.listProducts()).rejects.toMatchObject({ status: 500 });
  });
});
