import { money, type Page, Product, type Taxon, type Variant } from '@instincts/spree-domain';
import type { QueryObject, Transport } from '@instincts/spree-sdk';
import { Cart } from '../../models';
import type { CartPort, CatalogPort, ListProductsParams, Storefront } from '../../ports';

/** Store API v3 (Spree 5.4 – 6.x). Shapes from test/recordings/6.0; requires the publishable key. */
const BASE = '/api/v3/store';
const PRODUCT_EXPAND = 'variants,option_types,default_variant,media';

interface V3Price {
  amount: string;
  currency: string;
  compare_at_amount: string | null;
}
interface V3OptionValue {
  id: string;
  option_type_id: string;
  name: string;
  label: string;
  position: number;
  color_code: string | null;
}
interface V3Variant {
  id: string;
  sku: string | null;
  options_text: string | null;
  purchasable: boolean;
  in_stock: boolean;
  thumbnail_url: string | null;
  price: V3Price | null;
  option_values?: V3OptionValue[];
}
interface V3Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  thumbnail_url: string | null;
  price: V3Price | null;
  variants?: V3Variant[];
  default_variant?: V3Variant | null;
  option_types?: { id: string; name: string; label: string; position: number }[];
  media?: { original_url?: string; url?: string; alt?: string | null }[] | null;
}
interface V3Category {
  id: string;
  name: string;
  permalink: string;
  parent_id: string | null;
  description: string | null;
  image_url: string | null;
}
interface V3Line {
  id: string;
  variant_id: string;
  name: string;
  slug: string | null;
  options_text: string | null;
  quantity: number;
  price: string;
  total: string;
  thumbnail_url: string | null;
}
interface V3Cart {
  id: string;
  token: string;
  number: string;
  currency: string;
  total_quantity: number;
  item_total: string;
  discount_total: string;
  delivery_total: string;
  tax_total: string;
  total: string;
  items?: V3Line[];
}
interface V3List<T> {
  data: T[];
  meta: { count: number; next: number | null };
}

function mapVariant(v: V3Variant, isMaster: boolean, fallback: V3Price | null): Variant {
  const price = v.price ?? fallback;
  const compareAt = price?.compare_at_amount;
  return {
    id: v.id,
    sku: v.sku || null,
    optionsText: v.options_text || null,
    isMaster,
    price: price ? money(price.amount, price.currency) : null,
    compareAtPrice: price && compareAt && Number(compareAt) > 0 ? money(compareAt, price.currency) : null,
    totalOnHand: null,
    imageUrl: v.thumbnail_url,
    optionValues: (v.option_values ?? []).map((ov) => ({
      id: ov.id,
      optionTypeId: ov.option_type_id,
      name: ov.name,
      presentation: ov.label,
      position: ov.position,
      color: ov.color_code,
    })),
    images: v.thumbnail_url ? [{ url: v.thumbnail_url, alt: null }] : [],
    purchasable: v.purchasable,
  };
}

export function mapV3Product(p: V3Product): Product {
  const own = p.variants ?? [];
  const variants = own.length
    ? own.map((v) => mapVariant(v, false, p.price))
    : p.default_variant
      ? [mapVariant(p.default_variant, true, p.price)]
      : [];
  const images = (p.media ?? [])
    .map((m) => ({ url: m.original_url ?? m.url ?? '', alt: m.alt ?? null }))
    .filter((m) => m.url);
  return Product.parse({
    id: p.id,
    name: p.name,
    slug: p.slug,
    status: 'active',
    description: p.description,
    imageUrl: p.thumbnail_url ?? images[0]?.url ?? null,
    variants,
    optionTypes: (p.option_types ?? []).map((ot) => ({
      id: ot.id,
      name: ot.name,
      presentation: ot.label,
      position: ot.position,
    })),
    images,
    updatedAt: null,
  });
}

export const mapV3Taxon = (c: V3Category): Taxon => ({
  id: c.id,
  name: c.name,
  permalink: c.permalink,
  parentId: c.parent_id,
  description: c.description,
  image: c.image_url ? { url: c.image_url, alt: null } : null,
});

export function mapV3Cart(c: V3Cart): Cart {
  const m = (amount: string) => money(amount, c.currency);
  return Cart.parse({
    id: c.id,
    token: c.token,
    number: c.number,
    currency: c.currency,
    lines: (c.items ?? []).map((li) => ({
      id: li.id,
      variantId: li.variant_id,
      name: li.name,
      slug: li.slug,
      optionsText: li.options_text || null,
      quantity: li.quantity,
      price: m(li.price),
      total: m(li.total),
      imageUrl: li.thumbnail_url,
    })),
    itemCount: c.total_quantity,
    itemTotal: m(c.item_total),
    discountTotal: m(c.discount_total),
    shipTotal: m(c.delivery_total),
    taxTotal: m(c.tax_total),
    total: m(c.total),
  });
}

const page = <T, U>(list: V3List<T>, map: (t: T) => U): Page<U> => ({
  items: list.data.map(map),
  nextCursor: list.meta.next ? String(list.meta.next) : null,
  totalCount: list.meta.count,
});

/** `transport` must send the store's publishable key (X-Spree-Api-Key: pk_…). */
export function storeV3(transport: Transport): Storefront {
  const categoryIds = new Map<string, string>();

  async function categoryId(permalinkOrId: string): Promise<string> {
    if (!permalinkOrId.includes('/')) return permalinkOrId;
    const cached = categoryIds.get(permalinkOrId);
    if (cached) return cached;
    const res = await transport.request<V3Category>({
      path: `${BASE}/categories/${encodeURIComponent(permalinkOrId)}`,
    });
    categoryIds.set(permalinkOrId, res.data.id);
    return res.data.id;
  }

  const catalog: CatalogPort = {
    async listProducts(params: ListProductsParams = {}) {
      const q: Record<string, string> = {};
      if (params.taxon) q.in_category = await categoryId(params.taxon);
      if (params.query) q.search = params.query;
      const res = await transport.request<V3List<V3Product>>({
        path: `${BASE}/products`,
        query: {
          q: q as QueryObject,
          page: params.cursor ? Number(params.cursor) : 1,
          limit: params.perPage ?? 24,
          expand: PRODUCT_EXPAND,
        },
      });
      return page(res.data, mapV3Product);
    },
    async getProduct(slug) {
      const res = await transport.request<V3Product>({
        path: `${BASE}/products/${encodeURIComponent(slug)}`,
        query: { expand: PRODUCT_EXPAND },
      });
      return mapV3Product(res.data);
    },
    async listTaxons(params = {}) {
      const res = await transport.request<V3List<V3Category>>({
        path: `${BASE}/categories`,
        query: { page: params.cursor ? Number(params.cursor) : 1, limit: params.perPage ?? 50 },
      });
      return page(res.data, mapV3Taxon);
    },
  };

  const send = async (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    token: string | null,
    body?: unknown,
  ) => {
    const req: Parameters<Transport['request']>[0] = { method, path: `${BASE}${path}` };
    if (token) req.headers = { 'X-Spree-Token': token };
    if (body !== undefined) req.body = body;
    const res = await transport.request<V3Cart>(req);
    return mapV3Cart(res.data);
  };

  const cart: CartPort = {
    create: () => send('POST', '/carts', null, {}),
    get: (ref) => send('GET', `/carts/${ref.id}`, ref.token),
    add: (ref, variantId, quantity = 1) =>
      send('POST', `/carts/${ref.id}/items`, ref.token, { variant_id: variantId, quantity }),
    setQuantity: (ref, lineId, quantity) =>
      send('PATCH', `/carts/${ref.id}/items/${lineId}`, ref.token, { quantity }),
    remove: (ref, lineId) => send('DELETE', `/carts/${ref.id}/items/${lineId}`, ref.token),
    applyCoupon: (ref, code) => send('POST', `/carts/${ref.id}/discount_codes`, ref.token, { code }),
  };

  return { family: 'store-v3', catalog, cart };
}
