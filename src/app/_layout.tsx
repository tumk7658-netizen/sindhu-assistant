import { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { Alert, Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { xasiHandleOAuthCallback } from '@/lib/_core/auth';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useColorScheme, Pressable, Text, View } from 'react-native';
import AppTabs from '@/components/app-tabs';

// Open the Home tab as the app's initial route.
export const unstable_settings = {
  initialRouteName: 'index',
};

export function ErrorBoundary({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return (
    <View
      style={{
        flex: 1,
        justifyContent: 'center',
        padding: 24,
        backgroundColor: '#F8F6FF',
      }}
    >
      <Text style={{ color: '#201A3B', fontSize: 21, fontWeight: '800' }}>
        சிந்து திறக்க முடியவில்லை
      </Text>
      <Text selectable style={{ color: '#655B83', marginTop: 12 }}>
        {error.message}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={retry}
        style={{
          marginTop: 20,
          padding: 14,
          borderRadius: 12,
          backgroundColor: '#7655E9',
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
          மீண்டும் முயற்சி
        </Text>
      </Pressable>
    </View>
  );
}

export default function TabLayout() {
  const colorScheme = useColorScheme();

  // Load background task modules only after the root React tree has mounted.
  // A native TaskManager initialization error must not block Home navigation.
  useEffect(() => {
    let active = true;
    void SecureStore.getItemAsync("sindhu.settings.v1").then(raw => {
      if (!active || !raw) return;
      try {
        const saved = JSON.parse(raw) as { theme?: unknown };
        Appearance.setColorScheme(saved.theme === "dark" || saved.theme === "light" ? saved.theme : "unspecified");
      } catch { Appearance.setColorScheme("unspecified"); }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const handleUrl = async (url: string) => {
      try {
        await xasiHandleOAuthCallback(url);
        if (active && url.startsWith('xasi://oauth/callback')) Alert.alert('XASI', 'OAuth login வெற்றி.');
      } catch (error) {
        if (active) Alert.alert('XASI OAuth', error instanceof Error ? error.message : 'Login தோல்வியடைந்தது.');
      }
    };
    const subscription = Linking.addEventListener('url', ({ url }) => { void handleUrl(url); });
    void Linking.getInitialURL().then(url => { if (url) void handleUrl(url); });
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    void import('../../lib/sindhu/geofence-background-task').catch((error) => {
      console.error('[SINDHU_GEOFENCE_INIT_FAILED]', error);
    });
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}
