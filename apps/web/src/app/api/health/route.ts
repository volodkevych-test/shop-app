import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

// Must not depend on the API, so a slow or failing API cannot take the web tier out of the load balancer.
export function GET(): NextResponse {
  return NextResponse.json({ status: 'ok' });
}
