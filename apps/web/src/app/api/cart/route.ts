import { type NextRequest, NextResponse } from 'next/server';
import { readCartId } from '@/lib/cart-cookie';
import { upstreamFailure } from '@/lib/route-responses';
import { serverApiClient } from '@/lib/server-api';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest): Promise<NextResponse> {
  const cartId = readCartId(request);
  if (!cartId) {
    return NextResponse.json({ cart: null });
  }
  try {
    return NextResponse.json({ cart: await serverApiClient().getCart(cartId) });
  } catch (error) {
    return upstreamFailure(error, 'get_cart');
  }
}
