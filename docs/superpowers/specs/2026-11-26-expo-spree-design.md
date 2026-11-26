# expo-spree — Design Spec

- **Status:** Draft for review
- **Date:** 2026-11-26
- **Repo:** [`1instinct/expo-spree`](https://github.com/1instinct/expo-spree) (MIT)
- **Sister project:** [`1instinct/spree-admin-native`](https://github.com/1instinct/spree-admin-native),
  which owns the shared `@instincts/spree-domain` and `@instincts/spree-sdk` packages and the
  Dockerised Spree matrix.

## 1. Why

Any Expo app should be able to add a Spree shop (catalog, cart, checkout, account, order
history) with a provider and a few hooks, against any Spree from 4.2 to 6.x.

### What exists today (checked 2026-11-26)

| Thing | What it covers | Gap for us |
| --- | --- | --- |
| `@spree/sdk` 6.0.6 (official) | Store API **v3** client (Spree 5.4+ / 6), types, zod schemas | No Spree 4.2–5.3, no React hooks, no RN concerns (secure token storage, offline, payment sheets) |
| `@spree/storefront-api-v2-sdk` 6.0.6 | Storefront API v2 client | Last published April 2023; no hooks |
| Spree's official storefront | Next.js (React Server Components) | Web only |
| Expo commerce templates (Sellflow etc.) | Full apps for Shopify / Medusa | Not Spree; templates, not packages |

Nothing gives React Native developers version-agnostic Spree hooks. BeeperNative built all of
it by hand: `src/api/spree/*` (auth, cart, checkout, products, variant option logic),
`src/api/http/*` (error kinds, retry, online and focus managers, cache persister),
`digitalGuard`, cart and token atoms, and Stripe checkout. That code is the starting point.

## 2. Which Spree API, per version

From live tests in spree-admin-native (`infra/spree/FINDINGS.md`):

| Spree | Storefront API | Guest cart | Customer sign-in | Store info |
| --- | --- | --- | --- | --- |
| 4.2 – 5.x | Storefront API v2 (JSON:API) | `X-Spree-Order-Token` | OAuth2 password grant, no scope (proven on 4.2) | `GET /api/v2/storefront/stores/:code` on 4.2 (no `/store` route) |
| 5.4 – 6.x | Store API v3 | Cart token (spike) | Customer JWT (spike) | `GET /api/v3/store/store` with the publishable key |

Spree 6 has no `/api/v2` at all, so a v3 adapter is required, not optional. Store API v3
requires the store's publishable key (`pk_…`) in `X-Spree-Api-Key` on every request; the app
ships it in its config (it's public by design).

## 3. Shape

```
your Expo app
   └─ <SpreeProvider config={{ url, publishableKey? }} storage={secureStorage} payments={[stripe()]}>
        useProducts · useProduct · useVariantPicker · useTaxon · useSearch
        useCart · useCheckout · useAuth · useAccount · useOrders · useOrder
   expo-spree                    React provider + TanStack Query hooks, Expo config plugin
   @instincts/expo-spree-storefront        framework-free client: catalog, cart, checkout, account
        ├─ adapter storefront-v2   Spree 4.2 → 5.x
        └─ adapter store-v3        Spree 5.4 → 6.x
   @instincts/expo-spree-payments-stripe   PaymentSheet, Apple Pay / Google Pay via @stripe/stripe-react-native
   ── from spree-admin-native ──
   @instincts/spree-sdk       transport, error kinds, retry, query encoding, probe
   @instincts/spree-domain          Money, Product, Variant, Address, Order (version-neutral)
```

**No tRPC.** A library other people drop into their apps should be a plain client plus hooks;
asking them to host a router is too much. (The admin app uses tRPC for its own reasons.)

**Own repo, shared core.** expo-spree has its own release cadence and audience, so it lives in
its own repo and depends on the two shared packages from spree-admin-native (ADR 0002 here,
ADR 0009 there). Until those packages are on npm, they come in as pnpm git dependencies.

## 4. Features

| Area | What the kit does | From BeeperNative |
| --- | --- | --- |
| Catalog | Products, taxons/categories, search, featured collections, pagination, image sizes | `products.ts`, `getTaxon*` |
| Variants | Option groups, chip states (available / unavailable with selection), default pick, resolve selection → variant | `productVariants.ts` (pure, well tested) |
| Cart | Guest and signed-in carts, merge on sign-in, optimistic quantity changes, coupons, unavailable-line detection with human messages | `cart.ts`, `CartItemUnavailableError` |
| Checkout | State machine over address → delivery → payment → confirm, shipping-rate estimate, payment plug-ins, completion | `checkout.ts`, `useCheckout` |
| Account | Sign up, sign in, password reset, profile, addresses, saved cards, order history | `account.ts`, `auth.ts` |
| Purchase guards | Rules that stop items being bought in-app (e.g. digital goods App Store rules require through IAP) with a clear message | `digitalGuard.ts` |
| Resilience | Error kinds, retry with `Retry-After`, online/focus managers, persisted cache with a size cap | `api/http/*` (now in `@instincts/spree-sdk`) |
| Storage | Tokens in `expo-secure-store`; cart token survives restarts | `token` atom |
| Deep links | Config plugin for universal links to `/products/:slug` and order status | — |

## 5. Principles

- **Headless first.** Hooks and pure helpers. An optional, themeable UI kit
  (`expo-spree/ui`: ProductCard, VariantPicker, CartLine, CheckoutSheet) comes later and uses
  `@instincts/spree-ui` tokens.
- **Capabilities, not versions.** Coupons, gift cards, markets and price lists appear when the
  store supports them.
- **Bring your own state.** Hooks are TanStack Query; no global store library is required.
- **Tested against real Spree.** The storefront contract suite runs on spree-admin-native's
  Docker matrix (4.2 and 6.0 today).

## 6. Phasing

| Phase | Scope |
| --- | --- |
| S0 | Repo, tooling, git dependency on the shared packages, Docker matrix reuse in CI |
| S1 | `@instincts/expo-spree-storefront` catalog + cart on both adapters; `expo-spree` provider and catalog/cart hooks; `apps/example` |
| S2 | Checkout state machine, `payments-stripe`, purchase guards |
| S3 | Account, addresses, orders, password reset |
| S4 | BeeperNative migrates `src/api/spree` + cart atoms to `expo-spree` (proof in production) |
| S5 | `expo-spree/ui` kit, docs site, 1.0 |

## 7. Open questions

1. Payment providers beyond Stripe for v1 (Adyen, PayPal via `spree_paypal_checkout`?).
2. Whether the example storefront ships as a template (`create-expo-app --template`).
3. Store API v3 cart token and customer login shapes (spike in S1 against the 6.0 store).
4. How a 4.x app finds its store code for `stores/:code` (config, or try the default `spree`).
