import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { apiCall } from "@/lib/_core/api";
import { getSessionToken } from "@/lib/_core/auth";
import { getApiBaseUrl } from "@/constants/oauth";

type Saved = { id: string; prompt: string; imageUrl: string; createdAt: string };

export default function CreativeStudioScreen() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Saved[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const base = getApiBaseUrl().replace(/\/$/, "");

  const refresh = useCallback(async () => {
    try {
      const currentToken = await getSessionToken();
      setToken(currentToken);
      if (!currentToken) {
        setAuthRequired(true);
        setSaved([]);
        return;
      }
      const r = await apiCall<{ images: Saved[] }>("/api/sindhu/creative/images");
      setAuthRequired(false);
      setSaved(r.images);
    } catch (e) {
      const message = e instanceof Error ? e.message : "சேமித்த படங்களைப் படிக்க முடியவில்லை.";
      if (/sign in|not authenticated|session expired|unauthori[sz]ed/i.test(message)) {
        setAuthRequired(true);
        setSaved([]);
        return;
      }
      Alert.alert("Creative Studio", message);
    }
  }, []);
  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);

  const generate = async () => {
    if (authRequired || !token) { router.push("/account"); return; }
    if (!prompt.trim()) { Alert.alert("Creative Studio", "படத்திற்கான விளக்கத்தை எழுதவும்."); return; }
    if (busy) return;
    setBusy(true);
    try {
      await apiCall<Saved>("/api/sindhu/creative/generate-image", { method: "POST", body: JSON.stringify({ prompt: prompt.trim() }) });
      setPrompt("");
      await refresh();
    } catch (e) {
      const message = e instanceof Error ? e.message : "மீண்டும் முயற்சிக்கவும்.";
      if (/sign in|not authenticated|session expired|unauthori[sz]ed/i.test(message)) {
        setAuthRequired(true);
        setSaved([]);
        return;
      }
      Alert.alert("பட உருவாக்கப் பிழை", message);
    }
    finally { setBusy(false); }
  };
  const remove = (item: Saved) => Alert.alert("படம் நீக்கம்", "இந்தப் படத்தை நீக்கவா?", [
    { text: "வேண்டாம்", style: "cancel" },
    { text: "நீக்கு", style: "destructive", onPress: async () => {
      try { await apiCall("/api/sindhu/creative/images/" + item.id, { method: "DELETE" }); await refresh(); }
      catch (e) { Alert.alert("பிழை", e instanceof Error ? e.message : "நீக்க முடியவில்லை."); }
    } },
  ]);

  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.title}>Creative Studio</Text>
    <Text style={s.sub}>AI Image Generation · உங்கள் கணக்கில் தனிப்பட்ட சேமிப்பு</Text>
    {authRequired ? <View style={s.card}>
      <Text style={s.label}>உள்நுழைவு தேவை</Text>
      <Text style={s.url}>Creative Studio பயன்படுத்த முதலில் உங்கள் XA-SI கணக்கில் உள்நுழையவும். கணக்கு இல்லையெனில் அங்கேயே புதிய கணக்கை உருவாக்கலாம்.</Text>
      <Pressable onPress={() => router.push("/account")} style={s.button}>
        <Text style={s.buttonText}>உள்நுழை / கணக்கு உருவாக்கு</Text>
      </Pressable>
    </View> : null}
    <View style={s.card}>
      <Text style={s.label}>எந்தப் படம் உருவாக்க வேண்டும்?</Text>
      <TextInput value={prompt} onChangeText={setPrompt} multiline maxLength={4000} placeholder="உங்கள் படத்தின் விவரத்தை எழுதுங்கள்..." style={s.input} />
      <Pressable disabled={busy} onPress={() => void generate()} style={[s.button, busy && { opacity: 0.5 }]}>
        {busy ? <ActivityIndicator color="#FFF" /> : <Text style={s.buttonText}>படம் உருவாக்கு</Text>}
      </Pressable>
    </View>
    <Text style={s.label}>சேமிக்கப்பட்ட படங்கள் ({saved.length})</Text>
    {saved.map(item => <View key={item.id} style={s.card}>
      <Image source={{ uri: base + item.imageUrl, headers: token ? { Authorization: "Bearer " + token } : undefined }} resizeMode="contain" style={s.image} />
      <Text style={s.url} numberOfLines={3}>{item.prompt}</Text>
      <Pressable onPress={() => remove(item)}><Text style={s.link}>நீக்கு</Text></Pressable>
    </View>)}
  </ScrollView>;
}
const s = StyleSheet.create({ page: { padding: 18, paddingBottom: 40, backgroundColor: "#F8F6FF", flexGrow: 1 }, title: { fontSize: 25, fontWeight: "800", color: "#201A3B" }, sub: { color: "#655B83", marginTop: 6, marginBottom: 18 }, card: { backgroundColor: "#FFF", borderRadius: 18, padding: 16, marginBottom: 14 }, label: { fontWeight: "800", color: "#30264F", marginBottom: 10 }, input: { borderWidth: 1, borderColor: "#DED8EF", borderRadius: 12, padding: 13, minHeight: 120, textAlignVertical: "top", color: "#201A3B" }, button: { marginTop: 14, backgroundColor: "#7655E9", borderRadius: 12, padding: 15, alignItems: "center" }, buttonText: { color: "#FFF", fontWeight: "800" }, image: { width: "100%", height: 330, backgroundColor: "#F3F0FA", borderRadius: 12 }, link: { color: "#B42318", fontWeight: "800", marginTop: 12 }, url: { fontSize: 12, color: "#655B83", marginTop: 8 } });
