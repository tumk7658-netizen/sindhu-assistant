import { NativeModules, PermissionsAndroid, Platform } from 'react-native';

const { SindhuVoice } = NativeModules;

export async function startSindhuVoice(): Promise<boolean> {
  if (Platform.OS !== 'android' || !SindhuVoice) {
    return false;
  }

  try {
    const microphoneResult = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );

    if (microphoneResult !== PermissionsAndroid.RESULTS.GRANTED) {
      return false;
    }

    if (Number(Platform.Version) >= 33) {
      const notificationResult = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );

      if (notificationResult !== PermissionsAndroid.RESULTS.GRANTED) {
        return false;
      }
    }

    SindhuVoice.startService();
    return true;
  } catch (error) {
    console.error('Sindhu voice start failed:', error);
    return false;
  }
}

export function stopSindhuVoice(): void {
  if (Platform.OS === 'android' && SindhuVoice) {
    SindhuVoice.stopService();
  }
}
