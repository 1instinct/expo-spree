import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { jsonapi } from '@spree-native/spree-sdk';
import { describe, expect, it } from 'vitest';
import { mapV3Cart, mapV3Product, mapV3Taxon } from './adapters/store-v3';
import { mapV2Cart, mapV2Product, mapV2Taxon } from './adapters/storefront-v2';
import { buildOptionGroups, defaultSelection, resolveVariant } from './variantPicker';

const rec = (v: string, f: string) =>
  JSON.parse(readFileSync(resolve(__dirname, '../test/recordings', v, `${f}.json`), 'utf8'));

describe('Spree 4.2 Storefront v2 recordings', () => {
  it('maps a product with option types and variants the picker can use', () => {
    const doc = rec('4.2', 'products.show');
    const p = mapV2Product(new jsonapi.JsonApiGraph(doc), doc.data, 'http://localhost:3042');
    expect(p.variants.length).toBeGreaterThan(0);
    expect(p.optionTypes.length).toBeGreaterThan(0);
    const groups = buildOptionGroups(p.variants, p.optionTypes);
    expect(groups.length).toBe(p.optionTypes.length);
    const picked = resolveVariant(p.variants, groups, defaultSelection(p.variants, groups));
    expect(picked?.price?.currency).toBe('USD');
    // Hex presentations become swatches with readable names.
    const color = groups.find((g) => g.name === 'color')?.values[0];
    expect(color?.color).toMatch(/^#/);
    expect(color?.presentation).not.toMatch(/^#/);
  });

  it('maps every product in a list and taxons', () => {
    const doc = rec('4.2', 'products.list');
    const g = new jsonapi.JsonApiGraph(doc);
    expect(doc.data.map((p: jsonapi.Resource) => mapV2Product(g, p))).toHaveLength(4);
    const taxons = rec('4.2', 'taxons.list');
    const tg = new jsonapi.JsonApiGraph(taxons);
    expect(taxons.data.map((t: jsonapi.Resource) => mapV2Taxon(tg, t))[0]).toMatchObject({
      permalink: expect.any(String),
    });
  });

  it('maps the cart through add, set quantity and remove', () => {
    const added = mapV2Cart(rec('4.2', 'cart.add_item'));
    expect(added.lines).toHaveLength(1);
    const two = mapV2Cart(rec('4.2', 'cart.set_quantity'));
    expect(two.lines[0]).toMatchObject({
      name: 'Denim Shirt',
      quantity: 2,
      total: { amount: '51.98', currency: 'USD' },
    });
    expect(two.itemCount).toBe(2);
    // Spree 4.2 quirk: the removal response still carries the removed line (adapter re-reads the cart).
    const removed = mapV2Cart(rec('4.2', 'cart.remove_line_item'));
    expect(removed.itemCount).toBe(0);
    expect(removed.lines).toHaveLength(1);
  });
});

describe('Spree 6.0 Store API v3 recordings', () => {
  it('maps a product with variants and swatch-ready option values', () => {
    const p = mapV3Product(rec('6.0', 'products.show'));
    expect(p.variants.length).toBeGreaterThan(1);
    expect(p.variants[0]?.price).toMatchObject({ currency: 'USD' });
    const groups = buildOptionGroups(p.variants, p.optionTypes);
    expect(groups[0]?.presentation).toBe('Color');
    expect(resolveVariant(p.variants, groups, defaultSelection(p.variants, groups))?.purchasable).toBe(true);
  });

  it('maps lists, categories and the cart', () => {
    expect(rec('6.0', 'products.list').data.map(mapV3Product)).toHaveLength(4);
    expect(rec('6.0', 'categories.list').data.map(mapV3Taxon)[0]).toMatchObject({
      permalink: expect.any(String),
    });
    const two = mapV3Cart(rec('6.0', 'cart.set_quantity'));
    expect(two.lines[0]).toMatchObject({
      name: 'Automatic Espresso Machine',
      quantity: 2,
      total: { amount: '1759.98' },
    });
    expect(mapV3Cart(rec('6.0', 'cart.remove_line_item')).lines).toHaveLength(0);
  });
});
