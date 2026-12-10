import {launchInstalledApp,searchYouTube,setTorch,openAirplaneModeSettings} from "./android-actions";
export type VoiceActionResult={handled:boolean;message?:string};
export async function handleXasiPhoneVoiceCommand(raw:string):Promise<VoiceActionResult>{
 const t=raw.trim().toLocaleLowerCase();
 if(/வாட்ஸ்அப்.*(திற|ஓபன்)|whatsapp.*(open|launch)/.test(t)){
  await launchInstalledApp("com.whatsapp");return{handled:true,message:"WhatsApp திறக்கப்பட்டது."};
 }
 if(/யூடியூப்.*(திற|ஓபன்)|youtube.*(open|launch)/.test(t)){
  await launchInstalledApp("com.google.android.youtube");return{handled:true,message:"YouTube திறக்கப்பட்டது."};
 }
 const yt=t.match(/(?:யூடியூப்|youtube).{0,20}(?:தேடு|போடு|காட்டு|search|play)\s*(.*)$/);
 if(yt?.[1]){await searchYouTube(yt[1]);return{handled:true,message:"YouTube தேடல் திறக்கப்பட்டது. வீடியோவைத் தேர்வு செய்யுங்கள்."};}
 if(/டார்ச்.*(ஆன்|on)|torch.*on/.test(t)){await setTorch(true);return{handled:true,message:"Torch இயக்கப்பட்டது."};}
 if(/டார்ச்.*(ஆஃப்|அணை|off)|torch.*off/.test(t)){await setTorch(false);return{handled:true,message:"Torch அணைக்கப்பட்டது."};}
 if(/ஏர்பிளேன்|விமானப் பயன்முறை|airplane mode/.test(t)){await openAirplaneModeSettings();return{handled:true,message:"Airplane Mode அமைப்புகள் திறக்கப்பட்டன. அங்கே நீங்கள் உறுதிசெய்யவும்."};}
 return{handled:false};
}
