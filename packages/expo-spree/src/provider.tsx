import { createStorefront, type Storefront, type StorefrontConfig } from '@instincts/expo-spree-storefront';
import { shouldRetry } from '@instincts/spree-sdk';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { type KeyValueStorage, memoryStorage } from './storage';

interface SpreeContextValue {
  storefront: Storefront | null;
  error: Error | null;
  storage: KeyValueStorage;
  /** Namespaces storage keys and query keys per store. */
  storeKey: string;
}

const SpreeContext = createContext<SpreeContextValue | null>(null);

export interface SpreeProviderProps {
  config: StorefrontConfig;
  /** Default: memory only. Pass `secureStorage` from `expo-spree/secure-store` in apps. */
  storage?: KeyValueStorage;
  /** Reuse your app's QueryClient; otherwise expo-spree makes its own. */
  queryClient?: QueryClient;
  children: ReactNode;
}

export function SpreeProvider({ config, storage, queryClient, children }: SpreeProviderProps) {
  const [ownClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: shouldRetry } } }),
  );
  const [fallbackStorage] = useState(memoryStorage);
  // Drop our own cache (and its timers) on unmount; an app-supplied client is the app's to manage.
  useEffect(() => () => ownClient.clear(), [ownClient]);
  return (
    <QueryClientProvider client={queryClient ?? ownClient}>
      <Connector config={config} storage={storage ?? fallbackStorage}>
        {children}
      </Connector>
    </QueryClientProvider>
  );
}

function Connector({
  config,
  storage,
  children,
}: {
  config: StorefrontConfig;
  storage: KeyValueStorage;
  children: ReactNode;
}) {
  const storeKey = config.url.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9._-]/g, '_');
  const connection = useQuery({
    queryKey: ['expo-spree', storeKey, 'storefront', config.publishableKey ?? null],
    queryFn: () => createStorefront(config),
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });
  return (
    <SpreeContext.Provider
      value={{ storefront: connection.data ?? null, error: connection.error, storage, storeKey }}
    >
      {children}
    </SpreeContext.Provider>
  );
}

export function useSpree(): SpreeContextValue {
  const ctx = useContext(SpreeContext);
  if (!ctx) throw new Error('expo-spree hooks must be used inside <SpreeProvider>');
  return ctx;
}
