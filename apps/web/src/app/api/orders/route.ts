import { type NextRequest, NextResponse } from 'next/server';
import { clearCartCookie, readCartId } from '@/lib/cart-cookie';
import { badRequest, upstreamFailure } from '@/lib/route-responses';
import { serverApiClient } from '@/lib/server-api';

export const dynamic = 'force-dynamic';

const CREATED = 201;

export async function POST(request: NextRequest): Promise<NextResponse> {
  const cartId = readCartId(request);
  if (!cartId) {
    return badRequest('cart is empty');
  }
  try {
    const order = await serverApiClient().placeOrder({ cartId });
    const response = NextResponse.json(order, { status: CREATED });
    clearCartCookie(response);
    return response;
  } catch (error) {
    return upstreamFailure(error, 'place_order');
  }
}
