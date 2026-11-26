import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';
const SindhuVoice = NativeModules.SindhuVoice;
const voiceEvents = SindhuVoice ? new NativeEventEmitter(SindhuVoice) : null;
export async function startSindhuVoice(): Promise<boolean> {
  if (Platform.OS !== 'android' || !SindhuVoice?.startListening || !voiceEvents) return false;
  try {
    const mic = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
    if (mic !== PermissionsAndroid.RESULTS.GRANTED) return false;
    if (Number(Platform.Version) >= 33) {
      const notifications = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
      if (notifications !== PermissionsAndroid.RESULTS.GRANTED) return false;
    }
    const startup = new Promise<boolean>((resolve) => {
      let settled = false;
      let timeout: ReturnType<typeof setTimeout>;
      const subscription = voiceEvents.addListener('onVoiceStartup', (event: {status?: string; message?: string}) => {
        if (settled || (event?.status !== 'ready' && event?.status !== 'failed')) return;
        settled = true;
        clearTimeout(timeout);
        subscription.remove();
        if (event.status === 'ready') resolve(true);
        else {
          console.error('Sindhu Dolphin startup failed:', event.message ?? 'Unknown native startup error');
          void SindhuVoice.stopListening().catch((e: unknown) => console.error('Sindhu voice cleanup failed:', e));
          resolve(false);
        }
      });
      timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        subscription.remove();
        console.error('Sindhu Dolphin startup timed out before readiness confirmation');
        void SindhuVoice.stopListening().catch((e: unknown) => console.error('Sindhu voice cleanup failed:', e));
        resolve(false);
      }, 30000);
      void SindhuVoice.startListening().catch((error: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        subscription.remove();
        console.error('Sindhu native voice start failed:', error);
        resolve(false);
      });
    });
    return await startup;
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
  return voiceEvents.addListener('onNotification',(event) => callback(event as Parameters<typeof callback>[0]));
}
export async function getSindhuVoiceStatus() {
  if (Platform.OS !== 'android' || !SindhuVoice?.getStatus) return null;
  return SindhuVoice.getStatus();
}
export async function openSindhuNotificationSettings():Promise<boolean> {
  if (Platform.OS !== 'android' || !SindhuVoice?.openNotificationAccessSettings) return false;
  await SindhuVoice.openNotificationAccessSettings(); return true;
}
export function setSindhuNotificationAllowlist(names:string[]):void { SindhuVoice?.setNotificationAllowlist?.(names); }
export function setSindhuNotificationReadAloud(enabled:boolean,whileLocked=false,languageTag='ta-IN'):void { SindhuVoice?.setNotificationReadAloud?.(enabled,whileLocked,languageTag); }
export type FamilyVoiceGender='male'|'female';
export function speakFamilyVoice(text:string,gender:FamilyVoiceGender):boolean { if(Platform.OS!=='android'||!SindhuVoice?.speakFamily)return false;SindhuVoice.speakFamily(text,gender);return true; }
export async function beginSpeakerEnrollment():Promise<boolean>{if(Platform.OS!=='android'||!SindhuVoice?.beginSpeakerEnrollment)return false;SindhuVoice.beginSpeakerEnrollment();return true;}
export async function beginSpeakerVerification():Promise<boolean>{if(Platform.OS!=='android'||!SindhuVoice?.beginSpeakerVerification)return false;SindhuVoice.beginSpeakerVerification();return true;}
export async function getSpeakerStatus():Promise<string>{if(Platform.OS!=='android'||!SindhuVoice?.getSpeakerStatus)return 'unavailable';return await SindhuVoice.getSpeakerStatus();}
export async function enrollMasterSpeaker():Promise<{success:boolean}>{if(Platform.OS!=='android'||!SindhuVoice)throw new Error('Android voice module unavailable');const mic=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);if(mic!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');if(Number(Platform.Version)>=33){const n=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);if(n!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('அறிவிப்பு அனுமதி தேவை');}return await SindhuVoice.enrollMasterSpeaker();}
export async function verifyMasterSpeaker():Promise<{success:boolean;similarity?:number}>{if(Platform.OS!=='android'||!SindhuVoice)throw new Error('Android voice module unavailable');const mic=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);if(mic!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');if(Number(Platform.Version)>=33){const n=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);if(n!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('அறிவிப்பு அனுமதி தேவை');}return await SindhuVoice.verifyMasterSpeaker();}
async function ensureMasterMicPermission():Promise<void>{if(Platform.OS!=='android'||!SindhuVoice)throw new Error('Android voice module unavailable');const mic=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);if(mic!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('மைக்ரோஃபோன் அனுமதி தேவை');if(Number(Platform.Version)>=33){const n=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);if(n!==PermissionsAndroid.RESULTS.GRANTED)throw new Error('அறிவிப்பு அனுமதி தேவை');}}
export async function createMasterSecretCodes():Promise<string[]>{await ensureMasterMicPermission();return await SindhuVoice.createMasterSecretCodes();}
export async function verifyMasterTrustedSession(codes:string[]):Promise<{active:boolean;durationMs:number}>{await ensureMasterMicPermission();return await SindhuVoice.verifyMasterTrustedSession(codes);}
export async function isMasterTrustedSessionActive():Promise<{active:boolean;remainingMs:number}>{if(Platform.OS!=='android'||!SindhuVoice)return{active:false,remainingMs:0};return await SindhuVoice.isMasterTrustedSessionActive();}
