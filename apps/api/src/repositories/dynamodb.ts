import { ConditionalCheckFailedException, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import {
  type DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import { type Cart, CartSchema, type Order, type Product, ProductSchema } from '@shop/contracts';
import { CartConflictError } from '../errors.js';
import type { ShopRepository } from '../repository.js';

// Single-table layout: all products share one partition so the catalog is a single Query.
const CATALOG_PK = 'CATALOG';
const PRODUCT_PREFIX = 'PRODUCT#';
const productKey = (id: string) => ({ pk: CATALOG_PK, sk: `${PRODUCT_PREFIX}${id}` });
const cartKey = (id: string) => ({ pk: `CART#${id}`, sk: 'CART' });
const orderKey = (id: string) => ({ pk: `ORDER#${id}`, sk: 'ORDER' });

export class DynamoDbShopRepository implements ShopRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async listProducts(): Promise<Product[]> {
    const products: Product[] = [];
    let startKey: Record<string, unknown> | undefined;
    do {
      const page = await this.client.send(
        new QueryCommand({
          TableName: this.tableName,
          KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
          ExpressionAttributeValues: { ':pk': CATALOG_PK, ':prefix': PRODUCT_PREFIX },
          ExclusiveStartKey: startKey,
        }),
      );
      for (const item of page.Items ?? []) {
        products.push(ProductSchema.parse(item));
      }
      startKey = page.LastEvaluatedKey;
    } while (startKey);
    return products;
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const { Item } = await this.client.send(new GetCommand({ TableName: this.tableName, Key: productKey(id) }));
    return Item ? ProductSchema.parse(Item) : undefined;
  }

  async putProductIfAbsent(product: Product): Promise<boolean> {
    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tableName,
          Item: { ...productKey(product.id), ...product },
          ConditionExpression: 'attribute_not_exists(pk)',
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        return false;
      }
      throw error;
    }
  }

  async getCart(cartId: string): Promise<Cart | undefined> {
    const { Item } = await this.client.send(new GetCommand({ TableName: this.tableName, Key: cartKey(cartId) }));
    return Item ? CartSchema.parse({ id: cartId, items: Item.items, totalCents: Item.totalCents }) : undefined;
  }

  async saveCart(cart: Cart): Promise<void> {
    await this.client.send(
      new PutCommand({
        TableName: this.tableName,
        Item: {
          ...cartKey(cart.id),
          items: cart.items,
          totalCents: cart.totalCents,
          updatedAt: new Date().toISOString(),
        },
      }),
    );
  }

  async placeOrder(order: Order): Promise<void> {
    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.tableName,
                Item: { ...orderKey(order.id), ...order },
                ConditionExpression: 'attribute_not_exists(pk)',
              },
            },
            {
              Delete: {
                TableName: this.tableName,
                Key: cartKey(order.cartId),
                ConditionExpression: 'attribute_exists(pk)',
              },
            },
          ],
        }),
      );
    } catch (error) {
      if (error instanceof TransactionCanceledException) {
        throw new CartConflictError(order.cartId);
      }
      throw error;
    }
  }
}
