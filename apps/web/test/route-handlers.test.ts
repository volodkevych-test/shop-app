import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as health } from '@/app/api/health/route';
import { GET as getCart } from '@/app/api/cart/route';
import { POST as addItem } from '@/app/api/cart/items/route';
import { POST as placeOrder } from '@/app/api/orders/route';
import { CART_COOKIE } from '@/lib/cart-cookie';
import { API_URL, cart, mug, order } from './fixtures';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => vi.stubEnv('API_URL', API_URL));
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllEnvs();
});
afterAll(() => server.close());

function request(path: string, init: { method?: string; body?: unknown; cartId?: string; rawBody?: string } = {}) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (init.cartId) {
    headers.set('cookie', `${CART_COOKIE}=${init.cartId}`);
  }
  return new NextRequest(`http://shop.test${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.rawBody ?? (init.body === undefined ? undefined : JSON.stringify(init.body)),
  });
}

describe('GET /api/health', () => {
  it('reports ok without calling the API', async () => {
    const res = await health();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});

describe('POST /api/cart/items', () => {
  it('creates a cart id cookie when none exists', async () => {
    let upstreamCartId = '';
    server.use(
      http.post(`${API_URL}/api/cart/:cartId/items`, ({ params }) => {
        upstreamCartId = String(params.cartId);
        return HttpResponse.json({ ...cart, id: upstreamCartId });
      }),
    );

    const res = await addItem(request('/api/cart/items', { method: 'POST', body: { productId: mug.id } }));

    expect(res.status).toBe(200);
    expect(upstreamCartId).toMatch(/^[0-9a-f-]{36}$/);
    const cookie = res.cookies.get(CART_COOKIE);
    expect(cookie?.value).toBe(upstreamCartId);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('lax');
    expect(cookie?.path).toBe('/');
  });

  it('reuses the existing cart id', async () => {
    let upstreamCartId = '';
    server.use(
      http.post(`${API_URL}/api/cart/:cartId/items`, ({ params }) => {
        upstreamCartId = String(params.cartId);
        return HttpResponse.json(cart);
      }),
    );
    const res = await addItem(
      request('/api/cart/items', { method: 'POST', body: { productId: mug.id, quantity: 2 }, cartId: 'cart-1' }),
    );
    expect(res.status).toBe(200);
    expect(upstreamCartId).toBe('cart-1');
    expect(await res.json()).toEqual(cart);
  });

  it('replaces a tampered cart id cookie', async () => {
    let upstreamCartId = '';
    server.use(
      http.post(`${API_URL}/api/cart/:cartId/items`, ({ params }) => {
        upstreamCartId = String(params.cartId);
        return HttpResponse.json({ ...cart, id: upstreamCartId });
      }),
    );
    await addItem(request('/api/cart/items', { method: 'POST', body: { productId: mug.id }, cartId: '..%2F..' }));
    expect(upstreamCartId).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('returns 400 for an invalid body without calling the API', async () => {
    const res = await addItem(request('/api/cart/items', { method: 'POST', body: { quantity: 0 } }));
    expect(res.status).toBe(400);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await addItem(request('/api/cart/items', { method: 'POST', rawBody: '{oops' }));
    expect(res.status).toBe(400);
  });

  it('passes through client errors from the API', async () => {
    server.use(
      http.post(`${API_URL}/api/cart/:cartId/items`, () =>
        HttpResponse.json({ error: 'not_found', message: 'no such product' }, { status: 404 }),
      ),
    );
    const res = await addItem(request('/api/cart/items', { method: 'POST', body: { productId: 'x' } }));
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'not_found', message: 'no such product' });
  });

  it('maps API failures to 502', async () => {
    server.use(http.post(`${API_URL}/api/cart/:cartId/items`, () => new HttpResponse('boom', { status: 500 })));
    const res = await addItem(request('/api/cart/items', { method: 'POST', body: { productId: mug.id } }));
    expect(res.status).toBe(502);
  });
});

describe('GET /api/cart', () => {
  it('returns null without a cart cookie', async () => {
    const res = await getCart(request('/api/cart'));
    expect(await res.json()).toEqual({ cart: null });
  });

  it('returns the cart for the cookie', async () => {
    server.use(http.get(`${API_URL}/api/cart/cart-1`, () => HttpResponse.json(cart)));
    const res = await getCart(request('/api/cart', { cartId: 'cart-1' }));
    expect(await res.json()).toEqual({ cart });
  });

  it('returns null when the API does not know the cart', async () => {
    server.use(http.get(`${API_URL}/api/cart/cart-1`, () => new HttpResponse(null, { status: 404 })));
    const res = await getCart(request('/api/cart', { cartId: 'cart-1' }));
    expect(await res.json()).toEqual({ cart: null });
  });
});

describe('POST /api/orders', () => {
  it('places the order for the cookie cart and clears the cookie', async () => {
    let body: unknown;
    server.use(
      http.post(`${API_URL}/api/orders`, async ({ request: upstream }) => {
        body = await upstream.json();
        return HttpResponse.json(order, { status: 201 });
      }),
    );
    const res = await placeOrder(request('/api/orders', { method: 'POST', cartId: 'cart-1' }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(order);
    expect(body).toEqual({ cartId: 'cart-1' });
    expect(res.cookies.get(CART_COOKIE)?.value).toBe('');
  });

  it('returns 400 when there is no cart', async () => {
    const res = await placeOrder(request('/api/orders', { method: 'POST' }));
    expect(res.status).toBe(400);
  });
});

describe('POST /api/orders upstream failures', () => {
  it('passes through client errors and keeps the cookie', async () => {
    server.use(
      http.post(`${API_URL}/api/orders`, () =>
        HttpResponse.json({ error: 'bad_request', message: 'cart is empty' }, { status: 400 }),
      ),
    );
    const res = await placeOrder(request('/api/orders', { method: 'POST', cartId: 'cart-1' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'bad_request', message: 'cart is empty' });
    expect(res.cookies.get(CART_COOKIE)).toBeUndefined();
  });

  it('maps an unreachable API to 502', async () => {
    server.use(http.post(`${API_URL}/api/orders`, () => HttpResponse.error()));
    const res = await placeOrder(request('/api/orders', { method: 'POST', cartId: 'cart-1' }));
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: 'bad_gateway' });
  });
});

describe('GET /api/cart upstream failures', () => {
  it('maps API failures to 502', async () => {
    server.use(http.get(`${API_URL}/api/cart/cart-1`, () => new HttpResponse('boom', { status: 500 })));
    const res = await getCart(request('/api/cart', { cartId: 'cart-1' }));
    expect(res.status).toBe(502);
  });
});

describe('cart cookie security', () => {
  it('marks the cookie secure when the site is served over https', async () => {
    server.use(http.post(`${API_URL}/api/cart/:cartId/items`, () => HttpResponse.json(cart)));
    const res = await addItem(
      new NextRequest('https://shop.test/api/cart/items', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ productId: mug.id }),
      }),
    );
    expect(res.cookies.get(CART_COOKIE)?.secure).toBe(true);
  });

  it('does not mark the cookie secure over plain http', async () => {
    server.use(http.post(`${API_URL}/api/cart/:cartId/items`, () => HttpResponse.json(cart)));
    const res = await addItem(request('/api/cart/items', { method: 'POST', body: { productId: mug.id } }));
    expect(res.cookies.get(CART_COOKIE)?.secure).toBeFalsy();
  });
});
