import { randomUUID } from 'node:crypto';
import { AddCartItemRequestSchema } from '@shop/contracts';
import { type NextRequest, NextResponse } from 'next/server';
import { readCartId, setCartCookie } from '@/lib/cart-cookie';
import { badRequest, readJson, upstreamFailure } from '@/lib/route-responses';
import { serverApiClient } from '@/lib/server-api';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const json = await readJson(request);
  if (!json.ok) {
    return badRequest('request body must be JSON');
  }
  const parsed = AddCartItemRequestSchema.safeParse(json.body);
  if (!parsed.success) {
    return badRequest(parsed.error.issues[0]?.message ?? 'invalid request');
  }

  const existingCartId = readCartId(request);
  const cartId = existingCartId ?? randomUUID();
  try {
    const cart = await serverApiClient().addCartItem(cartId, parsed.data);
    const response = NextResponse.json(cart);
    if (cartId !== existingCartId) {
      setCartCookie(request, response, cartId);
    }
    return response;
  } catch (error) {
    return upstreamFailure(error, 'add_cart_item');
  }
}
