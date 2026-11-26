import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { KeyValueStorage } from './storage';

/**
 * Cart tokens are secrets for guest carts, so on iOS and Android they go in the keychain /
 * keystore. expo-secure-store has no web implementation; on web they go in localStorage, the
 * same place a browser storefront would keep its cart cookie.
 */
export const secureStorage: KeyValueStorage =
  Platform.OS === 'web'
    ? {
        getItem: async (k) => globalThis.localStorage?.getItem(k) ?? null,
        setItem: async (k, v) => globalThis.localStorage?.setItem(k, v),
        removeItem: async (k) => globalThis.localStorage?.removeItem(k),
      }
    : {
        getItem: (k) => SecureStore.getItemAsync(k),
        setItem: (k, v) => SecureStore.setItemAsync(k, v),
        removeItem: (k) => SecureStore.deleteItemAsync(k),
      };
