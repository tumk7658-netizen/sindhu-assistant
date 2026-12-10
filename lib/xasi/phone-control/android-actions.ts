import {NativeModules,Platform,PermissionsAndroid} from "react-native";
import {isActionApproved,PhoneAction} from "./action-consent";
const Native=NativeModules.XasiPhoneControl;
async function requireApproval(action:PhoneAction){if(Platform.OS!=="android")throw new Error("இந்த native phone action Android-ல் மட்டுமே கிடைக்கும்.");if(!(await isActionApproved(action)))throw new Error("இந்த செயலுக்கு XASI அனுமதி அமைப்பில் முதலில் அனுமதி வழங்க வேண்டும்.");if(!Native)throw new Error("Android XASI phone-control module இன்னும் APK-ல் சேர்க்கப்படவில்லை.");}
export async function launchInstalledApp(packageName:string){await requireApproval("app.open");if(!/^[a-zA-Z0-9_]+(\.[a-zA-Z0-9_]+)+$/.test(packageName))throw new Error("தவறான app package");return Native.launchApp(packageName);}
export async function openWhatsAppDraft(phone:string,message:string){await requireApproval("whatsapp.draft");const digits=phone.replace(/\D/g,"");if(digits.length<8||digits.length>15)throw new Error("நாட்டுக்குறியீட்டுடன் சரியான தொலைபேசி எண்ணை உள்ளிடவும்.");return Native.openUrl("https://wa.me/"+digits+"?text="+encodeURIComponent(message));}
export async function searchYouTube(query:string){await requireApproval("youtube.search");return Native.openUrl("https://www.youtube.com/results?search_query="+encodeURIComponent(query));}
export async function setTorch(enabled:boolean){await requireApproval("torch.toggle");const permission=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CAMERA);if(permission!==PermissionsAndroid.RESULTS.GRANTED)throw new Error("Torch-க்கு Camera permission தேவை.");return Native.setTorch(enabled);}
export async function openAirplaneModeSettings(){await requireApproval("airplane.settings");return Native.openAirplaneModeSettings();}
export async function dialNumber(number:string){await requireApproval("phone.dial");return Native.openDialer(number);}
