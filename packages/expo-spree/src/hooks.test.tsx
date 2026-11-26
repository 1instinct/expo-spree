import type { FetchLike } from '@spree-native/spree-sdk';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useCart, useProduct, useVariantPicker } from './hooks';
import { SpreeProvider } from './provider';
import { type KeyValueStorage, memoryStorage } from './storage';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/** A tiny Store API v3 that keeps one cart in memory. */
function fakeStore(opts: { failQuantity?: boolean } = {}) {
  const cart = {
    id: 'cart_1',
    token: 'tok',
    number: 'R1',
    currency: 'USD',
    total_quantity: 0,
    item_total: '0',
    discount_total: '0',
    delivery_total: '0',
    tax_total: '0',
    total: '0',
    items: [] as {
      id: string;
      variant_id: string;
      name: string;
      slug: string;
      options_text: null;
      quantity: number;
      price: string;
      total: string;
      thumbnail_url: null;
    }[],
  };
  const totals = () => {
    cart.total_quantity = cart.items.reduce((n, i) => n + i.quantity, 0);
    cart.item_total = cart.items.reduce((n, i) => n + Number(i.total), 0).toFixed(2);
    cart.total = cart.item_total;
    return cart;
  };
  const calls: string[] = [];
  const fetch: FetchLike = async (url, init) => {
    const path = new URL(url).pathname;
    calls.push(`${init.method} ${path}`);
    if (path === '/api/v3/store/store') return json(200, { name: 'Shop' });
    if (path === '/api/v3/store/carts' && init.method === 'POST') return json(201, totals());
    if (path === '/api/v3/store/carts/cart_1' && init.method === 'GET') return json(200, totals());
    if (path === '/api/v3/store/carts/cart_1/items' && init.method === 'POST') {
      const body = JSON.parse(init.body ?? '{}');
      cart.items.push({
        id: 'li_1',
        variant_id: body.variant_id,
        name: 'Tee',
        slug: 'tee',
        options_text: null,
        quantity: body.quantity,
        price: '10.00',
        total: (10 * body.quantity).toFixed(2),
        thumbnail_url: null,
      });
      return json(201, totals());
    }
    if (path === '/api/v3/store/carts/cart_1/items/li_1' && init.method === 'PATCH') {
      if (opts.failQuantity)
        return json(422, { error: { code: 'insufficient_stock', message: 'Only 1 left.' } });
      const q = JSON.parse(init.body ?? '{}').quantity;
      const item = cart.items[0];
      if (item) Object.assign(item, { quantity: q, total: (10 * q).toFixed(2) });
      return json(200, totals());
    }
    if (path === '/api/v3/store/products/tee')
      return json(200, {
        id: 'prod_1',
        name: 'Tee',
        slug: 'tee',
        description: null,
        thumbnail_url: null,
        price: { amount: '10.00', currency: 'USD', compare_at_amount: null },
        option_types: [{ id: 'size', name: 'size', label: 'Size', position: 1 }],
        variants: [
          {
            id: 'v_s',
            sku: 'S',
            options_text: 'Size: S',
            purchasable: false,
            in_stock: false,
            thumbnail_url: null,
            price: null,
            option_values: [
              { id: 's', option_type_id: 'size', name: 's', label: 'S', position: 1, color_code: null },
            ],
          },
          {
            id: 'v_m',
            sku: 'M',
            options_text: 'Size: M',
            purchasable: true,
            in_stock: true,
            thumbnail_url: null,
            price: null,
            option_values: [
              { id: 'm', option_type_id: 'size', name: 'm', label: 'M', position: 2, color_code: null },
            ],
          },
        ],
      });
    return json(404, {});
  };
  return { fetch, calls };
}

const wrap = (fetch: FetchLike, storage: KeyValueStorage) =>
  // biome-ignore lint/correctness/noComponentHookFactories: test wrapper bound to one fake store per test.
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <SpreeProvider config={{ url: 'shop.test', publishableKey: 'pk_test', fetch }} storage={storage}>
        {children}
      </SpreeProvider>
    );
  };

describe('useCart', () => {
  it('creates the cart on first add and remembers it', async () => {
    const store = fakeStore();
    const storage = memoryStorage();
    const { result } = renderHook(() => useCart(), { wrapper: wrap(store.fetch, storage) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.cart).toBeNull();

    await act(() => result.current.add.mutateAsync({ variantId: 'v_m' }));
    await waitFor(() => expect(result.current.cart?.lines).toHaveLength(1));
    expect(await storage.getItem('expo-spree.cart.shop.test')).toBe(
      JSON.stringify({ id: 'cart_1', token: 'tok' }),
    );
  });

  it('shows quantity changes immediately', async () => {
    const store = fakeStore();
    const { result } = renderHook(() => useCart(), { wrapper: wrap(store.fetch, memoryStorage()) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(() => result.current.add.mutateAsync({ variantId: 'v_m' }));
    await act(() => result.current.setQuantity.mutateAsync({ lineId: 'li_1', quantity: 3 }));
    await waitFor(() =>
      expect(result.current.cart).toMatchObject({ itemCount: 3, itemTotal: { amount: '30.00' } }),
    );
  });

  it('rolls back when the store refuses the change and keeps its message', async () => {
    const store = fakeStore({ failQuantity: true });
    const { result } = renderHook(() => useCart(), { wrapper: wrap(store.fetch, memoryStorage()) });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(() => result.current.add.mutateAsync({ variantId: 'v_m' }));
    await act(async () => {
      await result.current.setQuantity.mutateAsync({ lineId: 'li_1', quantity: 5 }).catch(() => {});
    });
    await waitFor(() => expect(result.current.setQuantity.error?.message).toBe('Only 1 left.'));
    expect(result.current.cart?.itemCount).toBe(1);
  });

  it('restores a remembered cart on the next launch', async () => {
    const store = fakeStore();
    const storage = memoryStorage();
    await storage.setItem('expo-spree.cart.shop.test', JSON.stringify({ id: 'cart_1', token: 'tok' }));
    const { result } = renderHook(() => useCart(), { wrapper: wrap(store.fetch, storage) });
    await waitFor(() => expect(result.current.cart?.id).toBe('cart_1'));
    expect(store.calls).toContain('GET /api/v3/store/carts/cart_1');
  });
});

describe('useVariantPicker', () => {
  it('starts on the purchasable size and moves with taps', async () => {
    const store = fakeStore();
    const { result } = renderHook(
      () => {
        const product = useProduct('tee');
        return useVariantPicker(product.data);
      },
      { wrapper: wrap(store.fetch, memoryStorage()) },
    );
    await waitFor(() => expect(result.current.variant?.id).toBe('v_m'));
    expect(result.current.stateOf('size', 's')).toBe('unavailable');
    expect(result.current.groups[0]?.values.map((v) => v.presentation)).toEqual(['S', 'M']);
  });
});
