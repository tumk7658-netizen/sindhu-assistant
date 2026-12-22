import React, { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { Appearance, NativeModules, Platform } from "react-native";

type Preferences = { language: "ta" | "en"; readAloud: boolean; emergencyPhraseEnabled: boolean; offlineMode: boolean; voiceSpeed: "slow" | "normal" | "fast"; voiceStyle: "auto" | "male" | "female"; wakeWordEnabled: boolean; shareConversationContext: boolean; theme: "system" | "light" | "dark" };
const KEY = "sindhu.settings.v1";
const DEFAULTS: Preferences = { language: "ta", readAloud: true, emergencyPhraseEnabled: false, offlineMode: false, voiceSpeed: "normal", voiceStyle: "auto", wakeWordEnabled: false, shareConversationContext: false, theme: "system" };
const rows = [
["மொழி தேர்வு","தமிழ் / English","அடிப்படை உள்ளது; முழு செயலியுடன் இணைக்க வேண்டும்"],
["Voice Assistant","குரல் உள்ளீடு / பதில்","Native கோடு உள்ளது; சாதனச் சோதனை தேவை"],
["Wake Word","குரல் அழைப்பு சொல்","செயலில் உள்ள குரல் அமர்வில் “சிந்து” / “Sindhu” அழைப்பை அடையாளம் காணும்"],
["Voice Speed & Type","பேசும் வேகம் / குரல்","மெதுவாக / சாதாரணம் / வேகமாக; Auto / பெண் / ஆண் குரல் தேர்வு"],
["AI Brain","AI Backend இணைப்பு","API கோடு உள்ளது; சேவைச் சோதனை தேவை"],
["Offline Mode","இணையமில்லா செயல்பாடு","Local command மட்டும்; இணைய AI கோரிக்கைகள் நிறுத்தப்படும்"],
["Privacy","தனியுரிமை கட்டுப்பாடு","பழைய உரையாடல் context பகிர்வு பயனர் விருப்பப்படி; இயல்பாக முடக்கம்"],
["Memory","நினைவக மேலாண்மை","Smart Memory: சேமிப்பு, திருத்தம், நீக்கம், தேடல், JSON Export, Backup Restore"],
["Master Security","Master / Biometric","Native கோடு உள்ளது; சாதனச் சோதனை தேவை"],
["Family Access","குடும்ப அனுமதிகள்","Backend கோடு உள்ளது; live சோதனை தேவை"],
["Emergency","அவசர உதவி","Protocol உள்ளது; அனுப்பும் இணைப்பு தேவை"],
["Safety Mode","Guest பாதுகாப்பு","கோடு உள்ளது; முழு lifecycle சோதனை தேவை"],
["Travel","GPS / பயண நிலை","கோடு உள்ளது; சாதனச் சோதனை தேவை"],
["WhatsApp","திறத்தல் / Draft","கோடு உள்ளது; சாதனச் சோதனை தேவை"],
["YouTube","திறத்தல் / Search","கோடு உள்ளது; சாதனச் சோதனை தேவை"],
["Browser","Search / Open","கோடு உள்ளது; சாதனச் சோதனை தேவை"],
["Notifications","அறிவிப்பு அமைப்பு","Permission உள்ளது; Settings இணைப்பு தேவை"],
["Permissions","மைக் / கேமரா / Location","பகுதி இணைப்பு; முழு கட்டுப்பாடு தேவை"],
["Appearance","Light / Dark Theme","System Theme மட்டும்; மாற்று அமைப்பு தேவை"],
["Storage","சேமிப்பு பயன்பாடு","Smart Memory திரையில் உள்ளூர் JSON நிலை மற்றும் Backup பட்டியல்"],
["Backup & Restore","காப்பு / மீட்டமைப்பு","ஒவ்வொரு மாற்றத்துக்கும் முன் Backup; பழுதில் தானியங்கி Restore"],
["About SINDHU","Version / தகவல்","திரை உருவாக்கப்படவில்லை"],
["Diagnostics","சிஸ்டம் சோதனை","ஒருங்கிணைந்த சோதனை உருவாக்கப்படவில்லை"]
] as const;

export default function SettingsScreen() {
 const router = useRouter();
 const [prefs,setPrefs]=useState<Preferences>(DEFAULTS);
 const [loaded,setLoaded]=useState(false);
 useEffect(()=>{let active=true; SecureStore.getItemAsync(KEY).then(raw=>{if(!active)return;if(raw){try{const saved={...DEFAULTS,...JSON.parse(raw)};setPrefs(saved);Appearance.setColorScheme(saved.theme === "dark" || saved.theme === "light" ? saved.theme : "unspecified");}catch{setPrefs(DEFAULTS);Appearance.setColorScheme("unspecified");}}else{Appearance.setColorScheme("unspecified");}setLoaded(true);}).catch(()=>setLoaded(true));return()=>{active=false;};},[]);
 const update=async(patch:Partial<Preferences>)=>{const next={...prefs,...patch};setPrefs(next);Appearance.setColorScheme(next.theme === "dark" || next.theme === "light" ? next.theme : "unspecified");try{await SecureStore.setItemAsync(KEY,JSON.stringify(next));}catch{Alert.alert("சிந்து","அமைப்புகளைச் சேமிக்க முடியவில்லை.");}};
 const checks=[["Android Native",Platform.OS==="android"?"Android சூழல்":"Android சாதனம் தேவை"],["Voice Module",NativeModules.SindhuVoice?"Native module பதிவு உள்ளது":"Native module கிடைக்கவில்லை"],["Biometric Module",NativeModules.SindhuBiometricModule?"Module பதிவு உள்ளது":"Module கிடைக்கவில்லை"],["Device Module",NativeModules.SindhuDeviceModule?"Module பதிவு உள்ளது":"Module கிடைக்கவில்லை"],["Preferences",loaded?"ஏற்றப்பட்டது":"ஏற்றப்படுகிறது"]] as const;
 return <ScrollView style={s.page} contentContainerStyle={s.content}>
 <Text style={s.title}>SINDHU Settings</Text><Text style={s.sub}>அமைப்புகள் சாதனத்தில் பாதுகாப்பாகச் சேமிக்கப்படும்.</Text>
 <View style={s.card}><Text style={s.heading}>அடிப்படை அமைப்புகள்</Text><Text style={s.label}>மொழி</Text><View style={s.pills}><Text onPress={()=>void update({language:"ta"})} style={[s.pill,prefs.language==="ta"&&s.selected]}>தமிழ்</Text><Text onPress={()=>void update({language:"en"})} style={[s.pill,prefs.language==="en"&&s.selected]}>English</Text></View>
 <View style={s.line}><Text style={s.label}>குரல் பதில் (Read Aloud)</Text><Switch value={prefs.readAloud} onValueChange={v=>void update({readAloud:v})}/></View>
 <View style={s.line}><Text style={s.label}>Wake Word — சிந்து என்று அழைத்தால்</Text><Switch value={prefs.wakeWordEnabled} onValueChange={v=>void update({wakeWordEnabled:v})}/></View>
 <Text style={s.label}>Voice Speed</Text><View style={s.pills}>{(["slow","normal","fast"] as const).map(v=><Text key={v} onPress={()=>void update({voiceSpeed:v})} style={[s.pill,prefs.voiceSpeed===v&&s.selected]}>{v==="slow"?"மெதுவாக":v==="fast"?"வேகமாக":"சாதாரணம்"}</Text>)}</View>
 <Text style={s.label}>Voice Type</Text><View style={s.pills}>{(["auto","female","male"] as const).map(v=><Text key={v} onPress={()=>void update({voiceStyle:v})} style={[s.pill,prefs.voiceStyle===v&&s.selected]}>{v==="auto"?"தானியங்கி":v==="female"?"பெண் குரல்":"ஆண் குரல்"}</Text>)}</View>
 <View style={s.line}><Text style={s.label}>Emergency Phrase</Text><Switch value={prefs.emergencyPhraseEnabled} onValueChange={v=>void update({emergencyPhraseEnabled:v})}/></View>
 <View style={s.line}><Text style={s.label}>Offline Mode — Local Commands Only</Text><Switch value={prefs.offlineMode} onValueChange={v=>void update({offlineMode:v})}/></View>
 <View style={s.line}><Text style={s.label}>AI-க்கு பழைய உரையாடலை அனுப்பு</Text><Switch value={prefs.shareConversationContext} onValueChange={v=>void update({shareConversationContext:v})}/></View>
 <Text style={s.note}>இங்கு சேமிக்கும் மொழி / குரல் விருப்பங்களை Assistant முழுவதும் பயன்படுத்தும் இணைப்பு இன்னும் செய்யப்பட வேண்டும். Emergency Phrase toggle விருப்பத்தை மட்டும் சேமிக்கிறது; அவசரச் செய்தி தானாக அனுப்பாது.</Text>
 <Text style={s.label}>Theme விருப்பம்</Text><View style={s.pills}>{(["system","light","dark"] as const).map(v=><Text key={v} onPress={()=>void update({theme:v})} style={[s.pill,prefs.theme===v&&s.selected]}>{v.toUpperCase()}</Text>)}</View></View>
 <View style={s.card}><Text style={s.heading}>System Diagnostics</Text>{checks.map(([name,value])=><View key={name} style={s.statusLine}><Text style={s.label}>{name}</Text><Text style={s.value}>{value}</Text></View>)}<Text style={s.note}>இவை module பதிவு / அமைப்பு நிலை மட்டுமே. உண்மையான மைக், GPS, AI, பாதுகாப்பு, APK செயல்பாட்டைச் சாதனத்தில் தனியாகச் சோதிக்க வேண்டும்.</Text></View>
 <View style={s.card}><Text style={s.heading}>Smart Memory Management</Text><Text style={s.note}>சேமித்த நினைவுகளைப் பார்க்கவும், திருத்தவும், நீக்கவும், தேடவும்; JSON கோப்பாக Export செய்து Backup-ஐ மீட்டமைக்கவும்.</Text><Pressable onPress={()=>router.push("/memory")} style={{backgroundColor:"#7655E9",padding:13,borderRadius:12,alignItems:"center",marginTop:12}}><Text style={{color:"#FFFFFF",fontWeight:"800"}}>Smart Memory-ஐ திற</Text></Pressable></View>
 <View style={s.card}><Text style={s.heading}>XA-SI System Tools</Text><Text style={s.note}>Android இணைப்புகள், குரல் அமர்வு, அனுமதிகள் மற்றும் ஒருங்கிணைந்த Diagnostics.</Text><Pressable onPress={()=>router.push("/system-tools")} style={{backgroundColor:"#7655E9",padding:13,borderRadius:12,alignItems:"center",marginTop:12}}><Text style={{color:"#FFFFFF",fontWeight:"800"}}>System Tools திற</Text></Pressable></View>
 <View style={s.card}><Text style={s.heading}>Voice Assistant Test</Text><Text style={s.note}>மைக், தமிழ் பேச்சு அடையாளம், AI பதில் மற்றும் குரல் வெளியீட்டைச் சோதிக்கவும்.</Text><Pressable onPress={()=>router.push("/voice-diagnostics")} style={{backgroundColor:"#7655E9",padding:13,borderRadius:12,alignItems:"center",marginTop:12}}><Text style={{color:"#FFFFFF",fontWeight:"800"}}>குரல் சோதனையைத் திற</Text></Pressable></View>
 <View style={s.card}><Text style={s.heading}>23 வசதிகளின் ஆய்வு நிலை</Text>{rows.map(([name,desc,state],i)=><View key={name} style={s.row}><Text style={s.num}>{i+1}.</Text><View style={{flex:1}}><Text style={s.rowTitle}>{name} — {desc}</Text><Text style={s.note}>{state}</Text></View></View>)}</View>
 <Text style={s.footer}>SINDHU EA • SETTINGS</Text></ScrollView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:"#F8F6FF"},content:{padding:16,paddingBottom:36},title:{fontSize:25,fontWeight:"800",color:"#201A3B"},sub:{fontSize:12,color:"#77738B",marginTop:5,marginBottom:16},card:{backgroundColor:"#FFFFFF",borderRadius:17,padding:16,marginBottom:14,borderWidth:1,borderColor:"#EEE9FA"},heading:{fontSize:17,fontWeight:"800",color:"#51427D",marginBottom:13},label:{fontSize:13,fontWeight:"600",color:"#30294B",flex:1},line:{flexDirection:"row",alignItems:"center",paddingVertical:9,borderBottomWidth:1,borderBottomColor:"#F0EDF7"},pills:{flexDirection:"row",gap:8,marginVertical:9,flexWrap:"wrap"},pill:{paddingHorizontal:13,paddingVertical:8,borderRadius:18,backgroundColor:"#F0ECFF",color:"#51427D",overflow:"hidden",fontSize:12,fontWeight:"700"},selected:{backgroundColor:"#7655E9",color:"#FFFFFF"},note:{fontSize:11,color:"#817B94",lineHeight:17,marginTop:5},statusLine:{flexDirection:"row",justifyContent:"space-between",paddingVertical:8,borderBottomWidth:1,borderBottomColor:"#F0EDF7"},value:{fontSize:11,color:"#655B83",textAlign:"right",flex:1},row:{flexDirection:"row",gap:8,paddingVertical:9,borderBottomWidth:1,borderBottomColor:"#F0EDF7"},num:{fontSize:12,fontWeight:"800",color:"#7655E9",width:20},rowTitle:{fontSize:12,fontWeight:"700",color:"#30294B"},footer:{textAlign:"center",fontSize:10,letterSpacing:2,color:"#AAA3BC",marginTop:8}});
