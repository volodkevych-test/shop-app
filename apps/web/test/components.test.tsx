// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProductGrid } from '@/components/ProductGrid';
import { ProductDetail } from '@/components/ProductDetail';
import { CartView } from '@/components/CartView';
import { GENERIC_ERROR_MESSAGE } from '@/lib/client-errors';
import { formatPrice } from '@/lib/format';
import { cart, mug, order, tote } from './fixtures';

const push = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));

afterEach(() => {
  vi.restoreAllMocks();
  push.mockReset();
  refresh.mockReset();
});

function mockFetch(response: Response) {
  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(response);
}

describe('formatPrice', () => {
  it('formats cents as US dollars', () => {
    expect(formatPrice(1400)).toBe('$14.00');
    expect(formatPrice(5)).toBe('$0.05');
  });
});

describe('ProductGrid', () => {
  it('renders a linked card per product', () => {
    render(<ProductGrid products={[mug, tote]} />);
    const cards = screen.getAllByTestId('product-card');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]!).getByTestId('product-name')).toHaveTextContent('Ceramic Mug');
    expect(within(cards[0]!).getByTestId('product-price')).toHaveTextContent('$14.00');
    expect(within(cards[1]!).getByRole('link')).toHaveAttribute('href', '/products/linen-tote');
  });

  it('shows an empty state', () => {
    render(<ProductGrid products={[]} />);
    expect(screen.getByTestId('catalog-empty')).toBeInTheDocument();
  });
});

describe('ProductDetail', () => {
  it('shows the product and adds it to the cart', async () => {
    const fetchMock = mockFetch(Response.json(cart));
    render(<ProductDetail product={mug} />);

    expect(screen.getByTestId('product-name')).toHaveTextContent('Ceramic Mug');
    expect(screen.getByTestId('product-description')).toHaveTextContent('A stoneware mug.');
    await userEvent.click(screen.getByTestId('add-to-cart'));

    expect(fetchMock).toHaveBeenCalledWith('/api/cart/items', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ productId: 'ceramic-mug', quantity: 1 }),
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith('/cart'));
  });

  it('shows an error when adding fails', async () => {
    mockFetch(Response.json({ error: 'bad_request', message: 'too many' }, { status: 400 }));
    render(<ProductDetail product={mug} />);
    await userEvent.click(screen.getByTestId('add-to-cart'));
    expect(await screen.findByRole('alert')).toHaveTextContent('too many');
    expect(push).not.toHaveBeenCalled();
  });

  it('shows a generic error when the request cannot be sent', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('network down'));
    render(<ProductDetail product={mug} />);
    await userEvent.click(screen.getByTestId('add-to-cart'));
    expect(await screen.findByRole('alert')).toHaveTextContent(GENERIC_ERROR_MESSAGE);
    expect(screen.getByTestId('add-to-cart')).toBeEnabled();
  });
});

describe('CartView', () => {
  it('shows an empty cart', () => {
    render(<CartView cart={null} />);
    expect(screen.getByTestId('cart-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('place-order')).not.toBeInTheDocument();
  });

  it('lists items with the total', () => {
    render(<CartView cart={cart} />);
    const item = screen.getByTestId('cart-item');
    expect(within(item).getByTestId('cart-item-name')).toHaveTextContent('Ceramic Mug');
    expect(within(item).getByTestId('cart-item-quantity')).toHaveTextContent('2');
    expect(screen.getByTestId('cart-total')).toHaveTextContent('$28.00');
  });

  it('places the order and shows a confirmation', async () => {
    const fetchMock = mockFetch(Response.json(order, { status: 201 }));
    render(<CartView cart={cart} />);
    await userEvent.click(screen.getByTestId('place-order'));

    expect(fetchMock).toHaveBeenCalledWith('/api/orders', { method: 'POST' });
    const confirmation = await screen.findByTestId('order-confirmation');
    expect(within(confirmation).getByTestId('order-id')).toHaveTextContent('order-1');
    expect(within(confirmation).getByTestId('order-total')).toHaveTextContent('$28.00');
    expect(screen.queryByTestId('cart-item')).not.toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it('shows an error when the order fails', async () => {
    mockFetch(Response.json({ error: 'conflict', message: 'cart changed' }, { status: 409 }));
    render(<CartView cart={cart} />);
    await userEvent.click(screen.getByTestId('place-order'));
    expect(await screen.findByRole('alert')).toHaveTextContent('cart changed');
    expect(screen.queryByTestId('order-confirmation')).not.toBeInTheDocument();
  });
});
