import { NextResponse } from 'next/server';
import { ApiError } from './api-client';

export function badRequest(message: string): NextResponse {
  return NextResponse.json({ error: 'bad_request', message }, { status: 400 });
}

/**
 * Client errors from the API are passed through so the UI can show them. Anything else (API down,
 * 5xx, a response that breaks the contract) becomes a 502 and is logged without the request body.
 */
export function upstreamFailure(error: unknown, action: string): NextResponse {
  if (error instanceof ApiError && error.isClientError) {
    return NextResponse.json({ error: error.code, message: error.message }, { status: error.status });
  }
  console.error(
    JSON.stringify({
      level: 'error',
      msg: 'shop API call failed',
      action,
      status: error instanceof ApiError ? error.status : undefined,
      err: error instanceof Error ? error.message : String(error),
    }),
  );
  return NextResponse.json({ error: 'bad_gateway', message: 'The shop is unavailable. Please try again.' }, { status: 502 });
}

export async function readJson(request: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}
