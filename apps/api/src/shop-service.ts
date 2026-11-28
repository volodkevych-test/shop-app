import { randomUUID } from 'node:crypto';
import {
  type AddCartItemRequest,
  type Cart,
  MAX_ITEM_QUANTITY,
  type Order,
  type Product,
  cartTotalCents,
} from '@shop/contracts';
import { BadRequestError, NotFoundError } from './errors.js';
import type { ShopRepository } from './repository.js';

export class ShopService {
  constructor(private readonly repository: ShopRepository) {}

  listProducts(): Promise<Product[]> {
    return this.repository.listProducts();
  }

  async getProduct(id: string): Promise<Product> {
    const product = await this.repository.getProduct(id);
    if (!product) {
      throw new NotFoundError('product', id);
    }
    return product;
  }

  async getCart(cartId: string): Promise<Cart> {
    const cart = await this.repository.getCart(cartId);
    if (!cart) {
      throw new NotFoundError('cart', cartId);
    }
    return cart;
  }

  async addItem(cartId: string, request: AddCartItemRequest): Promise<Cart> {
    const product = await this.getProduct(request.productId);
    const existing = (await this.repository.getCart(cartId)) ?? { id: cartId, items: [], totalCents: 0 };

    const current = existing.items.find((item) => item.productId === product.id);
    const quantity = (current?.quantity ?? 0) + request.quantity;
    if (quantity > MAX_ITEM_QUANTITY) {
      throw new BadRequestError(`at most ${MAX_ITEM_QUANTITY} of one product per cart`);
    }

    const line = { productId: product.id, name: product.name, unitPriceCents: product.priceCents, quantity };
    const items = current
      ? existing.items.map((item) => (item.productId === product.id ? line : item))
      : [...existing.items, line];
    const cart: Cart = { id: cartId, items, totalCents: cartTotalCents(items) };

    await this.repository.saveCart(cart);
    return cart;
  }

  async placeOrder(cartId: string): Promise<Order> {
    const cart = await this.getCart(cartId);
    if (cart.items.length === 0) {
      throw new BadRequestError('cart is empty');
    }
    const order: Order = {
      id: randomUUID(),
      cartId,
      items: cart.items,
      totalCents: cartTotalCents(cart.items),
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };
    await this.repository.placeOrder(order);
    return order;
  }
}
