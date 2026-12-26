import React, { useState } from "react";
import { View, Text, TextInput, Pressable, ScrollView, Image, Alert, ActivityIndicator } from "react-native";
import * as Picker from "expo-image-picker";
import * as Media from "expo-media-library";
import * as FS from "expo-file-system/legacy";
import { useLocalSearchParams, useRouter } from "expo-router";
import { apiCall } from "@/lib/_core/api";
import { useSindhuAccessProfile } from "@/hooks/use-sindhu-access-profile";

export default function Studio() {
  const { mode } = useLocalSearchParams<{mode:string}>();
  const creative = mode === "creative";
  const router = useRouter();
  const profile = useSindhuAccessProfile();
  const [uri,setUri] = useState("");
  const [data,setData] = useState("");
  const [question,setQuestion] = useState("");
  const [answer,setAnswer] = useState("");
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const action = (label:string, fn:()=>void) => <Pressable disabled={busy} onPress={fn} style={{padding:14,backgroundColor:"#7655E9",borderRadius:12,marginVertical:5}}><Text style={{color:"white",fontWeight:"700"}}>{label}</Text></Pressable>;
  const pick = async () => {
    setError("");
    try {
      const result = await Picker.launchImageLibraryAsync({mediaTypes:["images"],base64:true,quality:0.65});
      if (result.canceled) return;
      const a = result.assets[0];
      const mime = a.mimeType || "image/jpeg";
      if (!a.base64 || !["image/jpeg","image/png","image/webp"].includes(mime) || a.base64.length > 7_900_000) throw new Error("JPEG, PNG அல்லது WebP சிறிய படம் தேர்வு செய்யவும்.");
      setUri(a.uri); setData("data:"+mime+";base64,"+a.base64); setAnswer("");
    } catch(e) { setError(e instanceof Error ? e.message : "Gallery திறக்க முடியவில்லை."); }
  };
  const run = async () => {
    if (busy || (creative ? !question.trim() : !data)) return;
    setBusy(true); setError(""); setAnswer("");
    try {
      if (creative) {
        setUri("");
        const r = await apiCall<{url:string}>("/api/xasi/creative",{method:"POST",body:JSON.stringify({prompt:question})});
        setUri(r.url);
      } else {
        const r = await apiCall<{text:string}>("/api/xasi/vision",{method:"POST",body:JSON.stringify({image:data,question:question || "இந்தப் படத்தை தமிழில் விளக்கவும்."})});
        setAnswer(r.text);
      }
    } catch(e) { setError(e instanceof Error ? e.message : "சேவை கிடைக்கவில்லை."); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if (!uri) return;
    setBusy(true); setError("");
    try {
      const perm = await Media.requestPermissionsAsync(true);
      if (!perm.granted) throw new Error("படம் சேமிக்க அனுமதி தேவை.");
      const path = FS.cacheDirectory + "xasi-" + Date.now() + ".png";
      if (uri.startsWith("data:image/png;base64,")) {
        await FS.writeAsStringAsync(path,uri.split(",")[1],{encoding:FS.EncodingType.Base64});
      } else {
        const result = await FS.downloadAsync(uri,path);
        if (result.status !== 200) throw new Error("Download failed");
      }
      await Media.saveToLibraryAsync(path);
      Alert.alert("XA-SI","படம் Gallery-ல் சேமிக்கப்பட்டது.");
      await FS.deleteAsync(path,{idempotent:true});
    } catch(e) { setError(e instanceof Error ? e.message : "சேமிக்க முடியவில்லை."); }
    finally { setBusy(false); }
  };
  if (!profile.isMaster) return <View style={{padding:24}}><Text>Master login தேவை.</Text></View>;
  return <ScrollView contentContainerStyle={{padding:20,gap:12,backgroundColor:"#F8F6FF",flexGrow:1}}>
    <Pressable onPress={()=>router.back()}><Text>← பின்செல்</Text></Pressable>
    <Text style={{fontSize:24,fontWeight:"800"}}>{creative?"Creative Studio":"Vision Intelligence"}</Text>
    {!creative && action("Gallery-ல் படம் தேர்வு",()=>void pick())}
    {!!uri && <Image source={{uri}} resizeMode="contain" style={{height:260,width:"100%",backgroundColor:"#EAE3FF"}} />}
    <TextInput multiline value={question} onChangeText={setQuestion} placeholder={creative?"உருவாக்க வேண்டிய படத்தின் விளக்கம்":"படத்தைப் பற்றி கேளுங்கள்"} style={{backgroundColor:"white",padding:14,borderRadius:12,minHeight:70}} />
    {action(creative?"படம் உருவாக்கு":"படத்தை அனுப்பி பதில் பெறு",()=>void run())}
    {busy && <ActivityIndicator/>}
    {!!error && <Text style={{color:"red"}}>{error}</Text>}
    {!!answer && <Text selectable style={{fontSize:16}}>{answer}</Text>}
    {creative && !!uri && action("Gallery-ல் சேமி",()=>void save())}
  </ScrollView>;
}
