import React, { useEffect } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import AppTabs from '@/components/app-tabs';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function TabLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}

// Show a readable startup error instead of leaving the Android splash visible forever.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <View style={styles.errorScreen}>
      <Text style={styles.title}>சிந்து திறக்கும்போது பிழை ஏற்பட்டது</Text>
      <Text selectable style={styles.message}>{error.message}</Text>
      <Pressable onPress={retry} style={styles.button}>
        <Text style={styles.buttonText}>மீண்டும் முயற்சி செய்</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  errorScreen: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#FFF1F5' },
  title: { fontSize: 20, fontWeight: '800', color: '#201A3B', marginBottom: 14 },
  message: { fontSize: 13, color: '#7A2945', lineHeight: 20 },
  button: { marginTop: 24, padding: 14, borderRadius: 12, backgroundColor: '#7655E9' },
  buttonText: { textAlign: 'center', color: '#FFFFFF', fontWeight: '700' },
});
