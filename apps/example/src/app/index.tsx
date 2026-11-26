import { formatMoney, sellableVariants } from '@instincts/spree-domain';
import { Image } from 'expo-image';
import { Link, Stack } from 'expo-router';
import { useCart, useProducts, useTaxons } from 'expo-spree';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { c } from '@/lib/theme';

export default function ShopScreen() {
  const [taxon, setTaxon] = useState<string | undefined>();
  const taxons = useTaxons();
  const products = useProducts(taxon ? { taxon, perPage: 12 } : { perPage: 12 });
  const { cart } = useCart();
  const items = products.data?.pages.flatMap((p) => p.items) ?? [];
  const roots = (taxons.data?.items ?? []).filter((t) => t.parentId !== null).slice(0, 8);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Link href="/cart" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Cart, ${cart?.itemCount ?? 0} items`}
              >
                <Text style={styles.cartLink}>Cart{cart?.itemCount ? ` (${cart.itemCount})` : ''}</Text>
              </Pressable>
            </Link>
          ),
        }}
      />
      <FlatList
        data={items}
        numColumns={2}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 12, gap: 12 }}
        columnWrapperStyle={{ gap: 12 }}
        ListHeaderComponent={
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
          >
            {[{ id: 'all', name: 'All', permalink: undefined as string | undefined }, ...roots].map((t) => {
              const on = t.permalink === taxon;
              return (
                <Pressable
                  key={t.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  onPress={() => setTaxon(t.permalink)}
                  style={[styles.chip, on && styles.chipOn]}
                >
                  <Text style={{ color: on ? c.surface : c.ink }}>{t.name}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        }
        ListEmptyComponent={
          products.isPending ? (
            <ActivityIndicator style={{ marginTop: 40 }} />
          ) : (
            <Text style={styles.empty}>{products.error?.message ?? 'No products here yet.'}</Text>
          )
        }
        onEndReached={() => products.hasNextPage && !products.isFetchingNextPage && products.fetchNextPage()}
        renderItem={({ item }) => {
          const price = sellableVariants(item)[0]?.price;
          return (
            <Link href={{ pathname: '/product/[slug]', params: { slug: item.slug } }} asChild>
              <Pressable style={styles.card} accessibilityRole="link" accessibilityLabel={item.name}>
                <View style={styles.thumb}>
                  {item.imageUrl ? (
                    <Image source={item.imageUrl} style={StyleSheet.absoluteFill} contentFit="cover" />
                  ) : null}
                </View>
                <Text numberOfLines={2} style={styles.name}>
                  {item.name}
                </Text>
                {price ? <Text style={styles.price}>{formatMoney(price)}</Text> : null}
              </Pressable>
            </Link>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  cartLink: { color: c.ink, fontWeight: '600', padding: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: c.line,
    backgroundColor: c.surface,
  },
  chipOn: { backgroundColor: c.ink, borderColor: c.ink },
  card: {
    flex: 1,
    backgroundColor: c.surface,
    borderRadius: 12,
    padding: 8,
    gap: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
  },
  thumb: { aspectRatio: 1, borderRadius: 8, backgroundColor: c.bg, overflow: 'hidden' },
  name: { color: c.ink, fontWeight: '500' },
  price: { color: c.ink, fontVariant: ['tabular-nums'] },
  empty: { color: c.muted, textAlign: 'center', marginTop: 40 },
});
