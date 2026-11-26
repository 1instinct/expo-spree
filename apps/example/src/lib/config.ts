import type { StorefrontConfig } from 'expo-spree';

/**
 * Point the example at a store with EXPO_PUBLIC_SPREE_URL (and EXPO_PUBLIC_SPREE_PK for Spree
 * 5.4+/6). Defaults to the Dockerised Spree 4.2 from spree-admin-native.
 */
export const storeConfig: StorefrontConfig = {
  url: process.env.EXPO_PUBLIC_SPREE_URL ?? 'http://localhost:3042',
  ...(process.env.EXPO_PUBLIC_SPREE_PK ? { publishableKey: process.env.EXPO_PUBLIC_SPREE_PK } : {}),
};
