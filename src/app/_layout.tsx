import { useEffect } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';
import AppTabs from '@/components/app-tabs';

// Open the Home tab as the app's initial route.
export const unstable_settings = {
  initialRouteName: 'index',
};

export default function TabLayout() {
  const colorScheme = useColorScheme();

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
