import { z } from 'zod';

export const MAX_ITEM_QUANTITY = 99;

const idString = z.string().min(1).max(64);

export const ProductSchema = z.object({
  id: idString,
  name: z.string().min(1).max(200),
  description: z.string().max(2000),
  priceCents: z.number().int().nonnegative(),
  imageUrl: z.url().optional(),
});
export type Product = z.infer<typeof ProductSchema>;

export const ProductListSchema = z.object({ products: z.array(ProductSchema) });
export type ProductList = z.infer<typeof ProductListSchema>;

/** Cart ids come from clients, so they are restricted to a safe character set. */
export const CartIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9-]+$/, 'cart id may contain only letters, digits and dashes');

const quantity = z.number().int().min(1).max(MAX_ITEM_QUANTITY);

export const CartItemSchema = z.object({
  productId: idString,
  name: z.string().min(1),
  unitPriceCents: z.number().int().nonnegative(),
  quantity,
});
export type CartItem = z.infer<typeof CartItemSchema>;

export const CartSchema = z.object({
  id: CartIdSchema,
  items: z.array(CartItemSchema),
  totalCents: z.number().int().nonnegative(),
});
export type Cart = z.infer<typeof CartSchema>;

export const AddCartItemRequestSchema = z.object({
  productId: idString,
  quantity: quantity.default(1),
});
export type AddCartItemRequest = z.infer<typeof AddCartItemRequestSchema>;

export const PlaceOrderRequestSchema = z.object({ cartId: CartIdSchema });
export type PlaceOrderRequest = z.infer<typeof PlaceOrderRequestSchema>;

export const OrderSchema = z.object({
  id: idString,
  cartId: CartIdSchema,
  items: z.array(CartItemSchema).min(1),
  totalCents: z.number().int().nonnegative(),
  status: z.literal('confirmed'),
  createdAt: z.iso.datetime(),
});
export type Order = z.infer<typeof OrderSchema>;

export const ErrorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
});
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

export function cartTotalCents(items: readonly CartItem[]): number {
  return items.reduce((sum, item) => sum + item.unitPriceCents * item.quantity, 0);
}
