import { formatMoney } from '@instincts/spree-domain';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCart, useProduct, useVariantPicker } from 'expo-spree';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { c } from '@/lib/theme';

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const product = useProduct(slug);
  const picker = useVariantPicker(product.data);
  const { add, ready } = useCart();

  if (product.isPending) return <ActivityIndicator style={{ marginTop: 40 }} />;
  if (!product.data) return <Text style={styles.error}>{product.error?.message ?? 'Not found.'}</Text>;
  const p = product.data;
  const v = picker.variant;
  const canBuy = !!v && v.purchasable !== false && ready;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Stack.Screen options={{ title: p.name }} />
      <View style={styles.hero}>
        {(v?.imageUrl ?? p.imageUrl) ? (
          <Image
            source={v?.imageUrl ?? p.imageUrl ?? undefined}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : null}
      </View>
      <View style={{ gap: 4 }}>
        <Text style={styles.title}>{p.name}</Text>
        {v?.price ? <Text style={styles.price}>{formatMoney(v.price)}</Text> : null}
      </View>

      {picker.groups.map((g) => (
        <View key={g.optionTypeId} style={{ gap: 8 }}>
          <Text style={styles.label}>{g.presentation}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {g.values.map((val) => {
              const state = picker.stateOf(g.optionTypeId, val.id);
              const on = picker.selection[g.optionTypeId] === val.id;
              return (
                <Pressable
                  key={val.id}
                  disabled={state === 'unavailable'}
                  onPress={() => picker.select(g.optionTypeId, val.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, disabled: state === 'unavailable' }}
                  accessibilityLabel={`${g.presentation} ${val.presentation}${state === 'available' ? '' : ', sold out'}`}
                  style={[styles.option, on && styles.optionOn, state === 'unavailable' && { opacity: 0.4 }]}
                >
                  {val.color ? <View style={[styles.swatch, { backgroundColor: val.color }]} /> : null}
                  <Text style={[{ color: on ? c.surface : c.ink }, state !== 'available' && styles.struck]}>
                    {val.presentation}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}

      {add.error ? <Text style={styles.error}>{add.error.message}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={!canBuy || add.isPending}
        onPress={() => v && add.mutate({ variantId: v.id }, { onSuccess: () => router.push('/cart') })}
        style={[styles.buy, (!canBuy || add.isPending) && { opacity: 0.5 }]}
      >
        <Text style={styles.buyText}>{add.isPending ? 'Adding…' : canBuy ? 'Add to cart' : 'Sold out'}</Text>
      </Pressable>
      {p.description ? <Text style={{ color: c.muted, lineHeight: 21 }}>{p.description}</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { aspectRatio: 1, borderRadius: 12, backgroundColor: c.surface, overflow: 'hidden' },
  title: { fontSize: 22, fontWeight: '700', color: c.ink },
  price: { fontSize: 18, color: c.ink, fontVariant: ['tabular-nums'] },
  label: { fontSize: 12, letterSpacing: 1, textTransform: 'uppercase', color: c.muted },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  optionOn: { backgroundColor: c.ink, borderColor: c.ink },
  swatch: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
  struck: { textDecorationLine: 'line-through' },
  buy: { backgroundColor: c.accent, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  buyText: { color: c.onAccent, fontWeight: '600', fontSize: 16 },
  error: { color: c.critical },
});
