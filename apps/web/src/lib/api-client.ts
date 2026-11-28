import {
  type AddCartItemRequest,
  type Cart,
  CartSchema,
  ErrorResponseSchema,
  type Order,
  OrderSchema,
  type PlaceOrderRequest,
  type Product,
  ProductListSchema,
  ProductSchema,
} from '@shop/contracts';
import type { z } from 'zod';

const NOT_FOUND = 404;
const REQUEST_TIMEOUT_MS = 5_000;

/** An error response from the shop API, keeping its status and error code. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isClientError(): boolean {
    return this.status >= 400 && this.status < 500;
  }
}

export interface ApiClient {
  listProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | null>;
  getCart(cartId: string): Promise<Cart | null>;
  addCartItem(cartId: string, request: AddCartItemRequest): Promise<Cart>;
  placeOrder(request: PlaceOrderRequest): Promise<Order>;
}

async function toApiError(response: Response): Promise<ApiError> {
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = ErrorResponseSchema.safeParse(body);
  return parsed.success
    ? new ApiError(response.status, parsed.data.error, parsed.data.message)
    : new ApiError(response.status, 'upstream_error', `API responded with status ${response.status}`);
}

export function createApiClient(baseUrl: string): ApiClient {
  const root = baseUrl.replace(/\/+$/, '');

  async function call<T extends z.ZodType>(
    schema: T,
    path: string,
    init: { method?: 'GET' | 'POST'; body?: unknown } = {},
  ): Promise<z.infer<T>> {
    const response = await fetch(`${root}${path}`, {
      method: init.method ?? 'GET',
      headers: init.body === undefined ? undefined : { 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw await toApiError(response);
    }
    return schema.parse(await response.json());
  }

  async function orNull<T>(promise: Promise<T>): Promise<T | null> {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof ApiError && error.status === NOT_FOUND) {
        return null;
      }
      throw error;
    }
  }

  const segment = encodeURIComponent;

  return {
    listProducts: async () => (await call(ProductListSchema, '/api/products')).products,
    getProduct: (id) => orNull(call(ProductSchema, `/api/products/${segment(id)}`)),
    getCart: (cartId) => orNull(call(CartSchema, `/api/cart/${segment(cartId)}`)),
    addCartItem: (cartId, request) =>
      call(CartSchema, `/api/cart/${segment(cartId)}/items`, { method: 'POST', body: request }),
    placeOrder: (request) => call(OrderSchema, '/api/orders', { method: 'POST', body: request }),
  };
}
