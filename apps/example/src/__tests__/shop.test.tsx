import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { memoryStorage, SpreeProvider } from 'expo-spree';
import CartScreen from '@/app/cart';
import ProductScreen from '@/app/product/[slug]';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  router: { push: (...a: unknown[]) => mockPush(...a) },
  useLocalSearchParams: () => ({ slug: 'tee' }),
}));
jest.mock('expo-image', () => ({ Image: () => null }));

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const ov = (id: string, label: string, color: string | null) => ({
  id,
  option_type_id: 'color',
  name: id,
  label,
  position: 1,
  color_code: color,
});
const items: {
  id: string;
  variant_id: string;
  name: string;
  slug: string;
  options_text: string;
  quantity: number;
  price: string;
  total: string;
  thumbnail_url: null;
}[] = [];
const cart = () => ({
  id: 'cart_1',
  token: 'tok',
  number: 'R1',
  currency: 'USD',
  total_quantity: items.reduce((n, i) => n + i.quantity, 0),
  item_total: items.reduce((n, i) => n + Number(i.total), 0).toFixed(2),
  discount_total: '0',
  delivery_total: '0',
  tax_total: '0',
  total: items.reduce((n, i) => n + Number(i.total), 0).toFixed(2),
  items,
});

beforeAll(() => {
  globalThis.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    const path = new URL(url).pathname;
    if (path === '/api/v3/store/store') return json(200, {});
    if (path === '/api/v3/store/products/tee')
      return json(200, {
        id: 'p1',
        name: 'Field Tee',
        slug: 'tee',
        description: 'Heavy cotton.',
        thumbnail_url: null,
        price: { amount: '30.00', currency: 'USD', compare_at_amount: null },
        option_types: [{ id: 'color', name: 'color', label: 'Color', position: 1 }],
        variants: [
          {
            id: 'v_red',
            sku: 'R',
            options_text: 'Color: Red',
            purchasable: false,
            in_stock: false,
            thumbnail_url: null,
            price: null,
            option_values: [ov('red', 'Red', '#C0392B')],
          },
          {
            id: 'v_navy',
            sku: 'N',
            options_text: 'Color: Navy',
            purchasable: true,
            in_stock: true,
            thumbnail_url: null,
            price: null,
            option_values: [ov('navy', 'Navy', '#1F2A44')],
          },
        ],
      });
    if (path === '/api/v3/store/carts') return json(201, cart());
    if (path === '/api/v3/store/carts/cart_1/items' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body));
      items.push({
        id: 'li_1',
        variant_id: body.variant_id,
        name: 'Field Tee',
        slug: 'tee',
        options_text: 'Color: Navy',
        quantity: 1,
        price: '30.00',
        total: '30.00',
        thumbnail_url: null,
      });
      return json(201, cart());
    }
    if (path === '/api/v3/store/carts/cart_1') return json(200, cart());
    return json(404, {});
  }) as unknown as typeof fetch;
});

const config = { url: 'shop.test', publishableKey: 'pk_test' };

describe('example storefront', () => {
  it('picks the purchasable colour, adds it to the cart and shows the cart', async () => {
    const storage = memoryStorage();
    await render(
      <SpreeProvider config={config} storage={storage}>
        <ProductScreen />
      </SpreeProvider>,
    );
    expect(await screen.findByText('Field Tee')).toBeTruthy();
    expect(screen.getByLabelText('Color Red, sold out')).toBeTruthy();
    expect(screen.getByText('$30.00')).toBeTruthy();

    await fireEvent.press(screen.getByText('Add to cart'));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/cart'));

    await render(
      <SpreeProvider config={config} storage={storage}>
        <CartScreen />
      </SpreeProvider>,
    );
    expect(await screen.findByText('Color: Navy')).toBeTruthy();
    expect(screen.getAllByText('$30.00').length).toBeGreaterThan(0);
  });
});
