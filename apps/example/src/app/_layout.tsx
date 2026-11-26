import { Stack } from 'expo-router';
import { SpreeProvider } from 'expo-spree';
import { secureStorage } from 'expo-spree/secure-store';
import { storeConfig } from '@/lib/config';
import { c } from '@/lib/theme';

export default function RootLayout() {
  return (
    <SpreeProvider config={storeConfig} storage={secureStorage}>
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: c.bg },
          contentStyle: { backgroundColor: c.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Shop' }} />
        <Stack.Screen name="product/[slug]" options={{ title: '' }} />
        <Stack.Screen name="cart" options={{ title: 'Cart', presentation: 'modal' }} />
      </Stack>
    </SpreeProvider>
  );
}
