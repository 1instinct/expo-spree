# expo-spree

**Add a Spree Commerce shop to any Expo app.** Catalog, variant picker, cart, checkout and
customer accounts as React hooks, against any [Spree](https://spreecommerce.org) from 4.2 to 6.x.

> Status: **planning**. Read the [design spec](docs/superpowers/specs/2026-11-26-expo-spree-design.md)
> and the [S1 plan](docs/superpowers/plans/2026-11-26-s1-catalog-cart.md).

```tsx
// The API we're building toward
import { SpreeProvider, useProducts, useCart } from 'expo-spree';

export default function App() {
  return (
    <SpreeProvider config={{ url: 'https://shop.example.com', publishableKey: 'pk_…' }}>
      <Shop />
    </SpreeProvider>
  );
}

function Shop() {
  const products = useProducts({ taxon: 'collections/featured' });
  const cart = useCart();
  // …
}
```

## Why

Spree's official SDKs cover one API generation each and have no React Native story. expo-spree
picks the right Spree API for the store it talks to (Storefront API v2 on 4.2–5.x, Store API v3
on 5.4+ and 6.x) and handles the mobile parts: secure token storage, offline cache, retries,
Apple Pay / Google Pay through Stripe, and App Store rules for digital goods.

## Packages (planned)

| Package                       | What                                                               |
| ----------------------------- | ------------------------------------------------------------------ |
| `expo-spree`                  | Provider, hooks, Expo config plugin                                |
| `@expo-spree/storefront`      | Framework-free client with `storefront-v2` and `store-v3` adapters |
| `@expo-spree/payments-stripe` | Stripe PaymentSheet, Apple Pay, Google Pay                         |
| `apps/example`                | Example Expo storefront                                            |

Shared models and the HTTP layer come from
[spree-admin-native](https://github.com/1instinct/spree-admin-native)
(`@spree-native/domain`, `@spree-native/spree-sdk`), the open-source Spree admin app.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Decisions live in [docs/adr](docs/adr).

## License

[MIT](LICENSE)
