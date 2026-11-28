import Fastify, { type FastifyError, type FastifyInstance, type FastifyServerOptions } from 'fastify';
import { AddCartItemRequestSchema, CartIdSchema, PlaceOrderRequestSchema } from '@shop/contracts';
import type { z } from 'zod';
import { BadRequestError, CartConflictError, NotFoundError } from './errors.js';
import type { ShopRepository } from './repository.js';
import { ShopService } from './shop-service.js';

const BODY_LIMIT_BYTES = 16 * 1024;

export interface AppOptions {
  repository: ShopRepository;
  logger: FastifyServerOptions['logger'];
}

function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue?.path.join('.') || 'value';
    throw new BadRequestError(`${path}: ${issue?.message ?? 'invalid'}`);
  }
  return result.data;
}

export function buildApp({ repository, logger }: AppOptions): FastifyInstance {
  const app = Fastify({ logger, bodyLimit: BODY_LIMIT_BYTES });
  const shop = new ShopService(repository);

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof NotFoundError) {
      return reply.code(404).send({ error: 'not_found', message: error.message });
    }
    if (error instanceof BadRequestError) {
      return reply.code(400).send({ error: 'bad_request', message: error.message });
    }
    if (error instanceof CartConflictError) {
      return reply.code(409).send({ error: 'conflict', message: error.message });
    }
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ error: 'bad_request', message: error.message });
    }
    request.log.error({ err: error }, 'unhandled error');
    return reply.code(500).send({ error: 'internal_error', message: 'Internal server error' });
  });

  app.setNotFoundHandler((request, reply) =>
    reply.code(404).send({ error: 'not_found', message: `route ${request.method} ${request.url} not found` }),
  );

  // Load balancer health checks are frequent; keep them out of the info-level request log.
  app.get('/health', { logLevel: 'warn' }, async () => ({ status: 'ok' }));

  app.get('/api/products', async () => ({ products: await shop.listProducts() }));

  app.get<{ Params: { id: string } }>('/api/products/:id', async (request) =>
    shop.getProduct(request.params.id),
  );

  app.get<{ Params: { cartId: string } }>('/api/cart/:cartId', async (request) =>
    shop.getCart(parse(CartIdSchema, request.params.cartId)),
  );

  app.post<{ Params: { cartId: string } }>('/api/cart/:cartId/items', async (request) => {
    const cartId = parse(CartIdSchema, request.params.cartId);
    const body = parse(AddCartItemRequestSchema, request.body);
    return shop.addItem(cartId, body);
  });

  app.post('/api/orders', async (request, reply) => {
    const { cartId } = parse(PlaceOrderRequestSchema, request.body);
    const order = await shop.placeOrder(cartId);
    request.log.info({ orderId: order.id, cartId, totalCents: order.totalCents }, 'order placed');
    return reply.code(201).send(order);
  });

  return app;
}
