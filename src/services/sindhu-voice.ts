import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { SindhuVoice as ExpoSindhuVoice } from '@/modules/sindhu-voice';

// The legacy module is retained only for older speaker-enrollment helpers.
const LegacySindhuVoice = NativeModules.SindhuVoice;

export async function startSindhuVoice(): Promise<boolean> {
  if (Platform.OS !== 'android' || !ExpoSindhuVoice.isAvailable) {
    return false;
  }

  try {
    const microphoneResult = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
    );
    if (microphoneResult !== PermissionsAndroid.RESULTS.GRANTED) return false;

    if (Number(Platform.Version) >= 33) {
      const notificationResult = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
      );
      if (notificationResult !== PermissionsAndroid.RESULTS.GRANTED) return false;
    }

    return await ExpoSindhuVoice.startListening('ta-IN');
  } catch (error) {
    console.error('Sindhu voice start failed:', error);
    return false;
  }
}

export function stopSindhuVoice(): void {
  if (Platform.OS === 'android' && ExpoSindhuVoice.isAvailable) {
    void ExpoSindhuVoice.stopListening().catch(error => {
      console.error('Sindhu voice stop failed:', error);
    });
  }
}

export function onSindhuTranscript(callback: (text: string) => void) {
  if (Platform.OS !== 'android' || !ExpoSindhuVoice.isAvailable) {
    return { remove() {} };
  }
  return ExpoSindhuVoice.addTranscriptListener(event => {
    // Only submit final recognition results; partial results can duplicate AI requests.
    if (event?.text && event.isFinal) callback(event.text);
  });
}

export type FamilyVoiceGender = 'male' | 'female';
export function speakFamilyVoice(text: string, gender: FamilyVoiceGender): boolean {
  if (Platform.OS !== 'android' || !LegacySindhuVoice?.speakFamily) return false;
  LegacySindhuVoice.speakFamily(text, gender);
  return true;
}
export async function beginSpeakerEnrollment(): Promise<boolean> {
  if (Platform.OS !== 'android' || !LegacySindhuVoice?.beginSpeakerEnrollment) return false;
  LegacySindhuVoice.beginSpeakerEnrollment();
  return true;
}
export async function beginSpeakerVerification(): Promise<boolean> {
  if (Platform.OS !== 'android' || !LegacySindhuVoice?.beginSpeakerVerification) return false;
  LegacySindhuVoice.beginSpeakerVerification();
  return true;
}
export async function getSpeakerStatus(): Promise<string> {
  if (Platform.OS !== 'android' || !LegacySindhuVoice?.getSpeakerStatus) return 'unavailable';
  return await LegacySindhuVoice.getSpeakerStatus();
}

export async function enrollMasterSpeaker(): Promise<{success: boolean}> {
  if (Platform.OS !== 'android' || !LegacySindhuVoice) throw new Error('Android voice module unavailable');
  const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (mic !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  if (Number(Platform.Version) >= 33) {
    const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('அறிவிப்பு அனுமதி தேவை');
  }
  return await LegacySindhuVoice.enrollMasterSpeaker();
}

export async function verifyMasterSpeaker(): Promise<{success: boolean; similarity?: number}> {
  if (Platform.OS !== 'android' || !LegacySindhuVoice) throw new Error('Android voice module unavailable');
  const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (mic !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  if (Number(Platform.Version) >= 33) {
    const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('அறிவிப்பு அனுமதி தேவை');
  }
  return await LegacySindhuVoice.verifyMasterSpeaker();
}

async function ensureMasterMicPermission(): Promise<void> {
  if (Platform.OS !== 'android' || !LegacySindhuVoice) throw new Error('Android voice module unavailable');
  const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (mic !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  if (Number(Platform.Version) >= 33) {
    const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('அறிவிப்பு அனுமதி தேவை');
  }
}

export async function createMasterSecretCodes(): Promise<string[]> {
  await ensureMasterMicPermission();
  return await LegacySindhuVoice.createMasterSecretCodes();
}

export async function verifyMasterTrustedSession(codes: string[]): Promise<{active: boolean; durationMs: number}> {
  await ensureMasterMicPermission();
  return await LegacySindhuVoice.verifyMasterTrustedSession(codes);
}

export async function isMasterTrustedSessionActive(): Promise<{active: boolean; remainingMs: number}> {
  if (Platform.OS !== 'android' || !LegacySindhuVoice) return {active:false, remainingMs:0};
  return await LegacySindhuVoice.isMasterTrustedSessionActive();
}
