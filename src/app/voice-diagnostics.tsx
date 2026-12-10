import React, { useEffect, useState } from "react";
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View, Platform, TextInput, Switch } from "react-native";
import * as Speech from "expo-speech";
import { useSindhuAssistant } from "@/hooks/use-sindhu-assistant";
import { getSindhuVoiceStatus, onSindhuNotification, onSindhuTranscript, openSindhuNotificationSettings, setSindhuNotificationAllowlist, setSindhuNotificationReadAloud, startSindhuVoice, stopSindhuVoice } from "../services/sindhu-voice";
import { addGeminiLiveListener, startGeminiLiveVoice, stopGeminiLiveVoice } from "@/lib/sindhu/gemini-live-voice";

export default function VoiceDiagnosticsScreen() {
  const assistant = useSindhuAssistant();
  const [listening, setListening] = useState(false);
  const [lastHeard, setLastHeard] = useState("");
  const [nativeStatus, setNativeStatus] = useState("சோதிக்கப்படவில்லை");
  const [notificationAccess, setNotificationAccess] = useState("சோதிக்கப்படவில்லை");
  const [notificationPackages, setNotificationPackages] = useState("");
  const [lastNotification, setLastNotification] = useState("இன்னும் அறிவிப்பு வரவில்லை");
  const [readNotifications, setReadNotifications] = useState(false);
  const [geminiLiveState, setGeminiLiveState] = useState("இணைக்கப்படவில்லை");
  const [geminiLiveText, setGeminiLiveText] = useState("");

  useEffect(() => {
    let mounted = true;
    void getSindhuVoiceStatus().then(status => {
      if (!mounted) return;
      if (!status) { setNativeStatus("பழைய Android SindhuVoice Module கிடைக்கவில்லை — Native Build தேவை"); return; }
      setNativeStatus(status.isListening ? "Dolphin Voice Engine இயங்குகிறது" : "பழைய Android SindhuVoice Module கிடைக்கிறது");
      setNotificationAccess(status.hasNotificationAccess ? "அனுமதி வழங்கப்பட்டுள்ளது" : "அனுமதி வழங்கப்படவில்லை");
    }).catch(() => setNativeStatus("Native Voice Status பெற முடியவில்லை"));
    const notificationSubscription = onSindhuNotification(event => {
      setLastNotification(`${event.packageName}: ${event.title || ""} ${event.text || ""}`.trim());
    });
    const liveSubscription = addGeminiLiveListener(event => {
      setGeminiLiveState(event.event + (event.detail ? ": " + event.detail : ""));
      if (event.event === "input_transcription" || event.event === "output_transcription") setGeminiLiveText(event.detail || "");
    });
    const subscription = onSindhuTranscript(text => {
      setLastHeard(text);
      void assistant.submitText(text);
    });
    return () => {
      mounted = false;
      subscription.remove();
      notificationSubscription.remove();
      liveSubscription.remove();
      stopSindhuVoice();
      void stopGeminiLiveVoice();
    };
  }, [assistant.submitText]);

  const startTest = async () => {
    if (Platform.OS !== "android") {
      Alert.alert("சிந்து", "இந்த குரல் சோதனை Android-ல் மட்டுமே இயங்கும்.");
      return;
    }
    const started = await startSindhuVoice();
    setListening(started);
    setNativeStatus(started
      ? "மைக் சேவை தொடங்கியது — இப்போது தமிழில் பேசுங்கள்"
      : "மைக் சேவை தொடங்கவில்லை — Module / அனுமதிகளைச் சரிபார்க்கவும்");
  };

  const stopTest = () => {
    stopSindhuVoice();
    setListening(false);
    setNativeStatus("குரல் கேட்பு நிறுத்தப்பட்டது");
  };

  const testSpeech = async () => {
    try {
      await Speech.stop();
      Speech.speak("வணக்கம். நான் சிந்து. குரல் வெளியீடு சரியாக செயல்படுகிறது.", {
        language: "ta-IN",
        rate: 0.9,
        onError: () => setNativeStatus("Text to Speech தோல்வியடைந்தது"),
      });
      setNativeStatus("தமிழ் குரல் வெளியீட்டு சோதனை தொடங்கியது");
    } catch {
      setNativeStatus("Text to Speech கிடைக்கவில்லை");
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Voice Assistant Diagnostics</Text>
        <Text style={styles.subtitle}>மைக் → பேச்சு அடையாளம் → AI பதில் → தமிழ் குரல் வெளியீடு</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>Native Module</Text>
          <Text style={styles.body}>{nativeStatus}</Text>
          <Text style={styles.body}>Notification Access: {notificationAccess}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>1. Microphone & Speech Recognition</Text>
          <Text style={styles.body}>கேட்கத் தொடங்கு என்பதை அழுத்தி தமிழில் ஒரு வாக்கியம் பேசுங்கள்.</Text>
          <Pressable style={styles.primary} onPress={() => void startTest()} disabled={listening}>
            <Text style={styles.buttonText}>🎙️ கேட்கத் தொடங்கு</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={stopTest} disabled={!listening}>
            <Text style={styles.secondaryText}>கேட்பதை நிறுத்து</Text>
          </Pressable>
          <Text style={styles.body}>கேட்ட கடைசி வாக்கியம்: {lastHeard || "இன்னும் எதுவும் கேட்கப்படவில்லை"}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Gemini Live — நேரடி குரல்</Text>
          <Text style={styles.body}>நிலையம்: {geminiLiveState}</Text>
          <Text style={styles.body}>கடைசி Live உரை: {geminiLiveText || "இன்னும் உரை வரவில்லை"}</Text>
          <Pressable style={styles.primary} onPress={async () => {
            try {
              setGeminiLiveState("பாதுகாப்பான session token பெறுகிறது...");
              await startGeminiLiveVoice();
              setGeminiLiveState("WebSocket இணைப்பு தொடங்கியது — setup உறுதிப்படுத்த காத்திருக்கிறது");
            } catch (error) {
              setGeminiLiveState(error instanceof Error ? error.message : "Gemini Live தொடங்கவில்லை");
            }
          }}>
            <Text style={styles.buttonText}>Gemini Live தொடங்கு</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={async () => {
            await stopGeminiLiveVoice();
            setGeminiLiveState("நிறுத்தப்பட்டது");
          }}>
            <Text style={styles.secondaryText}>Gemini Live நிறுத்து</Text>
          </Pressable>
          <Text style={styles.body}>API key Railway-ல் அமைக்கப்பட்ட பிறகே உண்மையான cloud session இயங்கும்.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Notification Access</Text>
          <Text style={styles.body}>அறிவிப்புகளைப் பெற Android Notification Access அனுமதியைத் திறக்கவும். தனியுரிமைக்காக அனுமதிக்கப்பட்ட App package பெயர்களை மட்டும் சேர்க்கவும்.</Text>
          <Pressable style={styles.secondary} onPress={() => void openSindhuNotificationSettings()}>
            <Text style={styles.secondaryText}>Notification Access அமைப்புகளைத் திற</Text>
          </Pressable>
          <TextInput value={notificationPackages} onChangeText={setNotificationPackages} placeholder="com.whatsapp,com.google.android.apps.messaging" autoCapitalize="none" style={styles.packageInput} />
          <Pressable style={styles.secondary} onPress={() => { setSindhuNotificationAllowlist(notificationPackages.split(",").map(value => value.trim()).filter(Boolean)); Alert.alert("சிந்து", "அறிவிப்பு அனுமதி பட்டியல் சேமிக்கப்பட்டது."); }}>
            <Text style={styles.secondaryText}>அனுமதிக்கப்பட்ட Apps சேமி</Text>
          </Pressable>
          <View style={styles.switchRow}><Text style={styles.body}>அறிவிப்புகளை தமிழில் வாசி</Text><Switch value={readNotifications} onValueChange={value => { setReadNotifications(value); setSindhuNotificationReadAloud(value, false, "ta-IN"); }} /></View>
          <Text style={styles.body}>கடைசி அறிவிப்பு: {lastNotification}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>2. AI Response</Text>
          <Text style={styles.body}>குரல் மூலம் வந்த உரை AI-க்கு அனுப்பப்படும். இணையம் மற்றும் தேவையான API அனுமதி இருந்தால் பதில் வரும்.</Text>
          <Pressable style={styles.secondary} onPress={() => void assistant.submitText("சிந்து, இது ஒரு குரல் உதவியாளர் சோதனை. தமிழில் பதில் சொல்லு.")} disabled={assistant.isBusy}>
            <Text style={styles.secondaryText}>{assistant.isBusy ? "AI பதில் தயாராகிறது..." : "AI பதிலைச் சோதி"}</Text>
          </Pressable>
          {assistant.error ? <Text style={styles.error}>{assistant.error}</Text> : null}
          {assistant.messages.slice(-4).map(message => (
            <Text key={message.id} style={styles.body}>
              {message.role === "user" ? "நீங்கள்: " : "சிந்து: "}{message.text}
            </Text>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>3. Tamil Text-to-Speech</Text>
          <Text style={styles.body}>தமிழில் சிந்து பேசுகிறதா என்பதைத் தனியாகச் சோதிக்கவும்.</Text>
          <Pressable style={styles.secondary} onPress={() => void testSpeech()}>
            <Text style={styles.secondaryText}>தமிழ் குரலைச் சோதி</Text>
          </Pressable>
        </View>

        <Text style={styles.note}>இந்தத் திரை சோதனை கருவி மட்டுமே. சாதனத்தில் உண்மையாக இயக்கி மைக் அனுமதி, பேச்சு அடையாளம், AI பதில், TTS ஆகியவற்றைச் சோதித்த பிறகே முழுமையாக இயங்குகிறது என்று உறுதி செய்ய முடியும்.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F8F6FF" },
  content: { padding: 16, paddingBottom: 32 },
  title: { fontSize: 23, fontWeight: "800", color: "#201A3B" },
  subtitle: { fontSize: 12, color: "#77738B", marginTop: 6, marginBottom: 16 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: "#EEE9FA" },
  heading: { fontSize: 16, fontWeight: "800", color: "#51427D", marginBottom: 9 },
  body: { fontSize: 13, color: "#655B83", lineHeight: 20, marginTop: 6 },
  primary: { backgroundColor: "#7655E9", padding: 13, borderRadius: 12, alignItems: "center", marginTop: 12 },
  buttonText: { color: "#FFFFFF", fontWeight: "800" },
  secondary: { backgroundColor: "#EEE8FF", padding: 12, borderRadius: 12, alignItems: "center", marginTop: 10 },
  secondaryText: { color: "#51427D", fontWeight: "800" },
  error: { color: "#B42318", fontSize: 12, marginTop: 8 },
  packageInput: { backgroundColor: "#F8F6FF", borderWidth: 1, borderColor: "#DDD5F5", borderRadius: 10, padding: 11, marginTop: 10, color: "#201A3B" },
  switchRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  note: { color: "#817B94", fontSize: 11, lineHeight: 18, marginTop: 4 },
});
