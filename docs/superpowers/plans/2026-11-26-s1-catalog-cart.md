# S0–S1: Catalog and Cart — Implementation Plan

> Execute task by task with superpowers `executing-plans`. Each task is TDD. Commit format:
> `[Type]: Title. Changes:` with `1.` list items.

**Goal:** an example Expo app that lists products, picks a variant and manages a guest cart against
the Dockerised Spree 4.2 and 6.0 stores from spree-admin-native.

**Exit criteria:** contract tests green on 4.2 (Storefront v2) and 6.0 (Store v3) for catalog,
variant picking and cart add/update/remove/coupon; the example app does the same on a simulator.

## S0 — Repo

- [ ] **T1 Tooling.** pnpm workspace (`packages/*`, `apps/*`), Turborepo, Biome, Vitest,
      Changesets, TypeScript 5.9 strict. Same presets as spree-admin-native.
- [ ] **T2 Shared core.** Add `@spree-native/domain` and `@spree-native/spree-sdk` as pnpm git
      dependencies on spree-admin-native at a pinned commit (`github:1instinct/spree-admin-native#<sha>&path:/packages/…`).
      Verify both import and typecheck from a scratch test.
- [ ] **T3 CI.** Lint/typecheck/test workflow, plus a contract workflow that checks out
      spree-admin-native and runs its `scripts/spree-up.mjs 4.2|6.0`.

## S1 — Catalog and cart

- [ ] **T4 Domain additions upstream.** In spree-admin-native, add `Taxon`, `OptionType`,
      `OptionValue`, `Image` to `@spree-native/domain`; extend `Variant` with option values.
      (Storefront needs them; the admin will too.) Bump the git pin.
- [ ] **T5 Recordings.** Record Storefront v2 (4.2) and Store v3 (6.0) responses for product
      list, product detail with variants, taxon, cart create/show/add/update/remove/coupon into
      `packages/storefront/test/recordings/<version>/`.
- [ ] **T6 Spike: Store v3 cart and customer tokens.** Find how 6.0 identifies a guest cart and
      signs a customer in; record the answer in an ADR.
- [ ] **T7 `storefront-v2` catalog adapter** (JSON:API, `include=variants,option_types,images`),
      tested on recordings.
- [ ] **T8 `store-v3` catalog adapter** (publishable key header), tested on recordings.
- [ ] **T9 Variant picker logic.** Port BeeperNative `productVariants.ts` (option groups, chip
      states, resolve, default pick) onto domain types, with its tests.
- [ ] **T10 Cart port** on both adapters: create, get, add, update quantity, remove, apply/remove
      coupon, unavailable-line errors (`CartItemUnavailableError` from BeeperNative).
- [ ] **T11 Contract suite** for catalog and cart on 4.2 and 6.0.
- [ ] **T12 `expo-spree` provider and hooks:** `SpreeProvider`, `useProducts`, `useProduct`,
      `useVariantPicker`, `useCart` with optimistic quantity changes, cart token in
      `expo-secure-store`.
- [ ] **T13 `apps/example`** (Expo SDK 58): product grid, product page with variant picker, cart.
      RNTL tests with mocked fetch, like spree-admin-native's Connect test.
