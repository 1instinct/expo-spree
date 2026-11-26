import { money, type Page, Product, type Taxon, type Variant } from '@instincts/spree-domain';
import { jsonapi, type QueryObject, type Transport } from '@instincts/spree-sdk';
import { Cart } from '../../models';
import type { CartPort, CatalogPort, ListProductsParams, Storefront } from '../../ports';

type Resource = jsonapi.Resource;
type Doc = jsonapi.Document;
const { JsonApiGraph, str, num, bool } = jsonapi;

/** Storefront API v2 (Spree 4.2 – 5.x). Shapes from test/recordings/4.2. */
const BASE = '/api/v2/storefront';
const PRODUCT_INCLUDE =
  'variants,variants.option_values,variants.images,option_types,images,default_variant,default_variant.images';
const CART_INCLUDE = 'line_items,variants,variants.images';
const HEX = /^#[0-9a-f]{3,8}$/i;
const humanize = (s: string) => s.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

function imageUrl(img: Resource | null, baseUrl: string): string | null {
  if (!img) return null;
  const styles = img.attributes.styles as { url?: string; width?: number }[] | undefined;
  const url =
    styles?.slice().sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ??
    str(img, 'original_url') ??
    str(img, 'url');
  if (!url) return null;
  return /^https?:\/\//.test(url) ? url : `${baseUrl}${url}`;
}

function mapVariant(
  g: InstanceType<typeof JsonApiGraph>,
  v: Resource,
  currency: string,
  baseUrl: string,
): Variant {
  const images = g
    .many(v, 'images')
    .map((i) => ({ url: imageUrl(i, baseUrl) ?? '', alt: str(i, 'alt') }))
    .filter((i) => i.url);
  const compareAt = str(v, 'compare_at_price');
  return {
    id: v.id,
    sku: str(v, 'sku') || null,
    optionsText: str(v, 'options_text') || null,
    isMaster: bool(v, 'is_master') ?? false,
    price: money(str(v, 'price') ?? '0', str(v, 'currency') ?? currency),
    compareAtPrice: compareAt && Number(compareAt) > 0 ? money(compareAt, currency) : null,
    totalOnHand: null,
    imageUrl: images[0]?.url ?? null,
    optionValues: g.many(v, 'option_values').map((ov) => {
      const name = str(ov, 'name') ?? '';
      const raw = str(ov, 'presentation') ?? name;
      // Spree 4.x stores colour swatches as a hex presentation ("#0000FF"); show the name instead.
      const isHex = HEX.test(raw);
      return {
        id: ov.id,
        optionTypeId: g.oneId(ov, 'option_type') ?? '',
        name,
        presentation: isHex ? humanize(name) : raw,
        position: num(ov, 'position') ?? 0,
        color: isHex ? raw : null,
      };
    }),
    images,
    purchasable: bool(v, 'purchasable') ?? bool(v, 'in_stock'),
  };
}

export function mapV2Product(g: InstanceType<typeof JsonApiGraph>, p: Resource, baseUrl = ''): Product {
  const currency = str(p, 'currency') ?? 'USD';
  const own = g.many(p, 'variants');
  const master = g.one(p, 'default_variant');
  const variants = (own.length ? own : master ? [master] : []).map((v) =>
    mapVariant(g, v, currency, baseUrl),
  );
  const images = g
    .many(p, 'images')
    .map((i) => ({ url: imageUrl(i, baseUrl) ?? '', alt: str(i, 'alt') }))
    .filter((i) => i.url);
  const updated = str(p, 'updated_at');
  return Product.parse({
    id: p.id,
    name: str(p, 'name') ?? '',
    slug: str(p, 'slug') ?? p.id,
    status: 'active',
    description: str(p, 'description'),
    imageUrl: images[0]?.url ?? variants[0]?.imageUrl ?? null,
    variants,
    optionTypes: g.many(p, 'option_types').map((ot) => ({
      id: ot.id,
      name: str(ot, 'name') ?? '',
      presentation: str(ot, 'presentation') ?? str(ot, 'name') ?? '',
      position: num(ot, 'position') ?? 0,
    })),
    images,
    updatedAt: updated ? new Date(updated).toISOString() : null,
  });
}

export function mapV2Taxon(g: InstanceType<typeof JsonApiGraph>, t: Resource): Taxon {
  return {
    id: t.id,
    name: str(t, 'name') ?? '',
    permalink: str(t, 'permalink') ?? t.id,
    parentId: g.oneId(t, 'parent'),
    description: str(t, 'description'),
    image: null,
  };
}

export function mapV2Cart(doc: Doc, baseUrl = ''): Cart {
  const g = new JsonApiGraph(doc);
  const o = Array.isArray(doc.data) ? doc.data[0] : doc.data;
  if (!o) throw new Error('Empty cart document');
  const currency = str(o, 'currency') ?? 'USD';
  const m = (key: string) => money(str(o, key) ?? '0', currency);
  const promo = num(o, 'promo_total') ?? 0;
  return Cart.parse({
    id: o.id,
    token: str(o, 'token') ?? '',
    number: str(o, 'number') ?? o.id,
    currency,
    lines: g.many(o, 'line_items').map((li) => {
      const variant = g.one(li, 'variant');
      return {
        id: li.id,
        variantId: g.oneId(li, 'variant') ?? '',
        name: str(li, 'name') ?? '',
        slug: str(li, 'slug'),
        optionsText: str(li, 'options_text') || null,
        quantity: num(li, 'quantity') ?? 1,
        price: money(str(li, 'price') ?? '0', currency),
        total: money(str(li, 'total') ?? '0', currency),
        imageUrl: imageUrl(g.many(variant, 'images')[0] ?? null, baseUrl),
      };
    }),
    itemCount: num(o, 'item_count') ?? 0,
    itemTotal: m('item_total'),
    discountTotal: money(String(Math.abs(promo)), currency),
    shipTotal: m('ship_total'),
    taxTotal: m('tax_total'),
    total: m('total'),
  });
}

function pageOf<T>(doc: Doc, items: T[], page: number): Page<T> {
  const totalPages = doc.meta?.total_pages ?? 1;
  const result: Page<T> = { items, nextCursor: page < totalPages ? String(page + 1) : null };
  if (doc.meta?.total_count !== undefined) result.totalCount = doc.meta.total_count;
  return result;
}

export function storefrontV2(transport: Transport): Storefront {
  const baseUrl = transport.baseUrl;
  const taxonIds = new Map<string, string>();

  async function taxonId(permalinkOrId: string): Promise<string> {
    if (!permalinkOrId.includes('/')) return permalinkOrId;
    const cached = taxonIds.get(permalinkOrId);
    if (cached) return cached;
    const res = await transport.request<Doc>({ path: `${BASE}/taxons/${permalinkOrId}` });
    const t = Array.isArray(res.data.data) ? res.data.data[0] : res.data.data;
    if (!t) throw new Error(`Taxon ${permalinkOrId} not found`);
    taxonIds.set(permalinkOrId, t.id);
    return t.id;
  }

  const catalog: CatalogPort = {
    async listProducts(params: ListProductsParams = {}) {
      const page = params.cursor ? Number(params.cursor) : 1;
      const filter: Record<string, string> = {};
      if (params.taxon) filter.taxons = await taxonId(params.taxon);
      if (params.query) filter.name = params.query;
      const res = await transport.request<Doc>({
        path: `${BASE}/products`,
        query: {
          include: PRODUCT_INCLUDE,
          page,
          per_page: params.perPage ?? 24,
          filter: filter as QueryObject,
        },
      });
      const g = new JsonApiGraph(res.data);
      const items = (Array.isArray(res.data.data) ? res.data.data : [res.data.data]).map((p) =>
        mapV2Product(g, p, baseUrl),
      );
      return pageOf(res.data, items, page);
    },
    async getProduct(slug) {
      const res = await transport.request<Doc>({
        path: `${BASE}/products/${encodeURIComponent(slug)}`,
        query: { include: PRODUCT_INCLUDE },
      });
      const g = new JsonApiGraph(res.data);
      const p = Array.isArray(res.data.data) ? res.data.data[0] : res.data.data;
      if (!p) throw new Error(`Product ${slug} not found`);
      return mapV2Product(g, p, baseUrl);
    },
    async listTaxons(params = {}) {
      const page = params.cursor ? Number(params.cursor) : 1;
      const res = await transport.request<Doc>({
        path: `${BASE}/taxons`,
        query: { page, per_page: params.perPage ?? 50 },
      });
      const g = new JsonApiGraph(res.data);
      const items = (Array.isArray(res.data.data) ? res.data.data : [res.data.data]).map((t) =>
        mapV2Taxon(g, t),
      );
      return pageOf(res.data, items, page);
    },
  };

  const send = async (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    token: string | null,
    body?: unknown,
  ) => {
    const req: Parameters<Transport['request']>[0] = {
      method,
      path: `${BASE}${path}`,
      query: { include: CART_INCLUDE },
    };
    if (token) req.headers = { 'X-Spree-Order-Token': token };
    if (body !== undefined) req.body = body;
    const res = await transport.request<Doc>(req);
    const cart = mapV2Cart(res.data, baseUrl);
    // The token never changes for a guest cart; keep the one we have if the response omits it.
    return token && !cart.token ? { ...cart, token } : cart;
  };

  const cart: CartPort = {
    create: () => send('POST', '/cart', null),
    get: (ref) => send('GET', '/cart', ref.token),
    add: (ref, variantId, quantity = 1) =>
      send('POST', '/cart/add_item', ref.token, { variant_id: variantId, quantity }),
    setQuantity: (ref, lineId, quantity) =>
      send('PATCH', '/cart/set_quantity', ref.token, { line_item_id: lineId, quantity }),
    // Spree 4.2 answers a removal with the removed line still in the payload (item_count is right,
    // the association is stale), so read the cart again.
    remove: async (ref, lineId) => {
      await send('DELETE', `/cart/remove_line_item/${lineId}`, ref.token);
      return send('GET', '/cart', ref.token);
    },
    applyCoupon: (ref, code) => send('PATCH', '/cart/apply_coupon_code', ref.token, { coupon_code: code }),
  };

  return { family: 'storefront-v2', catalog, cart };
}
