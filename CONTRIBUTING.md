# Contributing

## Ground rules

- **Capabilities, not versions.** Never branch on a Spree version in hooks; ask the adapter.
- **Spree payloads stay in adapters.** Hooks and apps see `@instincts/spree-domain` types only.
- **Tests first.** New adapter behaviour needs a recorded fixture and a contract test against the
  Docker Spree matrix from spree-admin-native (`node scripts/spree-up.mjs` there).
- **Shared code goes upstream.** Changes to money, models, transport or errors belong in
  spree-admin-native's `domain` / `spree-sdk` packages.

## Commits

`[Type]: Title. Changes:` followed by a numbered list (`1.` per line). Types: Feature, Fix,
Chore, Docs, Refactor, Test. Package changes need a Changeset.
