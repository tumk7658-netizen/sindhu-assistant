import { NativeModules, NativeEventEmitter, PermissionsAndroid, Platform } from 'react-native';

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


const voiceEvents = SindhuVoice ? new NativeEventEmitter(SindhuVoice) : null;
export function onSindhuTranscript(callback: (text: string) => void) {
  if (!voiceEvents) return { remove() {} };
  return voiceEvents.addListener('onTranscript', (event: {text?: string}) => {
    if (event?.text) callback(event.text);
  });
}


export type FamilyVoiceGender = 'male' | 'female';
export function speakFamilyVoice(text: string, gender: FamilyVoiceGender): boolean {
  if (Platform.OS !== 'android' || !SindhuVoice?.speakFamily) return false;
  SindhuVoice.speakFamily(text, gender); return true;
}
export async function beginSpeakerEnrollment(): Promise<boolean> {
  if (Platform.OS !== 'android' || !SindhuVoice?.beginSpeakerEnrollment) return false;
  SindhuVoice.beginSpeakerEnrollment(); return true;
}
export async function beginSpeakerVerification(): Promise<boolean> {
  if (Platform.OS !== 'android' || !SindhuVoice?.beginSpeakerVerification) return false;
  SindhuVoice.beginSpeakerVerification(); return true;
}
export async function getSpeakerStatus(): Promise<string> {
  if (Platform.OS !== 'android' || !SindhuVoice?.getSpeakerStatus) return 'unavailable';
  return await SindhuVoice.getSpeakerStatus();
}

export async function enrollMasterSpeaker(): Promise<{success: boolean}> {
  if (Platform.OS !== 'android' || !SindhuVoice) throw new Error('Android voice module unavailable');
  const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (mic !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  if (Number(Platform.Version) >= 33) {
    const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('அறிவிப்பு அனுமதி தேவை');
  }
  return await SindhuVoice.enrollMasterSpeaker();
}

export async function verifyMasterSpeaker(): Promise<{success: boolean; similarity?: number}> {
  if (Platform.OS !== 'android' || !SindhuVoice) throw new Error('Android voice module unavailable');
  const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (mic !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  if (Number(Platform.Version) >= 33) {
    const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('அறிவிப்பு அனுமதி தேவை');
  }
  return await SindhuVoice.verifyMasterSpeaker();
}


async function ensureMasterMicPermission(): Promise<void> {
  if (Platform.OS !== 'android' || !SindhuVoice) throw new Error('Android voice module unavailable');
  const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if (mic !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  if (Number(Platform.Version) >= 33) {
    const notification = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    if (notification !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('அறிவிப்பு அனுமதி தேவை');
  }
}

export async function createMasterSecretCodes(): Promise<string[]> {
  await ensureMasterMicPermission();
  return await SindhuVoice.createMasterSecretCodes();
}

export async function verifyMasterTrustedSession(codes: string[]): Promise<{active: boolean; durationMs: number}> {
  await ensureMasterMicPermission();
  return await SindhuVoice.verifyMasterTrustedSession(codes);
}

export async function isMasterTrustedSessionActive(): Promise<{active: boolean; remainingMs: number}> {
  if (Platform.OS !== 'android' || !SindhuVoice) return {active:false, remainingMs:0};
  return await SindhuVoice.isMasterTrustedSessionActive();
}
