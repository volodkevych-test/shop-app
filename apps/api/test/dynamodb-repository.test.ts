import { ConditionalCheckFailedException, DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Cart, Order, Product } from '@shop/contracts';
import { DynamoDbShopRepository } from '../src/repositories/dynamodb.js';
import { CartConflictError } from '../src/errors.js';

const TABLE = 'shop-test';
const ddb = mockClient(DynamoDBDocumentClient);

const mug: Product = { id: 'mug', name: 'Ceramic Mug', description: 'A mug.', priceCents: 1200 };
const pen: Product = { id: 'pen', name: 'Gel Pen', description: 'A pen.', priceCents: 250 };
const cart: Cart = {
  id: 'c-1',
  items: [{ productId: 'mug', name: 'Ceramic Mug', unitPriceCents: 1200, quantity: 2 }],
  totalCents: 2400,
};

function makeRepository() {
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'us-west-2' }));
  return new DynamoDbShopRepository(client, TABLE);
}

describe('DynamoDbShopRepository', () => {
  beforeEach(() => {
    ddb.reset();
  });

  it('lists products from the catalog partition across pages', async () => {
    ddb
      .on(QueryCommand)
      .resolvesOnce({
        Items: [{ pk: 'CATALOG', sk: 'PRODUCT#mug', ...mug }],
        LastEvaluatedKey: { pk: 'CATALOG', sk: 'PRODUCT#mug' },
      })
      .resolvesOnce({ Items: [{ pk: 'CATALOG', sk: 'PRODUCT#pen', ...pen }] });

    const products = await makeRepository().listProducts();

    expect(products).toEqual([mug, pen]);
    const calls = ddb.commandCalls(QueryCommand);
    expect(calls).toHaveLength(2);
    expect(calls[0]!.args[0].input).toMatchObject({
      TableName: TABLE,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': 'CATALOG', ':prefix': 'PRODUCT#' },
    });
    expect(calls[1]!.args[0].input.ExclusiveStartKey).toEqual({ pk: 'CATALOG', sk: 'PRODUCT#mug' });
  });

  it('gets a product by key and strips storage attributes', async () => {
    ddb.on(GetCommand, { TableName: TABLE, Key: { pk: 'CATALOG', sk: 'PRODUCT#mug' } }).resolves({
      Item: { pk: 'CATALOG', sk: 'PRODUCT#mug', ...mug },
    });
    expect(await makeRepository().getProduct('mug')).toEqual(mug);
  });

  it('returns undefined for a missing product', async () => {
    ddb.on(GetCommand).resolves({});
    expect(await makeRepository().getProduct('nope')).toBeUndefined();
  });

  it('rejects a stored item that does not match the contract', async () => {
    ddb.on(GetCommand).resolves({ Item: { pk: 'CATALOG', sk: 'PRODUCT#x', id: 'x' } });
    await expect(makeRepository().getProduct('x')).rejects.toThrow();
  });

  it('puts a product only if absent', async () => {
    ddb.on(PutCommand).resolves({});
    expect(await makeRepository().putProductIfAbsent(mug)).toBe(true);
    expect(ddb.commandCalls(PutCommand)[0]!.args[0].input).toEqual({
      TableName: TABLE,
      Item: { pk: 'CATALOG', sk: 'PRODUCT#mug', ...mug },
      ConditionExpression: 'attribute_not_exists(pk)',
    });
  });

  it('reports false when the product already exists', async () => {
    ddb.on(PutCommand).rejects(new ConditionalCheckFailedException({ message: 'exists', $metadata: {} }));
    expect(await makeRepository().putProductIfAbsent(mug)).toBe(false);
  });

  it('propagates other put errors', async () => {
    ddb.on(PutCommand).rejects(new Error('throttled'));
    await expect(makeRepository().putProductIfAbsent(mug)).rejects.toThrow('throttled');
  });

  it('reads and writes carts', async () => {
    ddb.on(GetCommand, { TableName: TABLE, Key: { pk: 'CART#c-1', sk: 'CART' } }).resolves({
      Item: { pk: 'CART#c-1', sk: 'CART', items: cart.items, totalCents: 2400, updatedAt: 'x' },
    });
    ddb.on(PutCommand).resolves({});
    const repository = makeRepository();

    expect(await repository.getCart('c-1')).toEqual(cart);
    await repository.saveCart(cart);

    const put = ddb.commandCalls(PutCommand)[0]!.args[0].input;
    expect(put.TableName).toBe(TABLE);
    expect(put.Item).toMatchObject({ pk: 'CART#c-1', sk: 'CART', items: cart.items, totalCents: 2400 });
    expect(put.Item?.updatedAt).toEqual(expect.any(String));
  });

  it('returns undefined for a missing cart', async () => {
    ddb.on(GetCommand).resolves({});
    expect(await makeRepository().getCart('c-2')).toBeUndefined();
  });

  it('places an order atomically with the cart deletion', async () => {
    ddb.on(TransactWriteCommand).resolves({});
    const order: Order = {
      id: 'o-1',
      cartId: 'c-1',
      items: cart.items,
      totalCents: 2400,
      status: 'confirmed',
      createdAt: '2026-01-01T00:00:00.000Z',
    };

    await makeRepository().placeOrder(order);

    expect(ddb.commandCalls(TransactWriteCommand)[0]!.args[0].input).toEqual({
      TransactItems: [
        {
          Put: {
            TableName: TABLE,
            Item: { pk: 'ORDER#o-1', sk: 'ORDER', ...order },
            ConditionExpression: 'attribute_not_exists(pk)',
          },
        },
        {
          Delete: {
            TableName: TABLE,
            Key: { pk: 'CART#c-1', sk: 'CART' },
            ConditionExpression: 'attribute_exists(pk)',
          },
        },
      ],
    });
  });

  it('maps a cancelled transaction to a cart conflict', async () => {
    ddb
      .on(TransactWriteCommand)
      .rejects(new TransactionCanceledException({ message: 'cancelled', $metadata: {} }));
    const order: Order = {
      id: 'o-1',
      cartId: 'c-1',
      items: cart.items,
      totalCents: 2400,
      status: 'confirmed',
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    await expect(makeRepository().placeOrder(order)).rejects.toBeInstanceOf(CartConflictError);
  });
});
