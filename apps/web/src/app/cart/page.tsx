import { cookies } from 'next/headers';
import { CartView } from '@/components/CartView';
import { CART_COOKIE, parseCartId } from '@/lib/cart-cookie';
import { serverApiClient } from '@/lib/server-api';

export const dynamic = 'force-dynamic';

export default async function CartPage() {
  const cartId = parseCartId((await cookies()).get(CART_COOKIE)?.value);
  const cart = cartId ? await serverApiClient().getCart(cartId) : null;
  return (
    <>
      <h1>Your cart</h1>
      <CartView cart={cart} />
    </>
  );
}
