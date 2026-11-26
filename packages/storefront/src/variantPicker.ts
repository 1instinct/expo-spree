import type { OptionType, Variant } from '@instincts/spree-domain';

/**
 * Variant picker logic, ported from BeeperNative `src/api/spree/productVariants.ts` onto the
 * shared domain types. Pure functions: hooks and UI kits build on them.
 */

export interface OptionGroup {
  optionTypeId: string;
  name: string;
  presentation: string;
  position: number;
  values: { id: string; name: string; presentation: string; position: number; color: string | null }[];
}

/** optionTypeId → optionValueId */
export type OptionSelection = Record<string, string>;

export type ChipState = 'available' | 'unavailableWithSelection' | 'unavailable';

/** Orderable now: the API's own flag when it sends one, else stock (untracked stock is orderable). */
export const isPurchasable = (v: Pick<Variant, 'purchasable' | 'totalOnHand'>): boolean =>
  v.purchasable ?? (v.totalOnHand === null || v.totalOnHand > 0);

/** Stock on hand, never contradicting an explicit "not purchasable" from the store. */
const inStock = (v: Pick<Variant, 'purchasable' | 'totalOnHand'>) =>
  v.purchasable !== false && (v.totalOnHand === null || v.totalOnHand > 0);

/**
 * One group per option type the non-master variants actually use, ordered by position; values
 * de-duplicated and ordered by position. Declared-but-unused option types produce no group.
 */
export function buildOptionGroups(
  variants: readonly Variant[],
  optionTypes: readonly OptionType[] = [],
): OptionGroup[] {
  const groups = new Map<string, OptionGroup>();
  for (const v of variants) {
    if (v.isMaster) continue;
    for (const ov of v.optionValues) {
      let g = groups.get(ov.optionTypeId);
      if (!g) {
        const ot = optionTypes.find((t) => t.id === ov.optionTypeId);
        g = {
          optionTypeId: ov.optionTypeId,
          name: ot?.name ?? '',
          presentation: ot?.presentation || ot?.name || 'Option',
          position: ot?.position ?? 0,
          values: [],
        };
        groups.set(ov.optionTypeId, g);
      }
      if (!g.values.some((x) => x.id === ov.id)) {
        g.values.push({
          id: ov.id,
          name: ov.name,
          presentation: ov.presentation,
          position: ov.position,
          color: ov.color,
        });
      }
    }
  }
  return [...groups.values()]
    .sort((a, b) => a.position - b.position)
    .map((g) => ({ ...g, values: [...g.values].sort((a, b) => a.position - b.position) }));
}

const valueFor = (v: Variant, typeId: string) => v.optionValues.find((ov) => ov.optionTypeId === typeId)?.id;

const matches = (v: Variant, groups: readonly OptionGroup[], sel: OptionSelection) =>
  groups.every(
    (g) => sel[g.optionTypeId] !== undefined && valueFor(v, g.optionTypeId) === sel[g.optionTypeId],
  );

const complete = (v: Variant, groups: readonly OptionGroup[]) =>
  !v.isMaster && groups.every((g) => valueFor(v, g.optionTypeId) !== undefined);

export function selectionForVariant(v: Variant, groups: readonly OptionGroup[]): OptionSelection {
  const sel: OptionSelection = {};
  for (const g of groups) {
    const id = valueFor(v, g.optionTypeId);
    if (id !== undefined) sel[g.optionTypeId] = id;
  }
  return sel;
}

/** The non-master variant matching every group's selected value, or null. */
export function resolveVariant(
  variants: readonly Variant[],
  groups: readonly OptionGroup[],
  sel: OptionSelection,
): Variant | null {
  if (groups.length === 0) return null;
  return variants.find((v) => !v.isMaster && matches(v, groups, sel)) ?? null;
}

/** First in-stock combination, else first purchasable one, else the first variant's. */
export function defaultSelection(
  variants: readonly Variant[],
  groups: readonly OptionGroup[],
): OptionSelection {
  const candidates = variants.filter((v) => complete(v, groups));
  const v = candidates.find(inStock) ?? candidates.find(isPurchasable) ?? candidates[0];
  return v ? selectionForVariant(v, groups) : {};
}

/**
 * - `available`: a purchasable variant has this value with the other current selections.
 * - `unavailableWithSelection`: purchasable only in another combination (strike through, still
 *   tappable; tapping moves the other options to the closest purchasable combination).
 * - `unavailable`: no purchasable variant has this value (strike through, disabled).
 */
export function chipState(
  variants: readonly Variant[],
  groups: readonly OptionGroup[],
  sel: OptionSelection,
  typeId: string,
  valueId: string,
): ChipState {
  const withValue = variants.filter(
    (v) => !v.isMaster && isPurchasable(v) && valueFor(v, typeId) === valueId,
  );
  if (withValue.length === 0) return 'unavailable';
  const next = { ...sel, [typeId]: valueId };
  return withValue.some((v) => matches(v, groups, next)) ? 'available' : 'unavailableWithSelection';
}

/** Apply a chip tap. Keeps the other selections when that combination can be bought. */
export function selectOption(
  variants: readonly Variant[],
  groups: readonly OptionGroup[],
  sel: OptionSelection,
  typeId: string,
  valueId: string,
): OptionSelection {
  const next = { ...sel, [typeId]: valueId };
  const exact = resolveVariant(variants, groups, next);
  if (exact && isPurchasable(exact)) return next;
  const score = (v: Variant) =>
    groups.filter((g) => valueFor(v, g.optionTypeId) === next[g.optionTypeId]).length;
  const best = variants
    .filter((v) => complete(v, groups) && isPurchasable(v) && valueFor(v, typeId) === valueId)
    .sort((a, b) => score(b) - score(a))[0];
  return best ? selectionForVariant(best, groups) : next;
}
