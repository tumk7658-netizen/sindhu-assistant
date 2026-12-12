import React, { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import AppTabs from '@/components/app-tabs';
import {
  markSindhuStartupStage,
  reportSindhuStartupError,
  subscribeSindhuStartup,
  type SindhuStartupSnapshot,
} from '@/lib/sindhu/startup-diagnostics';

void SplashScreen.preventAutoHideAsync().catch((error) => {
  reportSindhuStartupError(error);
});

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const [startup, setStartup] = useState<SindhuStartupSnapshot>({
    stage: 'ROOT_LAYOUT_IMPORTS_COMPLETE',
    error: null,
    updatedAt: 0,
  });
  const [startupTimedOut, setStartupTimedOut] = useState(false);

  useEffect(() => {
    markSindhuStartupStage('ROOT_LAYOUT_MOUNTED');
    const unsubscribe = subscribeSindhuStartup(setStartup);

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

    // Do not leave the native splash covering a JS startup failure indefinitely.
    const timeout = setTimeout(() => {
      markSindhuStartupStage('STARTUP_TIMEOUT_12S');
      setStartupTimedOut(true);
      void SplashScreen.hideAsync().catch(reportSindhuStartupError);
    }, 12000);

    void SplashScreen.hideAsync().catch(reportSindhuStartupError);

    return () => {
      clearTimeout(timeout);
      unsubscribe();
      if (previousHandler) errorUtils?.setGlobalHandler?.(previousHandler);
    };
  }, []);

  if (startupTimedOut) {
    return (
      <View style={styles.errorScreen}>
        <Text style={styles.title}>செசி தொடங்குவதில் தாமதம்</Text>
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
      <View style={styles.appRoot} onLayout={() => {
        void SplashScreen.hideAsync().catch(reportSindhuStartupError);
      }}>
        <AppTabs />
      </View>
    </ThemeProvider>
  );
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportSindhuStartupError(error);
    markSindhuStartupStage('EXPO_ROUTER_ERROR_BOUNDARY');
    void SplashScreen.hideAsync().catch(reportSindhuStartupError);
  }, [error]);

  return (
    <View style={styles.errorScreen}>
      <Text style={styles.title}>செசி திறக்கும்போது பிழை ஏற்பட்டது</Text>
      <Text selectable style={styles.message}>{error.message}</Text>
      <Pressable onPress={retry} style={styles.button}>
        <Text style={styles.buttonText}>மீண்டும் முயற்சி செய்</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  appRoot: { flex: 1 },
  errorScreen: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#FFF1F5' },
  title: { fontSize: 20, fontWeight: '800', color: '#201A3B', marginBottom: 14 },
  message: { fontSize: 13, color: '#7A2945', lineHeight: 20, marginBottom: 10 },
  button: { marginTop: 24, padding: 14, borderRadius: 12, backgroundColor: '#7655E9' },
  buttonText: { textAlign: 'center', color: '#FFFFFF', fontWeight: '700' },
});
