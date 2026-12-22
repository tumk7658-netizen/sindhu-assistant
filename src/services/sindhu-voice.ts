import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
const SindhuVoice = NativeModules.SindhuVoice;
const voiceEvents = SindhuVoice ? new NativeEventEmitter(SindhuVoice) : null;
export async function startSindhuVoice(): Promise<boolean> {
  if (Platform.OS !== 'android' || !SindhuVoice?.startListening) return false;
  try {
    const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    if (mic !== PermissionsAndroid.RESULTS.GRANTED) return false;
    // Android 13+: the foreground-service notification is hidden without this; voice still works if denied.
    if (Number(Platform.Version) >= 33) {
      await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as never).catch(() => undefined);
    }
    const started = await SindhuVoice.startListening();
    if (!started) return false;

    // startForegroundService() can succeed even when AudioRecord or the ASR
    // model fails during service initialization. Confirm the native service
    // actually entered its recording state before reporting success.
    // The bundled Tamil Dolphin model is about 104 MB and can take several
    // seconds to initialize on lower-memory Android devices.
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const status = await SindhuVoice.getStatus();
      if (status?.isListening === true) return true;
      if (status?.lastError) {
        console.error('Sindhu voice startup failed:', status.lastError);
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    console.error('Sindhu voice service did not enter the listening state.');
    // Avoid leaving a foreground service running after startup timed out.
    await SindhuVoice.stopListening().catch((error: unknown) =>
      console.error('Could not stop timed-out Sindhu voice service:', error),
    );
    return false;
  } catch (error) { console.error('Sindhu native voice start failed:', error); return false; }
}
export function stopSindhuVoice(): void {
  if (Platform.OS === 'android' && SindhuVoice?.stopListening) void SindhuVoice.stopListening().catch((e:unknown)=>console.error(e));
}
export function onSindhuTranscript(callback:(text:string)=>void) {
  if (Platform.OS !== 'android' || !voiceEvents) return {remove(){}};
  return voiceEvents.addListener('onTranscript',(event:{text?:string;isFinal?:boolean})=>{if(event?.text && event.isFinal!==false) callback(event.text);});
}
export function onSindhuNotification(callback:(event:{key:string;packageName:string;title:string|null;text:string|null;postedAt:number;hasReply:boolean})=>void) {
  if (Platform.OS !== 'android' || !voiceEvents) return {remove(){}};
  return voiceEvents.addListener('onNotification',(event) => callback(event as {key:string;packageName:string;title:string|null;text:string|null;postedAt:number;hasReply:boolean}));
}
export type SindhuVoiceStatus = {
  isListening: boolean;
  hasNotificationAccess: boolean;
  hasRecordAudioPermission: boolean;
  hasPostNotificationsPermission: boolean;
  lastError?: string | null;
};
export async function getSindhuVoiceStatus(): Promise<SindhuVoiceStatus | null> {
  if (Platform.OS !== 'android' || !SindhuVoice?.getStatus) return null;
  return await SindhuVoice.getStatus() as SindhuVoiceStatus;
}
export async function openSindhuNotificationSettings():Promise<boolean> {
  if (Platform.OS !== 'android' || !SindhuVoice?.openNotificationAccessSettings) return false;
  await SindhuVoice.openNotificationAccessSettings(); return true;
}
export function setSindhuNotificationAllowlist(names:string[]):void { SindhuVoice?.setNotificationAllowlist?.(names); }
export function setSindhuNotificationReadAloud(enabled:boolean,whileLocked=false,languageTag='ta-IN'):void { SindhuVoice?.setNotificationReadAloud?.(enabled,whileLocked,languageTag); }
export type FamilyVoiceGender='male'|'female';
export function speakFamilyVoice(text:string,gender:FamilyVoiceGender):boolean { if(Platform.OS!=='android'||!SindhuVoice?.speakFamily)return false;SindhuVoice.speakFamily(text,gender);return true; }
export async function beginSpeakerEnrollment():Promise<boolean>{
  if(Platform.OS!=='android'||!SindhuVoice?.beginSpeakerEnrollment)return false;
  try { return (await SindhuVoice.beginSpeakerEnrollment()) === true; }
  catch(error) { console.error('Master speaker enrollment could not start:', error); return false; }
}
export async function beginSpeakerVerification():Promise<boolean>{
  if(Platform.OS!=='android'||!SindhuVoice?.beginSpeakerVerification)return false;
  try { return (await SindhuVoice.beginSpeakerVerification()) === true; }
  catch(error) { console.error('Master speaker verification could not start:', error); return false; }
}
export async function getSpeakerStatus():Promise<string>{if(Platform.OS!=='android'||!SindhuVoice?.getSpeakerStatus)return 'unavailable';return await SindhuVoice.getSpeakerStatus();}
export async function enrollMasterSpeaker():Promise<{success:boolean}>{
  if(Platform.OS!=='android'||!SindhuVoice)throw new Error('Android voice module unavailable');
  const mic=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if(mic!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  return await SindhuVoice.enrollMasterSpeaker();
}
export async function verifyMasterSpeaker():Promise<{success:boolean;similarity?:number}>{
  if(Platform.OS!=='android'||!SindhuVoice)throw new Error('Android voice module unavailable');
  const mic=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if(mic!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
  return await SindhuVoice.verifyMasterSpeaker();
}
async function ensureMasterMicPermission():Promise<void>{
  if(Platform.OS!=='android'||!SindhuVoice)throw new Error('Android voice module unavailable');
  const mic=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
  if(mic!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');
}
export async function createMasterSecretCodes():Promise<string[]>{await ensureMasterMicPermission();return await SindhuVoice.createMasterSecretCodes();}
export async function verifyMasterTrustedSession(codes:string[]):Promise<{active:boolean;durationMs:number}>{await ensureMasterMicPermission();return await SindhuVoice.verifyMasterTrustedSession(codes);}
export async function isMasterTrustedSessionActive():Promise<{active:boolean;remainingMs:number}>{if(Platform.OS!=='android'||!SindhuVoice)return{active:false,remainingMs:0};return await SindhuVoice.isMasterTrustedSessionActive();}
