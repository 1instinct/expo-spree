# expo-spree

**Add a Spree Commerce shop to any Expo app.** Catalog, variant picker, cart, checkout and
customer accounts as React hooks, against any [Spree](https://spreecommerce.org) from 4.2 to 6.x.

> Status: **0.1**, catalog, variant picker and cart (S1). Checkout and accounts are next; see the
> [design spec](docs/superpowers/specs/2026-11-26-expo-spree-design.md).

```sh
npx expo install expo-spree @tanstack/react-query expo-secure-store
```

```tsx
import { SpreeProvider, useProducts, useCart } from 'expo-spree';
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
  const cart = useCart();
  // …
}
```

## Why

Spree's official SDKs cover one API generation each and have no React Native story. expo-spree
picks the right Spree API for the store it talks to (Storefront API v2 on 4.2–5.x, Store API v3
on 5.4+ and 6.x) and handles the mobile parts: secure token storage, offline cache, retries,
Apple Pay / Google Pay through Stripe, and App Store rules for digital goods.

## Packages

| Package                                 | What                                                               |
| --------------------------------------- | ------------------------------------------------------------------ |
| `expo-spree`                            | Provider and hooks                                                 |
| `@instincts/expo-spree-storefront`      | Framework-free client with `storefront-v2` and `store-v3` adapters |
| `@instincts/expo-spree-payments-stripe` | Planned: Stripe PaymentSheet, Apple Pay, Google Pay                |
| `apps/example`                          | Example Expo storefront                                            |

Shared models and the HTTP layer come from
[spree-admin-native](https://github.com/1instinct/spree-admin-native)
(`@instincts/spree-domain`, `@instincts/spree-sdk`), the open-source Spree admin app.

## Releasing

Run **Release to npm** (`.github/workflows/release.yml`) from the Actions tab, after
spree-admin-native has published the `@instincts/spree-*` versions in `vendor/`. It publishes
through npm trusted publishing (no stored token) and skips versions already on npm.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Decisions live in [docs/adr](docs/adr).

## License

[MIT](LICENSE)
