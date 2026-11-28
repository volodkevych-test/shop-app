import { CartIdSchema } from '@shop/contracts';
import type { NextRequest, NextResponse } from 'next/server';

export const CART_COOKIE = 'shop_cart';
const CART_COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

/** Returns the cart id from the cookie, or undefined when it is missing or not a valid cart id. */
export function parseCartId(value: string | undefined): string | undefined {
  const parsed = CartIdSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function readCartId(request: NextRequest): string | undefined {
  return parseCartId(request.cookies.get(CART_COOKIE)?.value);
}

export function setCartCookie(request: NextRequest, response: NextResponse, cartId: string): void {
  response.cookies.set({
    name: CART_COOKIE,
    value: cartId,
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    // Load balancers may terminate TLS, so trust the forwarded protocol as well as the request URL.
    secure: request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https',
    maxAge: CART_COOKIE_MAX_AGE_SECONDS,
  });
}

export function clearCartCookie(response: NextResponse): void {
  response.cookies.delete(CART_COOKIE);
}
