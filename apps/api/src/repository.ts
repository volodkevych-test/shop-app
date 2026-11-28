import type { Cart, Order, Product } from '@shop/contracts';

export interface ShopRepository {
  listProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  /** Inserts the product unless one with the same id exists. Returns whether it was inserted. */
  putProductIfAbsent(product: Product): Promise<boolean>;
  getCart(cartId: string): Promise<Cart | undefined>;
  saveCart(cart: Cart): Promise<void>;
  /** Stores the order and deletes its cart atomically. Throws CartConflictError if the cart is gone. */
  placeOrder(order: Order): Promise<void>;
}
