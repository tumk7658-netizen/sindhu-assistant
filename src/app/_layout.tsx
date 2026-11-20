import "../../lib/sindhu/geofence-background-task";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import type { ErrorBoundaryProps } from 'expo-router';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import AppTabs from '@/components/app-tabs';
import {
  markSindhuStartupStage,
  reportSindhuStartupError,
  subscribeSindhuStartup,
  getSindhuStartupSnapshot,
  type SindhuStartupSnapshot,
} from '@/lib/sindhu/startup-diagnostics';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const [startup, setStartup] = useState<SindhuStartupSnapshot>({
    stage: 'ROOT_LAYOUT_IMPORTS_COMPLETE',
    error: null,
    updatedAt: Date.now(),
  });
  const [startupTimedOut, setStartupTimedOut] = useState(false);

  useEffect(() => {
    markSindhuStartupStage('ROOT_LAYOUT_MOUNTED');
    const unsubscribe = subscribeSindhuStartup(setStartup);

    // Native SplashScreenManager waits for React Native CONTENT_APPEARED.
    // If that marker is delayed after the root layout has mounted, release
    // the native launch screen so the in-app diagnostic fallback can render.
    const splashFallback = setTimeout(() => {
      if (getSindhuStartupSnapshot().stage === 'HOME_SCREEN_EFFECTS_MOUNTED') return;
      markSindhuStartupStage('SPLASH_CONTENT_APPEARED_FALLBACK');
      void SplashScreen.hideAsync()
        .then(() => markSindhuStartupStage('SPLASH_HIDE_FALLBACK_COMPLETED'))
        .catch(reportSindhuStartupError);
    }, 8000);

    // Capture uncaught JS errors while preserving React Native's default handler.
    const errorUtils = (globalThis as typeof globalThis & {
      ErrorUtils?: {
        getGlobalHandler?: () => (error: Error, isFatal?: boolean) => void;
        setGlobalHandler?: (handler: (error: Error, isFatal?: boolean) => void) => void;
      };
    }).ErrorUtils;
    const previousHandler = errorUtils?.getGlobalHandler?.();
    errorUtils?.setGlobalHandler?.((error, isFatal) => {
      reportSindhuStartupError(error);
      console.error('[SINDHU_STARTUP_FATAL]', Boolean(isFatal));
      previousHandler?.(error, isFatal);
    });

    // Show a recoverable diagnostic screen if JavaScript startup stalls.
    const timeout = setTimeout(() => {
      markSindhuStartupStage('STARTUP_TIMEOUT_12S');
      setStartupTimedOut(true);
    }, 12000);

    return () => {
      clearTimeout(timeout);
      clearTimeout(splashFallback);
      unsubscribe();
      if (previousHandler) errorUtils?.setGlobalHandler?.(previousHandler);
    };
  }, []);

  if (startupTimedOut) {
    return (
      <View style={styles.errorScreen}>
        <Text style={styles.title}>சிந்து தொடங்குவதில் தாமதம்</Text>
        <Text style={styles.message}>கடைசியாக இயங்கிய நிலை: {startup.stage}</Text>
        <Text selectable style={styles.message}>
          {startup.error || 'JavaScript பிழை பதிவு கிடைக்கவில்லை. Native startup அல்லது route loading சிக்கலை logcat மூலம் பார்க்க வேண்டும்.'}
        </Text>
        <Pressable onPress={() => {
          setStartupTimedOut(false);
          markSindhuStartupStage('USER_RETRY');
        }} style={styles.button}>
          <Text style={styles.buttonText}>மீண்டும் முயற்சி செய்</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AppTabs />
    </ThemeProvider>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportSindhuStartupError(error);
    markSindhuStartupStage('EXPO_ROUTER_ERROR_BOUNDARY');
  }, [error]);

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
  message: { fontSize: 13, color: '#7A2945', lineHeight: 20, marginBottom: 10 },
  button: { marginTop: 24, padding: 14, borderRadius: 12, backgroundColor: '#7655E9' },
  buttonText: { textAlign: 'center', color: '#FFFFFF', fontWeight: '700' },
});
