# expo-spree

Add a [Spree Commerce](https://spreecommerce.org) shop to any Expo or React Native app: catalog,
variant picker and cart as React hooks, against any Spree from 4.2 to 6.x.

```sh
npx expo install expo-spree @tanstack/react-query expo-secure-store
```

```tsx
import { SpreeProvider, useCart, useProducts } from 'expo-spree';
import { secureStorage } from 'expo-spree/secure-store';

export default function App() {
  return (
    <SpreeProvider config={{ url: 'https://shop.example.com' }} storage={secureStorage}>
      <Shop />
    </SpreeProvider>
  );
}

function Shop() {
  const products = useProducts({ perPage: 20 });
  const { cart, add } = useCart();
  // products.data?.pages, add.mutate({ variantId, quantity: 1 }), cart?.total …
}
```

| Hook                        | What                                                                    |
| --------------------------- | ----------------------------------------------------------------------- |
| `useProducts(params)`       | Paged product list (infinite query)                                     |
| `useProduct(slug)`          | One product with variants and images                                    |
| `useTaxons()`               | Categories                                                              |
| `useVariantPicker(product)` | Option selection that only offers purchasable combinations              |
| `useCart()`                 | The cart, with optimistic `add`, `setQuantity`, `remove`, `applyCoupon` |

- **Any Spree version.** The store's API is picked on connect: Store API v3 when you pass a
  publishable key (`pk_…`, Spree 5.4+/6), otherwise Storefront API v2 (Spree 4.2 – 5.x).
- **Cart tokens** are kept in the keychain / keystore with `expo-spree/secure-store`
  (localStorage on web); without `storage` they live in memory only.
- Bring your own `QueryClient` with the `queryClient` prop, or expo-spree makes one.

The framework-free client is [`@instincts/expo-spree-storefront`](https://www.npmjs.com/package/@instincts/expo-spree-storefront),
re-exported from this package. Source, example app and docs:
[github.com/1instinct/expo-spree](https://github.com/1instinct/expo-spree). MIT.
