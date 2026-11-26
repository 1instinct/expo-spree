import {
  buildOptionGroups,
  type Cart,
  type CartRef,
  type ChipState,
  chipState,
  defaultSelection,
  type ListProductsParams,
  type OptionSelection,
  resolveVariant,
  selectOption,
} from '@instincts/expo-spree-storefront';
import type { Product } from '@instincts/spree-domain';
import { addMoney, money, sumMoney } from '@instincts/spree-domain';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { useSpree } from './provider';

const keys = {
  products: (store: string, p: ListProductsParams) => ['expo-spree', store, 'products', p] as const,
  product: (store: string, slug: string) => ['expo-spree', store, 'product', slug] as const,
  taxons: (store: string) => ['expo-spree', store, 'taxons'] as const,
  cart: (store: string) => ['expo-spree', store, 'cart'] as const,
};

/** Paged products, optionally in a taxon/category or matching a search. */
export function useProducts(params: Omit<ListProductsParams, 'cursor'> = {}) {
  const { storefront, storeKey } = useSpree();
  return useInfiniteQuery({
    queryKey: keys.products(storeKey, params),
    enabled: !!storefront,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      if (!storefront) throw new Error('not connected');
      return storefront.catalog.listProducts({ ...params, cursor: pageParam });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useProduct(slug: string | null | undefined) {
  const { storefront, storeKey } = useSpree();
  return useQuery({
    queryKey: keys.product(storeKey, slug ?? ''),
    enabled: !!storefront && !!slug,
    queryFn: () => {
      if (!storefront || !slug) throw new Error('not connected');
      return storefront.catalog.getProduct(slug);
    },
  });
}

export function useTaxons() {
  const { storefront, storeKey } = useSpree();
  return useQuery({
    queryKey: keys.taxons(storeKey),
    enabled: !!storefront,
    queryFn: () => {
      if (!storefront) throw new Error('not connected');
      return storefront.catalog.listTaxons();
    },
  });
}

/** Option chips for a product: groups, chip states, the selected variant, and select(). */
export function useVariantPicker(product: Product | null | undefined) {
  const variants = product?.variants ?? [];
  const groups = useMemo(
    () => buildOptionGroups(variants, product?.optionTypes ?? []),
    [variants, product?.optionTypes],
  );
  const [chosen, setChosen] = useState<OptionSelection | null>(null);
  const selection = chosen ?? defaultSelection(variants, groups);
  const variant = groups.length ? resolveVariant(variants, groups, selection) : (variants[0] ?? null);
  const select = useCallback(
    (optionTypeId: string, valueId: string) =>
      setChosen(selectOption(variants, groups, selection, optionTypeId, valueId)),
    [variants, groups, selection],
  );
  const stateOf = useCallback(
    (optionTypeId: string, valueId: string): ChipState =>
      chipState(variants, groups, selection, optionTypeId, valueId),
    [variants, groups, selection],
  );
  return { groups, selection, variant, select, stateOf };
}

const CART_KEY = (store: string) => `expo-spree.cart.${store}`;

/** Rebuild totals after an optimistic quantity change; the server answer replaces them. */
function withQuantity(cart: Cart, lineId: string, quantity: number): Cart {
  const lines = cart.lines
    .map((l) =>
      l.id === lineId
        ? { ...l, quantity, total: money(String(Number(l.price.amount) * quantity), l.price.currency) }
        : l,
    )
    .filter((l) => l.quantity > 0);
  const itemTotal = sumMoney(
    lines.map((l) => l.total),
    cart.currency,
  );
  const total = addMoney(addMoney(itemTotal, cart.shipTotal), cart.taxTotal);
  return { ...cart, lines, itemCount: lines.reduce((n, l) => n + l.quantity, 0), itemTotal, total };
}

/**
 * The shopper's cart. Created on first add, remembered in storage, quantity changes show
 * immediately and roll back if the store refuses them.
 */
export function useCart() {
  const { storefront, error, storage, storeKey } = useSpree();
  const qc = useQueryClient();
  const key = keys.cart(storeKey);

  const query = useQuery({
    queryKey: key,
    enabled: !!storefront,
    queryFn: async (): Promise<Cart | null> => {
      if (!storefront) return null;
      const raw = await storage.getItem(CART_KEY(storeKey));
      if (!raw) return null;
      try {
        return await storefront.cart.get(JSON.parse(raw) as CartRef);
      } catch {
        // Completed, expired or from another store: start fresh.
        await storage.removeItem(CART_KEY(storeKey));
        return null;
      }
    },
  });

  const ensureRef = async (): Promise<CartRef> => {
    if (!storefront) throw new Error('not connected');
    const current = qc.getQueryData<Cart | null>(key);
    if (current) return { id: current.id, token: current.token };
    const created = await storefront.cart.create();
    const ref = { id: created.id, token: created.token };
    await storage.setItem(CART_KEY(storeKey), JSON.stringify(ref));
    return ref;
  };

  const settle = (cart: Cart) => qc.setQueryData(key, cart);

  const add = useMutation({
    mutationFn: async ({ variantId, quantity = 1 }: { variantId: string; quantity?: number }) => {
      if (!storefront) throw new Error('not connected');
      return storefront.cart.add(await ensureRef(), variantId, quantity);
    },
    // A cart read still in flight must not overwrite the cart this returns.
    onMutate: () => qc.cancelQueries({ queryKey: key }),
    onSuccess: settle,
  });

  const setQuantity = useMutation({
    mutationFn: async ({ lineId, quantity }: { lineId: string; quantity: number }) => {
      if (!storefront) throw new Error('not connected');
      const ref = await ensureRef();
      return quantity > 0
        ? storefront.cart.setQuantity(ref, lineId, quantity)
        : storefront.cart.remove(ref, lineId);
    },
    onMutate: async ({ lineId, quantity }) => {
      await qc.cancelQueries({ queryKey: key });
      const previous = qc.getQueryData<Cart | null>(key) ?? null;
      if (previous) qc.setQueryData(key, withQuantity(previous, lineId, quantity));
      return { previous };
    },
    onError: (_e, _v, context) => {
      if (context?.previous !== undefined) qc.setQueryData(key, context.previous);
    },
    onSuccess: settle,
  });

  const applyCoupon = useMutation({
    mutationFn: async (code: string) => {
      if (!storefront) throw new Error('not connected');
      return storefront.cart.applyCoupon(await ensureRef(), code);
    },
    onMutate: () => qc.cancelQueries({ queryKey: key }),
    onSuccess: settle,
  });

  return {
    cart: query.data ?? null,
    /** Still connecting to the store or reading the saved cart. */
    isLoading: (!storefront && !error) || (!!storefront && query.isPending),
    /** Connected and ready for add / setQuantity / applyCoupon. */
    ready: !!storefront,
    add,
    setQuantity,
    remove: (lineId: string) => setQuantity.mutateAsync({ lineId, quantity: 0 }),
    applyCoupon,
  };
}
