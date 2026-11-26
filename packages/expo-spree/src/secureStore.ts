import * as SecureStore from 'expo-secure-store';
import type { KeyValueStorage } from './storage';

/** Cart tokens are secrets for guest carts, so they go in the keychain / keystore. */
export const secureStorage: KeyValueStorage = {
  getItem: (k) => SecureStore.getItemAsync(k),
  setItem: (k, v) => SecureStore.setItemAsync(k, v),
  removeItem: (k) => SecureStore.deleteItemAsync(k),
};
