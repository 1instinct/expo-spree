jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
const mockStore = new Map();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k, v) => void mockStore.set(k, v)),
  deleteItemAsync: jest.fn(async (k) => void mockStore.delete(k)),
}));
