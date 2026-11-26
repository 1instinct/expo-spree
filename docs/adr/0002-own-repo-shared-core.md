# 2. Own repo, shared core from spree-admin-native

- Status: Accepted · 2026-11-26 · Supersedes spree-admin-native ADR 0007 (monorepo placement)

## Context
The storefront kit was first planned inside the spree-admin-native monorepo. It has a different
audience (any Expo app developer), release cadence and API surface (Storefront/Store APIs, not
admin APIs), so it now has its own repo.

## Decision
- expo-spree lives in `1instinct/expo-spree`.
- It depends on `@spree-native/domain` and `@spree-native/spree-sdk` from spree-admin-native
  instead of copying them. Until they are published to npm, they come in as pnpm git
  dependencies pinned to a commit.
- Contract tests reuse spree-admin-native's Docker Spree matrix (CI checks that repo out).
- No tRPC: a plain client plus TanStack Query hooks.

## Consequences
- Changes to shared models or transport are made upstream first.
- Publishing the two shared packages to npm unblocks normal semver dependencies (and needs the
  `@spree-native` and `@expo-spree` npm scopes claimed).
