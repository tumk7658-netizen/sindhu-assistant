import { useEffect } from 'react';
import { Alert } from 'react-native';
import * as Linking from 'expo-linking';
import { handleXasiOAuthCallback } from '@/lib/xasi/server-auth';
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

  useEffect(() => {
    let active = true;
    const processUrl = async (url: string) => {
      try {
        const ok = await handleXasiOAuthCallback(url);
        if (active && ok) Alert.alert('XASI', 'சர்வர் உள்நுழைவு வெற்றிகரமாக இணைக்கப்பட்டது.');
      } catch (error) {
        if (active) Alert.alert('XASI உள்நுழைவு தோல்வி', error instanceof Error ? error.message : 'மீண்டும் முயற்சிக்கவும்.');
      }
    };
    const subscription = Linking.addEventListener('url', ({ url }) => { void processUrl(url); });
    void Linking.getInitialURL().then(url => { if (url) void processUrl(url); });
    return () => { active = false; subscription.remove(); };
  }, []);

  // Load background task modules only after the root React tree has mounted.
  // A native TaskManager initialization error must not block Home navigation.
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
