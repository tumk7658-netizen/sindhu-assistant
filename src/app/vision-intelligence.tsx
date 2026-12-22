import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { useAudioPlayer } from "expo-audio";
import { apiCall } from "@/lib/_core/api";
import { checkVisionMedia, resolveMime, type VisionKind } from "@/lib/sindhu/vision-media";

type Picked = { uri: string; name: string; kind: VisionKind; mimeType: string; size: number | null };

export default function VisionIntelligenceScreen() {
  const [picked, setPicked] = useState<Picked | null>(null);
  const [question, setQuestion] = useState("இதை தமிழில் விளக்கவும்.");
  const [answer, setAnswer] = useState("");
  const [transcript, setTranscript] = useState("");
  const [busy, setBusy] = useState(false);
  const player = useAudioPlayer(picked?.kind === "audio" ? picked.uri : null);

  const accept = (uri: string, name: string, mime: string | null | undefined, size: number | null | undefined) => {
    const mimeType = resolveMime(mime, name || uri);
    const check = checkVisionMedia(mimeType, size ?? null);
    if (!check.ok) { Alert.alert("Vision Intelligence", check.error); return; }
    setAnswer(""); setTranscript("");
    setPicked({ uri, name: name || "selected", kind: check.kind, mimeType: check.mimeType, size: size ?? null });
  };

  const pickGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("அனுமதி தேவை", "கேலரியிலிருந்து படம் தேர்ந்தெடுக்க அனுமதி வழங்கவும்."); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: false, quality: 0.8 });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    accept(a.uri, a.fileName ?? "gallery-image", a.mimeType, a.fileSize);
  };
  const pickFile = async (type: string[]) => {
    const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    accept(a.uri, a.name, a.mimeType, a.size);
  };

  const analyze = async () => {
    if (!picked || busy) return;
    setBusy(true); setAnswer(""); setTranscript("");
    try {
      const info = await FileSystem.getInfoAsync(picked.uri);
      if (!info.exists) throw new Error("கோப்பு கிடைக்கவில்லை.");
      const data = await FileSystem.readAsStringAsync(picked.uri, { encoding: FileSystem.EncodingType.Base64 });
      if (picked.kind === "audio") {
        const transcription = await apiCall<{ text: string }>("/api/sindhu/transcribe", {
          method: "POST",
          body: JSON.stringify({ audioBase64: data, mimeType: picked.mimeType, language: "ta" }),
        });
        setTranscript(transcription.text);
        const reply = await apiCall<{ text: string }>("/api/sindhu/chat", {
          method: "POST",
          body: JSON.stringify({
            message: (question.trim() || "இந்த ஆடியோவில் கூறப்பட்டதை தமிழில் சுருக்கி விளக்கவும்.") + "\\n\\nஆடியோ உரை:\\n" + transcription.text,
            language: "ta",
            history: [],
          }),
        });
        setAnswer(reply.text);
      } else {
        const result = await apiCall<{ answer: string }>("/api/sindhu/vision", {
          method: "POST",
          body: JSON.stringify({ imageBase64: data, mimeType: picked.mimeType, question: question.trim() || undefined }),
        });
        setAnswer(result.answer);
      }
    } catch (e) {
      Alert.alert("Vision பிழை", e instanceof Error ? e.message : "புரிந்துகொள்ள முடியவில்லை.");
    } finally { setBusy(false); }
  };

  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.title}>Vision Intelligence</Text>
    <Text style={s.sub}>படம் அல்லது ஆடியோ → AI புரிதல் → தமிழ் பதில் (வீடியோ ஆதரவு இல்லை)</Text>
    <View style={s.card}>
      <Text style={s.label}>கோப்பைத் தேர்ந்தெடுக்கவும்</Text>
      <View style={s.row}>
        <Pressable style={s.pick} onPress={() => void pickGallery()}><Text style={s.pickText}>கேலரி</Text></Pressable>
        <Pressable style={s.pick} onPress={() => void pickFile(["image/jpeg", "image/png", "image/webp"])}><Text style={s.pickText}>படக் கோப்பு</Text></Pressable>
        <Pressable style={s.pick} onPress={() => void pickFile(["audio/*"])}><Text style={s.pickText}>ஆடியோ</Text></Pressable>
      </View>
      {picked ? <View style={{ marginTop: 14 }}>
        <Text style={s.hint}>{picked.kind === "image" ? "படம்" : "ஆடியோ"} · {picked.name}{picked.size ? ` · ${(picked.size / 1024).toFixed(0)} KB` : ""}</Text>
        {picked.kind === "image"
          ? <Image source={{ uri: picked.uri }} resizeMode="contain" style={s.preview} />
          : <Pressable style={s.pick} onPress={() => { player.seekTo(0); player.play(); }}><Text style={s.pickText}>ஆடியோவை இயக்கு</Text></Pressable>}
      </View> : <Text style={s.hint}>இன்னும் எதுவும் தேர்ந்தெடுக்கப்படவில்லை.</Text>}
      <Text style={s.label}>சிந்துவிடம் கேட்க வேண்டியது</Text>
      <TextInput value={question} onChangeText={setQuestion} multiline maxLength={2000} style={[s.input, { minHeight: 80 }]} />
      <Pressable disabled={busy || !picked} onPress={() => void analyze()} style={[s.button, (busy || !picked) && { opacity: 0.5 }]}>
        {busy ? <ActivityIndicator color="#FFF" /> : <Text style={s.buttonText}>பதிவேற்றி புரிந்துகொள்</Text>}
      </Pressable>
    </View>
    {transcript ? <View style={s.card}><Text style={s.label}>ஆடியோ உரை</Text><Text selectable style={s.answer}>{transcript}</Text></View> : null}
    {answer ? <View style={s.card}><Text style={s.label}>சிந்துவின் பதில்</Text><Text selectable style={s.answer}>{answer}</Text></View> : null}
  </ScrollView>;
}
const s = StyleSheet.create({ page: { padding: 18, paddingBottom: 40, backgroundColor: "#F8F6FF", flexGrow: 1 }, title: { fontSize: 25, fontWeight: "800", color: "#201A3B" }, sub: { color: "#655B83", marginTop: 6, marginBottom: 18 }, card: { backgroundColor: "#FFF", borderRadius: 18, padding: 16, marginBottom: 14 }, label: { fontWeight: "800", color: "#30264F", marginTop: 8, marginBottom: 8 }, row: { flexDirection: "row", gap: 8 }, pick: { backgroundColor: "#EEE9FA", borderRadius: 10, paddingVertical: 11, paddingHorizontal: 14, alignItems: "center" }, pickText: { color: "#6043C6", fontWeight: "800" }, preview: { width: "100%", height: 260, backgroundColor: "#F3F0FA", borderRadius: 12, marginTop: 8 }, input: { borderWidth: 1, borderColor: "#DED8EF", borderRadius: 12, padding: 12, color: "#201A3B" }, hint: { fontSize: 12, color: "#766B91", marginTop: 6 }, button: { marginTop: 15, backgroundColor: "#7655E9", borderRadius: 12, padding: 15, alignItems: "center" }, buttonText: { color: "#FFF", fontWeight: "800" }, answer: { fontSize: 15, lineHeight: 24, color: "#30264F" } });
