# @instincts/expo-spree-storefront

A framework-free storefront client for [Spree Commerce](https://spreecommerce.org) 4.2 → 6.x:
catalog, variant picker and cart, with one interface over Spree's Storefront API v2 and Store
API v3. Works in React Native, browsers and Node 18+.

```sh
npm install @instincts/expo-spree-storefront
```

```ts
import { createStorefront } from '@instincts/expo-spree-storefront';

const shop = await createStorefront({ url: 'https://shop.example.com' }); // add publishableKey for v3
const { items } = await shop.catalog.listProducts({ perPage: 20 });
let cart = await shop.cart.create();
cart = await shop.cart.add(cart, items[0].variants[0].id, 1); // a Cart is its own CartRef
```

Models (`Product`, `Variant`, `Cart`, `Money`…) come from
[`@instincts/spree-domain`](https://www.npmjs.com/package/@instincts/spree-domain). For React hooks,
use [`expo-spree`](https://www.npmjs.com/package/expo-spree). MIT.
