import type { FetchLike } from '@spree-native/spree-sdk';
import { describe, expect, it } from 'vitest';
import { createStorefront } from './client';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('createStorefront', () => {
  it('uses Store API v3 when the publishable key is accepted', async () => {
    const headers: Record<string, string>[] = [];
    const fetch: FetchLike = async (url, init) => {
      headers.push(init.headers);
      return new URL(url).pathname === '/api/v3/store/store' ? json(200, { name: 'Shop' }) : json(404, {});
    };
    const s = await createStorefront({ url: 'shop.test', publishableKey: 'pk_123', fetch });
    expect(s.family).toBe('store-v3');
    expect(headers[0]).toMatchObject({ 'X-Spree-Api-Key': 'pk_123' });
  });

  it('falls back to Storefront v2 on Spree 4.x', async () => {
    const fetch: FetchLike = async (url) =>
      new URL(url).pathname === '/api/v2/storefront/products' ? json(200, { data: [] }) : json(404, {});
    expect((await createStorefront({ url: 'shop.test', publishableKey: 'pk_123', fetch })).family).toBe(
      'storefront-v2',
    );
    expect((await createStorefront({ url: 'shop.test', fetch })).family).toBe('storefront-v2');
  });

  it('explains a rejected key and a missing key', async () => {
    const reject: FetchLike = async () => json(401, { error: { code: 'invalid_token' } });
    await expect(
      createStorefront({ url: 'shop.test', publishableKey: 'pk_bad', fetch: reject }),
    ).rejects.toMatchObject({ kind: 'auth' });
    const none: FetchLike = async () => json(404, {});
    await expect(createStorefront({ url: 'shop.test', fetch: none })).rejects.toThrow(/publishable key/);
  });
});

describe('Storefront v2 cart', () => {
  it('re-reads the cart after removing a line', async () => {
    const calls: string[] = [];
    const fetch: FetchLike = async (url, init) => {
      const path = new URL(url).pathname;
      calls.push(`${init.method} ${path}`);
      if (path === '/api/v2/storefront/products') return json(200, { data: [] });
      const stale = {
        data: {
          id: '1',
          type: 'cart',
          attributes: {
            number: 'R1',
            currency: 'USD',
            token: 't',
            item_count: 0,
            item_total: '0',
            total: '0',
          },
          relationships: {
            line_items: { data: init.method === 'DELETE' ? [{ id: '9', type: 'line_item' }] : [] },
          },
        },
        included:
          init.method === 'DELETE'
            ? [
                {
                  id: '9',
                  type: 'line_item',
                  attributes: { name: 'Gone', quantity: 1, price: '1', total: '1' },
                  relationships: {},
                },
              ]
            : [],
      };
      return json(200, stale);
    };
    const s = await createStorefront({ url: 'shop.test', fetch });
    const cart = await s.cart.remove({ id: '1', token: 't' }, '9');
    expect(calls.slice(-2)).toEqual([
      'DELETE /api/v2/storefront/cart/remove_line_item/9',
      'GET /api/v2/storefront/cart',
    ]);
    expect(cart.lines).toHaveLength(0);
  });
});
