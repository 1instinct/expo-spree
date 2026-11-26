import { Money } from '@instincts/spree-domain';
import { z } from 'zod';

export const CartLine = z.object({
  id: z.string(),
  variantId: z.string(),
  name: z.string(),
  slug: z.string().nullable(),
  optionsText: z.string().nullable(),
  quantity: z.number().int().positive(),
  price: Money,
  total: Money,
  imageUrl: z.string().nullable(),
});
export type CartLine = z.infer<typeof CartLine>;

/** A guest or customer cart. `token` is the guest secret; keep it in secure storage. */
export const Cart = z.object({
  id: z.string(),
  token: z.string(),
  number: z.string(),
  currency: z.string().length(3),
  lines: z.array(CartLine),
  itemCount: z.number().int().nonnegative(),
  itemTotal: Money,
  discountTotal: Money,
  shipTotal: Money,
  taxTotal: Money,
  total: Money,
});
export type Cart = z.infer<typeof Cart>;

/** What the client needs to find a cart again: Store v3 uses both, Storefront v2 only the token. */
export interface CartRef {
  id: string;
  token: string;
}
