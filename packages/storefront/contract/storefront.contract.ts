import { describe, expect, it } from 'vitest';
import { createStorefront } from '../src/client';
import type { Cart } from '../src/models';
import { buildOptionGroups, defaultSelection, isPurchasable, resolveVariant } from '../src/variantPicker';

/** STORE_URL, STORE_LABEL and, for Spree 5.4+/6, STORE_PK (publishable key). */
const url = process.env.STORE_URL ?? '';
const label = process.env.STORE_LABEL ?? 'unknown';

describe.runIf(url)(`storefront contract: Spree ${label}`, () => {
  const connect = () =>
    createStorefront(process.env.STORE_PK ? { url, publishableKey: process.env.STORE_PK } : { url });

  it('lists products, categories, and picks a purchasable variant', async () => {
    const s = await connect();
    const page = await s.catalog.listProducts({ perPage: 12 });
    expect(page.items.length).toBeGreaterThan(0);
    const taxons = await s.catalog.listTaxons();
    expect(taxons.items.length).toBeGreaterThan(0);

    const withOptions = page.items.find((p) => p.optionTypes.length > 0) ?? page.items[0];
    if (!withOptions) throw new Error('no products');
    const product = await s.catalog.getProduct(withOptions.slug);
    const groups = buildOptionGroups(product.variants, product.optionTypes);
    const variant = groups.length
      ? resolveVariant(product.variants, groups, defaultSelection(product.variants, groups))
      : product.variants[0];
    expect(variant && isPurchasable(variant)).toBe(true);
  });

  it('runs a guest cart: add, change quantity, bad coupon, remove', async () => {
    const s = await connect();
    const products = await s.catalog.listProducts({ perPage: 24 });
    const variant = products.items.flatMap((p) => p.variants).find((v) => v.purchasable !== false && v.price);
    if (!variant) throw new Error('no purchasable variant');

    let cart: Cart = await s.cart.create();
    const ref = { id: cart.id, token: cart.token };
    expect(cart.lines).toHaveLength(0);

    cart = await s.cart.add(ref, variant.id, 1);
    expect(cart.lines).toHaveLength(1);
    const line = cart.lines[0];
    if (!line) throw new Error('no line');

    cart = await s.cart.setQuantity(ref, line.id, 2);
    expect(cart.itemCount).toBe(2);
    expect(Number(cart.itemTotal.amount)).toBeCloseTo(Number(line.price.amount) * 2, 2);

    await expect(s.cart.applyCoupon(ref, 'NOT-A-REAL-CODE')).rejects.toMatchObject({
      kind: 'invalid',
      message: expect.stringMatching(/coupon code/i),
    });

    cart = await s.cart.remove(ref, line.id);
    expect(cart.lines).toHaveLength(0);
    expect((await s.cart.get(ref)).lines).toHaveLength(0);
  });
});
