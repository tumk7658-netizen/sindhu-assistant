import React, { useCallback, useEffect, useState } from "react";
import { Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import * as Speech from "expo-speech";
import * as FileSystem from "expo-file-system/legacy";
import { getApiBaseUrl } from "@/constants/oauth";
import { useSindhuAssistant } from "@/hooks/use-sindhu-assistant";
import { getSindhuVoiceStatus, openSindhuNotificationSettings, startSindhuVoice, stopSindhuVoice } from "@/services/sindhu-voice";

type Check = { name: string; status: string };
const apiBase = getApiBaseUrl().replace(/\/$/, "");

export default function SystemToolsScreen() {
  const router = useRouter();
  const assistant = useSindhuAssistant();
  const [checks, setChecks] = useState<Check[]>([]);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);

  const diagnose = useCallback(async () => {
    const next: Check[] = [];
    next.push({ name: "Android", status: Platform.OS === "android" ? "Android சாதனம்" : "Android சாதனம் தேவை" });
    try {
      const voice = await getSindhuVoiceStatus();
      next.push({ name: "Native Voice", status: voice ? (voice.isListening ? "கேட்கிறது" : "கிடைக்கிறது") : "Native APK module இல்லை" });
      next.push({ name: "Notification Access", status: voice?.hasNotificationAccess ? "அனுமதி உள்ளது" : "Android Settings-ல் அனுமதி தேவை" });
    } catch { next.push({ name: "Native Voice", status: "சோதனை தோல்வி" }); }
    try {
      const response = await fetch(apiBase + "/api/health", { method: "GET" });
      next.push({ name: "AI Backend", status: response.ok ? "இணைப்பு வெற்றி" : "சேவை பதில்: " + response.status });
    } catch { next.push({ name: "AI Backend", status: "இணையம் / Backend கிடைக்கவில்லை" }); }
    const root = FileSystem.documentDirectory;
    next.push({ name: "Local Storage", status: root ? "சாதன சேமிப்பு கிடைக்கிறது" : "சேமிப்பு URI கிடைக்கவில்லை" });
    next.push({ name: "App Version", status: String(Constants.expoConfig?.version ?? "1.0.0") });
    setChecks(next);
  }, []);

  useEffect(() => {
    const task = setTimeout(() => { void diagnose(); }, 0);
    return () => clearTimeout(task);
  }, [diagnose]);

  const open = async (url: string) => {
    try {
      if (await Linking.canOpenURL(url)) await Linking.openURL(url);
      else Alert.alert("XA-SI", "இந்த இணைப்பைத் திறக்க Android-ல் பொருத்தமான App இல்லை.");
    } catch { Alert.alert("XA-SI", "இணைப்பைத் திறக்க முடியவில்லை."); }
  };

  const toggleVoice = async () => {
    if (listening) { stopSindhuVoice(); setListening(false); return; }
    setBusy(true);
    try {
      const ok = await startSindhuVoice();
      setListening(ok);
      if (!ok) Alert.alert("குரல் சேவை", "மைக் அனுமதி, Native APK module மற்றும் Android சேவை நிலையைச் சரிபார்க்கவும்.");
    } finally { setBusy(false); }
  };

  const sayTest = async () => {
    try { await Speech.stop(); Speech.speak("வணக்கம். தமிழ் குரல் சோதனை.", { language: "ta-IN", rate: 0.9 }); }
    catch { Alert.alert("குரல்", "Text-to-Speech கிடைக்கவில்லை."); }
  };

  const tools: { title: string; detail: string; action: () => void }[] = [
    { title: "பயணம் / GPS", detail: "Google Maps-ல் தற்போதைய இடம் மற்றும் வழித்தடத்தைத் திற", action: () => void open("https://www.google.com/maps") },
    { title: "WhatsApp", detail: "WhatsApp-ஐத் திற; செய்தி அனுப்புவதற்கு முன் நீங்களே உறுதிப்படுத்தவும்", action: () => void open("https://wa.me/") },
    { title: "YouTube", detail: "YouTube தேடலைத் திற", action: () => void open("https://www.youtube.com") },
    { title: "Browser", detail: "இணையத் தேடலைத் திற", action: () => void open("https://www.google.com") },
    { title: "Notification Permission", detail: "Android Notification Access அமைப்புகள்", action: () => void openSindhuNotificationSettings() },
    { title: "App Permissions", detail: "மைக், கேமரா, Location உள்ளிட்ட Android அனுமதிகள்", action: () => void Linking.openSettings() },
    { title: "Storage / Backup / Restore", detail: "Smart Memory, JSON Export மற்றும் Backup மீட்டமைப்பு", action: () => router.push("/memory") },
    { title: "Account / Family Access", detail: "கணக்கு மற்றும் இணைப்பு நிலை", action: () => router.push("/account") },
    { title: "Emergency Dialer", detail: "Dialer திறக்கும்; அழைப்பை நீங்கள் உறுதிப்படுத்த வேண்டும்", action: () => void open("tel:") },
  ];

  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.title}>XA-SI • System Tools</Text>
    <Text style={s.subtitle}>சாதன அனுமதிகளுடன் செயல்படும் கருவிகள்</Text>
    <View style={s.card}>
      <Text style={s.heading}>Voice / Wake Session</Text>
      <Text style={s.body}>Android அனுமதி வழங்கிய பிறகு பயனர் தொடங்கும் குரல் அமர்வு. மறைமுகமாக அல்லது எப்போதும் கேட்கும் Wake Word என்று கருத வேண்டாம்.</Text>
      <Pressable disabled={busy} style={s.button} onPress={() => void toggleVoice()}><Text style={s.buttonText}>{busy ? "தொடங்குகிறது…" : listening ? "குரல் அமர்வை நிறுத்து" : "குரல் அமர்வைத் தொடங்கு"}</Text></Pressable>
      <Pressable style={s.secondary} onPress={() => void sayTest()}><Text style={s.secondaryText}>தமிழ் குரல் வேக / TTS சோதனை</Text></Pressable>
    </View>
    <View style={s.card}>
      <Text style={s.heading}>Diagnostics</Text>
      {checks.map(item => <View key={item.name} style={s.line}><Text style={s.name}>{item.name}</Text><Text style={s.value}>{item.status}</Text></View>)}
      <Pressable style={s.secondary} onPress={() => void diagnose()}><Text style={s.secondaryText}>மீண்டும் சோதனை செய்</Text></Pressable>
    </View>
    <View style={s.card}>
      <Text style={s.heading}>Safety / Emergency Protocol</Text>
      <Text style={s.body}>இரண்டு செயல்களும் Master அனுமதி மற்றும் உறுதிப்படுத்தல் கட்டுப்பாட்டுக்கு உட்பட்டவை.</Text>
      <Pressable style={s.secondary} onPress={() => Alert.alert("Safety Mode", "Guest பாதுகாப்பு முறையைச் செயல்படுத்தவா?", [{ text: "ரத்து", style: "cancel" }, { text: "செயல்படுத்து", onPress: () => void assistant.submitText("பாதுகாப்பு நடைமுறையை செயல்படுத்து") }])}><Text style={s.secondaryText}>Safety Mode தொடங்கு</Text></Pressable>
      <Pressable style={s.secondary} onPress={() => Alert.alert("Emergency Protocol", "அவசர உதவி நடைமுறையைத் தொடங்கவா? அடுத்த கட்ட அனுமதிகளும் உறுதிப்படுத்தலும் தேவைப்படும்.", [{ text: "ரத்து", style: "cancel" }, { text: "தொடங்கு", style: "destructive", onPress: () => void assistant.submitText("அவசரநிலை செயல்முறையை இயக்கு") }])}><Text style={s.secondaryText}>Emergency Protocol தொடங்கு</Text></Pressable>
    </View>
    <View style={s.card}>
      <Text style={s.heading}>Device Integrations</Text>
      {tools.map(item => <Pressable key={item.title} style={s.tool} onPress={item.action}><Text style={s.name}>{item.title}</Text><Text style={s.body}>{item.detail}</Text></Pressable>)}
    </View>
  </ScrollView>;
}
const s = StyleSheet.create({
  page: { padding: 18, paddingBottom: 40, backgroundColor: "#F8F6FF", flexGrow: 1 },
  title: { fontSize: 25, fontWeight: "800", color: "#201A3B" },
  subtitle: { color: "#655B83", marginTop: 6, marginBottom: 18 },
  card: { backgroundColor: "#FFF", borderRadius: 18, padding: 16, marginBottom: 14 },
  heading: { fontSize: 17, fontWeight: "800", color: "#51427D", marginBottom: 10 },
  body: { fontSize: 12, lineHeight: 18, color: "#655B83" },
  button: { marginTop: 12, backgroundColor: "#7655E9", padding: 13, borderRadius: 11, alignItems: "center" },
  buttonText: { color: "#FFF", fontWeight: "800" },
  secondary: { marginTop: 10, backgroundColor: "#EEE9FA", padding: 12, borderRadius: 11, alignItems: "center" },
  secondaryText: { color: "#6043C6", fontWeight: "800" },
  line: { flexDirection: "row", justifyContent: "space-between", gap: 8, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: "#F0EDF7" },
  name: { fontSize: 13, fontWeight: "800", color: "#30294B" },
  value: { flex: 1, textAlign: "right", fontSize: 12, color: "#655B83" },
  tool: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F0EDF7" },
});
