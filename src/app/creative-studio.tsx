import React, { useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { apiCall } from "@/lib/_core/api";
import { getApiBaseUrl } from "@/constants/oauth";

export default function CreativeStudioScreen() {
  const [prompt,setPrompt]=useState("");
  const [imageUrl,setImageUrl]=useState("");
  const [busy,setBusy]=useState(false);
  const generate=async()=>{
    if(!prompt.trim()) { Alert.alert("Creative Studio","படத்திற்கான விளக்கத்தை எழுதவும்."); return; }
    if(busy)return;
    setBusy(true); setImageUrl("");
    try {
      const result=await apiCall<{imageUrl:string}>("/api/sindhu/creative/generate-image",{method:"POST",body:JSON.stringify({prompt:prompt.trim()})});
      if(!result.imageUrl)throw new Error("பட URL கிடைக்கவில்லை.");
      const base = getApiBaseUrl().replace(/\\/$/, "");
      setImageUrl(result.imageUrl.startsWith("http") ? result.imageUrl : base + result.imageUrl);
    } catch(e) { Alert.alert("பட உருவாக்கப் பிழை",e instanceof Error?e.message:"மீண்டும் முயற்சிக்கவும்."); }
    finally {setBusy(false);}
  };
  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.title}>Creative Studio</Text>
    <Text style={s.sub}>AI Image Generation · Private server connection · Automatic result saving</Text>
    <View style={s.card}>
      <Text style={s.label}>எந்தப் படம் உருவாக்க வேண்டும்?</Text>
      <TextInput value={prompt} onChangeText={setPrompt} multiline maxLength={4000} placeholder="உங்கள் படத்தின் விவரத்தை எழுதுங்கள்..." style={s.input}/>
      <Pressable disabled={busy} onPress={()=>void generate()} style={[s.button,busy&&{opacity:.5}]}>
        {busy?<ActivityIndicator color="#FFF"/>:<Text style={s.buttonText}>படம் உருவாக்கு</Text>}
      </Pressable>
    </View>
    {imageUrl?<View style={s.card}>
      <Text style={s.label}>உருவாக்கப்பட்ட படம் · சேமிக்கப்பட்டது</Text>
      <Image source={{uri:imageUrl}} resizeMode="contain" style={s.image}/>
      <Pressable onPress={()=>Alert.alert("சேமிப்பு","படம் Private Storage-ல் சேமிக்கப்பட்டுள்ளது. அதன் URL கீழே உள்ளது.")}><Text style={s.link}>சேமிப்பு விவரம்</Text></Pressable>
      <Text selectable style={s.url}>{imageUrl}</Text>
    </View>:null}
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:18,paddingBottom:40,backgroundColor:"#F8F6FF",flexGrow:1},title:{fontSize:25,fontWeight:"800",color:"#201A3B"},sub:{color:"#655B83",marginTop:6,marginBottom:18},card:{backgroundColor:"#FFF",borderRadius:18,padding:16,marginBottom:14},label:{fontWeight:"800",color:"#30264F",marginBottom:10},input:{borderWidth:1,borderColor:"#DED8EF",borderRadius:12,padding:13,minHeight:120,textAlignVertical:"top",color:"#201A3B"},button:{marginTop:14,backgroundColor:"#7655E9",borderRadius:12,padding:15,alignItems:"center"},buttonText:{color:"#FFF",fontWeight:"800"},image:{width:"100%",height:330,backgroundColor:"#F3F0FA",borderRadius:12},link:{color:"#6043C6",fontWeight:"800",marginTop:12},url:{fontSize:11,color:"#655B83",marginTop:8}});
