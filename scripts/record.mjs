#!/usr/bin/env node
// Records Storefront v2 (Spree 4.2) and Store API v3 (Spree 6.0) responses for catalog and a
// guest cart into packages/storefront/test/recordings/<version>/. Needs the Docker stores from
// spree-admin-native (vendor/spree-admin-native/scripts/spree-up.mjs) and, for 6.0, SPREE60_PK.
//   SPREE60_PK=pk_… node scripts/record.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'packages/storefront/test/recordings';
const save = (version, name, body) => {
  mkdirSync(join(OUT, version), { recursive: true });
  const redacted = JSON.stringify(
    body,
    (k, v) =>
      ['token', 'order_token', 'cart_token'].includes(k) && typeof v === 'string'
        ? '[REDACTED cart token]'
        : v,
    2,
  );
  writeFileSync(join(OUT, version, `${name}.json`), `${redacted}\n`);
  console.log(`  ${version}/${name}.json`);
};

async function call(base, path, { method = 'GET', headers = {}, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  return { status: res.status, json };
}

async function v2() {
  const base = 'http://localhost:3042/api/v2/storefront';
  const inc = 'variants,variants.option_values,variants.images,option_types,images,default_variant';
  const list = await call(base, `/products?per_page=4&include=${inc}`);
  save('4.2', 'products.list', list.json);
  const withOptions =
    list.json.data.find((p) => p.relationships.variants.data.length > 0) ?? list.json.data[0];
  const show = await call(base, `/products/${withOptions.attributes.slug}?include=${inc}`);
  save('4.2', 'products.show', show.json);
  save('4.2', 'taxons.list', (await call(base, '/taxons?per_page=6')).json);

  const cart = await call(base, '/cart?include=line_items', { method: 'POST' });
  save('4.2', 'cart.create', cart.json);
  const h = { 'X-Spree-Order-Token': cart.json.data.attributes.token };
  const variantId =
    show.json.data.relationships.variants.data[0]?.id ?? show.json.data.relationships.default_variant.data.id;
  const added = await call(base, '/cart/add_item?include=line_items,variants', {
    method: 'POST',
    headers: h,
    body: { variant_id: variantId, quantity: 1 },
  });
  save('4.2', 'cart.add_item', added.json);
  const lineId = added.json.data.relationships.line_items.data[0].id;
  save(
    '4.2',
    'cart.set_quantity',
    (
      await call(base, '/cart/set_quantity?include=line_items,variants', {
        method: 'PATCH',
        headers: h,
        body: { line_item_id: lineId, quantity: 2 },
      })
    ).json,
  );
  const coupon = await call(base, '/cart/apply_coupon_code', {
    method: 'PATCH',
    headers: h,
    body: { coupon_code: 'NOT-A-CODE' },
  });
  save('4.2', 'cart.apply_coupon_code.invalid', { status: coupon.status, body: coupon.json });
  save(
    '4.2',
    'cart.remove_line_item',
    (
      await call(base, `/cart/remove_line_item/${lineId}?include=line_items`, {
        method: 'DELETE',
        headers: h,
      })
    ).json,
  );
}

async function v3() {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: documented at the top of this script.
  const pk = process.env.SPREE60_PK;
  if (!pk) return console.log('  skip 6.0: set SPREE60_PK');
  const base = 'http://localhost:3060/api/v3/store';
  const h = { 'X-Spree-Api-Key': pk };
  const exp = 'variants,option_types,default_variant';
  const list = await call(base, `/products?limit=4&expand=${exp}`, { headers: h });
  save('6.0', 'products.list', list.json);
  const withOptions = list.json.data.find((p) => (p.variants ?? []).length > 1) ?? list.json.data[0];
  const show = await call(base, `/products/${withOptions.slug}?expand=${exp},media`, { headers: h });
  save('6.0', 'products.show', show.json);
  save('6.0', 'categories.list', (await call(base, '/categories?limit=6', { headers: h })).json);

  const cart = await call(base, '/carts', { method: 'POST', headers: h, body: {} });
  save('6.0', 'cart.create', cart.json);
  const ch = { ...h, 'x-spree-token': cart.json.token };
  const variant = (show.json.variants ?? []).find((v) => v.purchasable) ?? show.json.default_variant;
  const added = await call(base, `/carts/${cart.json.id}/items`, {
    method: 'POST',
    headers: ch,
    body: { variant_id: variant.id, quantity: 1 },
  });
  save('6.0', 'cart.add_item', added.json);
  const item = (added.json.items ?? [])[0];
  save(
    '6.0',
    'cart.set_quantity',
    (
      await call(base, `/carts/${cart.json.id}/items/${item.id}`, {
        method: 'PATCH',
        headers: ch,
        body: { quantity: 2 },
      })
    ).json,
  );
  const coupon = await call(base, `/carts/${cart.json.id}/discount_codes`, {
    method: 'POST',
    headers: ch,
    body: { code: 'NOT-A-CODE' },
  });
  save('6.0', 'cart.apply_coupon_code.invalid', { status: coupon.status, body: coupon.json });
  save(
    '6.0',
    'cart.remove_line_item',
    (await call(base, `/carts/${cart.json.id}/items/${item.id}`, { method: 'DELETE', headers: ch })).json,
  );
}

console.log('Recording Spree 4.2 Storefront v2');
await v2();
console.log('Recording Spree 6.0 Store API v3');
await v3();
