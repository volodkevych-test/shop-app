// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import CatalogPage, { dynamic as catalogDynamic } from '@/app/page';
import ProductPage from '@/app/products/[id]/page';
import CartPage from '@/app/cart/page';
import { CART_COOKIE } from '@/lib/cart-cookie';
import { API_URL, cart, mug, tote } from './fixtures';

const cookieJar = new Map<string, string>();
const NOT_FOUND = new Error('NEXT_NOT_FOUND');

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  notFound: () => {
    throw NOT_FOUND;
  },
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name) } : undefined),
  }),
}));

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => vi.stubEnv('API_URL', API_URL));
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllEnvs();
  cookieJar.clear();
});
afterAll(() => server.close());

describe('catalog page', () => {
  it('is rendered per request, never at build time', () => {
    expect(catalogDynamic).toBe('force-dynamic');
  });

  it('lists the products from the API', async () => {
    server.use(http.get(`${API_URL}/api/products`, () => HttpResponse.json({ products: [mug, tote] })));
    render(await CatalogPage());
    expect(screen.getAllByTestId('product-card')).toHaveLength(2);
  });
});

describe('product page', () => {
  it('renders the product', async () => {
    server.use(http.get(`${API_URL}/api/products/${mug.id}`, () => HttpResponse.json(mug)));
    render(await ProductPage({ params: Promise.resolve({ id: mug.id }) }));
    expect(screen.getByTestId('product-name')).toHaveTextContent('Ceramic Mug');
  });

  it('shows not found for an unknown product', async () => {
    server.use(http.get(`${API_URL}/api/products/:id`, () => new HttpResponse(null, { status: 404 })));
    await expect(ProductPage({ params: Promise.resolve({ id: 'missing' }) })).rejects.toBe(NOT_FOUND);
  });
});

describe('cart page', () => {
  it('shows an empty cart without a cookie and does not call the API', async () => {
    render(await CartPage());
    expect(screen.getByTestId('cart-empty')).toBeInTheDocument();
  });

  it('shows the cart for the cookie', async () => {
    cookieJar.set(CART_COOKIE, cart.id);
    server.use(http.get(`${API_URL}/api/cart/${cart.id}`, () => HttpResponse.json(cart)));
    render(await CartPage());
    expect(screen.getByTestId('cart-item-name')).toHaveTextContent('Ceramic Mug');
  });

  it('shows an empty cart when the API no longer knows the cart', async () => {
    cookieJar.set(CART_COOKIE, cart.id);
    server.use(http.get(`${API_URL}/api/cart/${cart.id}`, () => new HttpResponse(null, { status: 404 })));
    render(await CartPage());
    expect(screen.getByTestId('cart-empty')).toBeInTheDocument();
  });
});
