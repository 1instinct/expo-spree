import type { OptionType, Variant } from '@instincts/spree-domain';
import { describe, expect, it } from 'vitest';
import {
  buildOptionGroups,
  chipState,
  defaultSelection,
  isPurchasable,
  resolveVariant,
  selectOption,
} from './variantPicker';

const usd = (amount: string) => ({ amount, currency: 'USD' });
const COLOR = 'ot-color';
const SIZE = 'ot-size';
const ov = (id: string, optionTypeId: string, presentation: string, position: number) => ({
  id,
  optionTypeId,
  name: presentation.toLowerCase(),
  presentation,
  position,
  color: null,
});
const red = ov('red', COLOR, 'Red', 1);
const blue = ov('blue', COLOR, 'Blue', 2);
const s = ov('s', SIZE, 'S', 1);
const m = ov('m', SIZE, 'M', 2);

const variant = (
  id: string,
  values: ReturnType<typeof ov>[],
  stock: number | null,
  extra: Partial<Variant> = {},
): Variant => ({
  id,
  sku: id,
  optionsText: null,
  isMaster: false,
  price: usd('10.00'),
  compareAtPrice: null,
  totalOnHand: stock,
  imageUrl: null,
  optionValues: values,
  images: [],
  purchasable: null,
  ...extra,
});

const optionTypes: OptionType[] = [
  { id: SIZE, name: 'size', presentation: 'Size', position: 2 },
  { id: COLOR, name: 'color', presentation: 'Color', position: 1 },
];

// Red/S in stock, Red/M sold out, Blue/S sold out, Blue/M in stock.
const variants = [
  variant('master', [], 0, { isMaster: true }),
  variant('red-s', [red, s], 3),
  variant('red-m', [m, red], 0),
  variant('blue-s', [blue, s], 0),
  variant('blue-m', [blue, m], 5),
];
const groups = buildOptionGroups(variants, optionTypes);

describe('buildOptionGroups', () => {
  it('orders groups and values by position and skips the master', () => {
    expect(groups.map((g) => g.presentation)).toEqual(['Color', 'Size']);
    expect(groups[0]?.values.map((v) => v.presentation)).toEqual(['Red', 'Blue']);
    expect(groups[1]?.values.map((v) => v.presentation)).toEqual(['S', 'M']);
  });

  it('drops option types no variant uses', () => {
    const unused: OptionType = { id: 'ot-fit', name: 'fit', presentation: 'Fit', position: 3 };
    expect(buildOptionGroups(variants, [...optionTypes, unused])).toHaveLength(2);
  });
});

describe('isPurchasable', () => {
  it('trusts the API flag, else stock (untracked stock counts as available)', () => {
    expect(isPurchasable(variant('a', [], 0, { purchasable: true }))).toBe(true);
    expect(isPurchasable(variant('a', [], 4, { purchasable: false }))).toBe(false);
    expect(isPurchasable(variant('a', [], 0))).toBe(false);
    expect(isPurchasable(variant('a', [], null))).toBe(true);
  });
});

describe('selection', () => {
  it('starts on the first in-stock combination', () => {
    expect(defaultSelection(variants, groups)).toEqual({ [COLOR]: 'red', [SIZE]: 's' });
  });

  it('resolves a full selection to its variant', () => {
    expect(resolveVariant(variants, groups, { [COLOR]: 'blue', [SIZE]: 'm' })?.id).toBe('blue-m');
    expect(resolveVariant(variants, groups, { [COLOR]: 'blue' })).toBeNull();
  });

  it('marks chips available, available elsewhere, or unavailable', () => {
    const sel = { [COLOR]: 'red', [SIZE]: 's' };
    expect(chipState(variants, groups, sel, COLOR, 'red')).toBe('available');
    // Blue exists only as M in stock; with S selected it's "available with another selection".
    expect(chipState(variants, groups, sel, COLOR, 'blue')).toBe('unavailableWithSelection');
    const soldOut = [variant('g', [ov('green', COLOR, 'Green', 3), s], 0), ...variants];
    expect(chipState(soldOut, buildOptionGroups(soldOut, optionTypes), sel, COLOR, 'green')).toBe(
      'unavailable',
    );
  });

  it('keeps other options when the new combination can be bought', () => {
    const next = selectOption(variants, groups, { [COLOR]: 'blue', [SIZE]: 's' }, SIZE, 'm');
    expect(next).toEqual({ [COLOR]: 'blue', [SIZE]: 'm' });
  });

  it('moves other options to the closest purchasable combination', () => {
    // Red/S selected, tap Blue: Blue/S is sold out, so size moves to M.
    const next = selectOption(variants, groups, { [COLOR]: 'red', [SIZE]: 's' }, COLOR, 'blue');
    expect(next).toEqual({ [COLOR]: 'blue', [SIZE]: 'm' });
  });

  it('never starts on a variant the store marks unpurchasable, even with untracked stock', () => {
    const storefront = [
      variant('s', [s], null, { purchasable: false }),
      variant('m', [m], null, { purchasable: true }),
    ];
    expect(defaultSelection(storefront, buildOptionGroups(storefront, optionTypes))).toEqual({ [SIZE]: 'm' });
  });

  it('handles master-only products', () => {
    const only = [variant('master', [], 2, { isMaster: true })];
    expect(buildOptionGroups(only)).toEqual([]);
    expect(defaultSelection(only, [])).toEqual({});
  });
});
