import {
  createTransport,
  type FetchLike,
  isSpreeError,
  SpreeError,
  type TransportOptions,
} from '@spree-native/spree-sdk';
import { storeV3 } from './adapters/store-v3';
import { storefrontV2 } from './adapters/storefront-v2';
import type { Storefront } from './ports';

export interface StorefrontConfig {
  /** The store's address, e.g. "https://shop.example.com". */
  url: string;
  /** Spree 5.4+/6 publishable key (`pk_…`). Public by design; never use a secret `sk_` key in an app. */
  publishableKey?: string;
  fetch?: FetchLike;
  timeoutMs?: number;
}

/**
 * Connect to a store and pick its storefront API: Store API v3 when a publishable key is given
 * and accepted, else Storefront API v2 (Spree 4.2 – 5.x).
 */
export async function createStorefront(config: StorefrontConfig): Promise<Storefront> {
  const base: TransportOptions = { baseUrl: config.url };
  if (config.fetch) base.fetch = config.fetch;
  if (config.timeoutMs) base.timeoutMs = config.timeoutMs;

  if (config.publishableKey) {
    const t = createTransport({ ...base, headers: { 'X-Spree-Api-Key': config.publishableKey } });
    try {
      await t.request({ path: '/api/v3/store/store' });
      return storeV3(t);
    } catch (e) {
      if (isSpreeError(e) && e.status === 401) {
        throw new SpreeError({
          kind: 'auth',
          status: 401,
          message: 'The store rejected this publishable key.',
        });
      }
      if (!isSpreeError(e) || e.status !== 404) throw e;
    }
  }

  const t = createTransport(base);
  try {
    await t.request({ path: '/api/v2/storefront/products', query: { per_page: 1 } });
    return storefrontV2(t);
  } catch (e) {
    if (isSpreeError(e) && e.status === 404) {
      throw new SpreeError({
        kind: 'notSpree',
        status: 404,
        message: config.publishableKey
          ? "This address doesn't look like a Spree store."
          : 'No Storefront API v2 here. Spree 5.4 and later need a publishable key (pk_…).',
      });
    }
    throw e;
  }
}
