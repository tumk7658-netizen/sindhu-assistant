import React, { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { apiCall } from "@/lib/_core/api";

export default function VisionIntelligenceScreen() {
  const [uri,setUri]=useState("");
  const [question,setQuestion]=useState("இந்தப் படத்தில் என்ன இருக்கிறது? தமிழில் விளக்கவும்.");
  const [answer,setAnswer]=useState("");
  const [busy,setBusy]=useState(false);
  const analyze=async()=>{
    if(!uri.trim()){Alert.alert("Vision Intelligence","படத்தின் Android file URI-ஐ உள்ளிடவும்.");return;}
    if(busy)return;
    setBusy(true);setAnswer("");
    try{
      const info=await FileSystem.getInfoAsync(uri.trim());
      if(!info.exists)throw new Error("படக் கோப்பு கிடைக்கவில்லை. சரியான Android file URI தேவை.");
      const imageBase64=await FileSystem.readAsStringAsync(uri.trim(),{encoding:FileSystem.EncodingType.Base64});
      if(imageBase64.length>9_000_000)throw new Error("படம் மிகப் பெரியது. சிறிய படத்தைத் தேர்ந்தெடுக்கவும்.");
      const ext=uri.toLowerCase().split("?")[0];
      const mimeType=ext.endsWith(".png")?"image/png":ext.endsWith(".webp")?"image/webp":"image/jpeg";
      const result=await apiCall<{answer:string}>("/api/sindhu/vision",{method:"POST",body:JSON.stringify({imageBase64,mimeType,question})});
      setAnswer(result.answer);
    }catch(e){Alert.alert("Vision பிழை",e instanceof Error?e.message:"படத்தைப் புரிந்துகொள்ள முடியவில்லை.");}
    finally{setBusy(false);}
  };
  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.title}>Vision Intelligence</Text>
    <Text style={s.sub}>Image input → AI image understanding → Tamil response</Text>
    <View style={s.card}>
      <Text style={s.label}>படக் கோப்பு URI</Text>
      <TextInput value={uri} onChangeText={setUri} placeholder="content:// அல்லது file:// URI" autoCapitalize="none" style={s.input}/>
      <Text style={s.hint}>Android-ல் கிடைக்கும் படக் கோப்பின் URI-ஐ இங்கே உள்ளிடவும்.</Text>
      <Text style={s.label}>சிந்துவிடம் கேட்க வேண்டியது</Text>
      <TextInput value={question} onChangeText={setQuestion} multiline style={[s.input,{minHeight:80}]}/>
      <Pressable disabled={busy} onPress={()=>void analyze()} style={[s.button,busy&&{opacity:.5}]}><Text style={s.buttonText}>{busy?"படத்தை ஆய்வு செய்கிறது...":"படத்தைப் புரிந்துகொள்"}</Text></Pressable>
    </View>
    {answer?<View style={s.card}><Text style={s.label}>சிந்துவின் பதில்</Text><Text selectable style={s.answer}>{answer}</Text></View>:null}
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:18,paddingBottom:40,backgroundColor:"#F8F6FF",flexGrow:1},title:{fontSize:25,fontWeight:"800",color:"#201A3B"},sub:{color:"#655B83",marginTop:6,marginBottom:18},card:{backgroundColor:"#FFF",borderRadius:18,padding:16,marginBottom:14},label:{fontWeight:"800",color:"#30264F",marginTop:8,marginBottom:8},input:{borderWidth:1,borderColor:"#DED8EF",borderRadius:12,padding:12,color:"#201A3B"},hint:{fontSize:11,color:"#766B91",marginTop:6,marginBottom:14},button:{marginTop:15,backgroundColor:"#7655E9",borderRadius:12,padding:15,alignItems:"center"},buttonText:{color:"#FFF",fontWeight:"800"},answer:{fontSize:15,lineHeight:24,color:"#30264F"}});
