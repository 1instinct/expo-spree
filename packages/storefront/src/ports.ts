import type { Page, Product, Taxon } from '@instincts/spree-domain';
import type { Cart, CartRef } from './models';

export type StorefrontFamily = 'storefront-v2' | 'store-v3';

export interface ListProductsParams {
  /** Taxon/category permalink, e.g. "collections/featured" or "categories/women". */
  taxon?: string;
  query?: string;
  cursor?: string | null;
  perPage?: number;
}

export interface CatalogPort {
  listProducts(params?: ListProductsParams): Promise<Page<Product>>;
  /** By slug (or id). */
  getProduct(slug: string): Promise<Product>;
  listTaxons(params?: { cursor?: string | null; perPage?: number }): Promise<Page<Taxon>>;
}

export interface CartPort {
  create(): Promise<Cart>;
  get(ref: CartRef): Promise<Cart>;
  add(ref: CartRef, variantId: string, quantity?: number): Promise<Cart>;
  setQuantity(ref: CartRef, lineId: string, quantity: number): Promise<Cart>;
  remove(ref: CartRef, lineId: string): Promise<Cart>;
  applyCoupon(ref: CartRef, code: string): Promise<Cart>;
}

export interface Storefront {
  readonly family: StorefrontFamily;
  readonly catalog: CatalogPort;
  readonly cart: CartPort;
}
