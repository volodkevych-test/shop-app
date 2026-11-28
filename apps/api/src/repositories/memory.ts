import type { Cart, Order, Product } from '@shop/contracts';
import { CartConflictError } from '../errors.js';
import type { ShopRepository } from '../repository.js';

/** Non-persistent repository for tests and local development. */
export class InMemoryShopRepository implements ShopRepository {
  readonly products = new Map<string, Product>();
  readonly carts = new Map<string, Cart>();
  readonly orders = new Map<string, Order>();

  constructor(products: readonly Product[] = []) {
    for (const product of products) {
      this.products.set(product.id, structuredClone(product));
    }
  }

  async listProducts(): Promise<Product[]> {
    return [...this.products.values()].map((p) => structuredClone(p));
  }

  async getProduct(id: string): Promise<Product | undefined> {
    const product = this.products.get(id);
    return product && structuredClone(product);
  }

  async putProductIfAbsent(product: Product): Promise<boolean> {
    if (this.products.has(product.id)) {
      return false;
    }
    this.products.set(product.id, structuredClone(product));
    return true;
  }

  async getCart(cartId: string): Promise<Cart | undefined> {
    const cart = this.carts.get(cartId);
    return cart && structuredClone(cart);
  }

  async saveCart(cart: Cart): Promise<void> {
    this.carts.set(cart.id, structuredClone(cart));
  }

  async placeOrder(order: Order): Promise<void> {
    if (!this.carts.delete(order.cartId)) {
      throw new CartConflictError(order.cartId);
    }
    this.orders.set(order.id, structuredClone(order));
  }
}
