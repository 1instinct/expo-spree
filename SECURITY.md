# Security Policy

## Reporting a vulnerability

Please report privately through GitHub: **Security → Report a vulnerability** on this repository.
Do not open public issues for security problems. We aim to acknowledge within 3 working days and
to ship a fix or mitigation within 30 days for high-severity issues.

## Design notes

- Customer tokens and cart tokens are stored with `expo-secure-store`, never in AsyncStorage.
- The Store API v3 publishable key (`pk_…`) is public by design; never put a secret key (`sk_…`)
  in an app.
- Payment details go straight to the payment provider's SDK (e.g. Stripe PaymentSheet); expo-spree
  never handles raw card data.
