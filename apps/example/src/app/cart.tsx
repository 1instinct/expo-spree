import { formatMoney } from '@instincts/spree-domain';
import { useCart } from 'expo-spree';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { c } from '@/lib/theme';

export default function CartScreen() {
  const { cart, isLoading, setQuantity, remove, applyCoupon } = useCart();
  const [code, setCode] = useState('');

  if (isLoading) return <ActivityIndicator style={{ marginTop: 40 }} />;
  if (!cart || cart.lines.length === 0) return <Text style={styles.empty}>Your cart is empty.</Text>;

  return (
    <FlatList
      data={cart.lines}
      keyExtractor={(l) => l.id}
      contentContainerStyle={{ padding: 16, gap: 12 }}
      renderItem={({ item }) => (
        <View style={styles.line}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name}>{item.name}</Text>
            {item.optionsText ? <Text style={styles.muted}>{item.optionsText}</Text> : null}
            <View style={styles.stepper}>
              <Pressable
                accessibilityLabel={`Fewer ${item.name}`}
                onPress={() =>
                  item.quantity > 1
                    ? setQuantity.mutate({ lineId: item.id, quantity: item.quantity - 1 })
                    : remove(item.id)
                }
                style={styles.step}
              >
                <Text style={styles.stepText}>−</Text>
              </Pressable>
              <Text accessibilityLabel={`Quantity ${item.quantity}`} style={styles.qty}>
                {item.quantity}
              </Text>
              <Pressable
                accessibilityLabel={`More ${item.name}`}
                onPress={() => setQuantity.mutate({ lineId: item.id, quantity: item.quantity + 1 })}
                style={styles.step}
              >
                <Text style={styles.stepText}>+</Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.money}>{formatMoney(item.total)}</Text>
        </View>
      )}
      ListFooterComponent={
        <View style={{ gap: 12, marginTop: 8 }}>
          {setQuantity.error ? <Text style={styles.error}>{setQuantity.error.message}</Text> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              value={code}
              onChangeText={setCode}
              placeholder="Coupon code"
              autoCapitalize="characters"
              style={styles.input}
              accessibilityLabel="Coupon code"
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => code && applyCoupon.mutate(code)}
              style={styles.apply}
            >
              <Text style={{ color: c.surface, fontWeight: '600' }}>Apply</Text>
            </Pressable>
          </View>
          {applyCoupon.error ? <Text style={styles.error}>{applyCoupon.error.message}</Text> : null}
          <Row label="Items" value={formatMoney(cart.itemTotal)} />
          {Number(cart.discountTotal.amount) > 0 ? (
            <Row label="Discount" value={`−${formatMoney(cart.discountTotal)}`} />
          ) : null}
          <Row label="Total" value={formatMoney(cart.total)} strong />
        </View>
      }
    />
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={[styles.muted, strong && { color: c.ink, fontWeight: '700' }]}>{label}</Text>
      <Text style={[styles.money, strong && { fontWeight: '700' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { color: c.muted, textAlign: 'center', marginTop: 40 },
  line: { flexDirection: 'row', gap: 12, backgroundColor: c.surface, borderRadius: 12, padding: 12 },
  name: { color: c.ink, fontWeight: '600' },
  muted: { color: c.muted },
  money: { color: c.ink, fontVariant: ['tabular-nums'] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  step: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 18, color: c.ink },
  qty: { minWidth: 20, textAlign: 'center', color: c.ink, fontVariant: ['tabular-nums'] },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: c.line,
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: c.surface,
    minHeight: 44,
  },
  apply: { backgroundColor: c.ink, borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center' },
  error: { color: c.critical },
});
