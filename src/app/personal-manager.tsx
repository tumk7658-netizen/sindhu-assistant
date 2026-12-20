import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { createPersonalTask, deletePersonalTask, listPersonalTasks, updatePersonalTaskStatus, type SindhuPersonalTask } from "@/lib/sindhu/personal-manager";

export default function PersonalManagerScreen() {
  const [tasks, setTasks] = useState<SindhuPersonalTask[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [due, setDue] = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setTasks(await listPersonalTasks()); } catch (e) { Alert.alert("Personal Manager", e instanceof Error ? e.message : "Task படிக்க முடியவில்லை."); } }, []);
  useEffect(() => { void load(); }, [load]);
  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await createPersonalTask({ title, description, dueAt: due?.getTime() ?? null });
      setTitle(""); setDescription(""); setDue(null);
      await load();
      Alert.alert("சிந்து", "Task சேமிக்கப்பட்டது.");
    } catch (e) { Alert.alert("Task சேமிக்கவில்லை", e instanceof Error ? e.message : "மீண்டும் முயற்சிக்கவும்."); }
    finally { setBusy(false); }
  };
  const complete = (task: SindhuPersonalTask) => Alert.alert("Task", "இந்த Task-ஐ முடித்ததாகக் குறிக்கவா?", [
    { text: "ரத்து", style: "cancel" },
    { text: "முடிந்தது", onPress: async () => { await updatePersonalTaskStatus(task.id, "COMPLETED"); await load(); } },
  ]);
  const remove = (task: SindhuPersonalTask) => Alert.alert("Task நீக்கம்", "இந்த Task-ஐ நீக்கவா?", [
    { text: "வேண்டாம்", style: "cancel" },
    { text: "நீக்கு", style: "destructive", onPress: async () => { await deletePersonalTask(task.id); await load(); } },
  ]);
  return <ScrollView contentContainerStyle={s.page}>
    <Text style={s.heading}>Personal Manager</Text>
    <Text style={s.sub}>Task, திட்டமிடல் மற்றும் நினைவூட்டல்கள்</Text>
    <View style={s.panel}>
      <Text style={s.label}>Task தலைப்பு *</Text>
      <TextInput value={title} onChangeText={setTitle} maxLength={180} placeholder="என்ன செய்ய வேண்டும்?" style={s.input}/>
      <Text style={s.label}>விளக்கம் *</Text>
      <TextInput value={description} onChangeText={setDescription} maxLength={4000} multiline placeholder="Task விவரம்" style={[s.input,s.multiline]}/>
      <Pressable style={s.secondary} onPress={() => setShowPicker(true)}><Text style={s.secondaryText}>{due ? "நினைவூட்டல்: " + due.toLocaleString() : "Reminder நேரம் அமை"}</Text></Pressable>
      {showPicker ? <DateTimePicker value={due && due > new Date() ? due : new Date(Date.now()+3600000)} mode="datetime" minimumDate={new Date(Date.now()+60000)} onChange={(_, date) => { setShowPicker(false); if (date) setDue(date); }}/>:null}
      <Pressable disabled={busy} style={[s.primary,busy && {opacity:0.5}]} onPress={() => void add()}><Text style={s.primaryText}>{busy ? "சேமிக்கிறது..." : "Task சேமி"}</Text></Pressable>
    </View>
    <Text style={s.section}>என்னுடைய Tasks ({tasks.length})</Text>
    {tasks.length === 0 ? <Text style={s.empty}>இன்னும் Task எதுவும் இல்லை.</Text> : tasks.map(task => <View key={task.id} style={s.task}>
      <Text style={s.taskTitle}>{task.title}</Text><Text style={s.body}>{task.description}</Text>
      <Text style={s.meta}>{task.status === "COMPLETED" ? "முடிந்தது" : task.status === "CANCELLED" ? "ரத்து" : "நிலுவையில்"}{task.dueAt ? " · " + new Date(task.dueAt).toLocaleString() : ""}</Text>
      <View style={s.actions}>{task.status === "PENDING" ? <Pressable onPress={() => complete(task)}><Text style={s.action}>முடிந்தது</Text></Pressable>:null}<Pressable onPress={() => remove(task)}><Text style={[s.action,{color:"#B42318"}]}>நீக்கு</Text></Pressable></View>
    </View>)}
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:18,paddingBottom:40,backgroundColor:"#F8F6FF",flexGrow:1},heading:{fontSize:25,fontWeight:"800",color:"#201A3B"},sub:{color:"#655B83",marginTop:5,marginBottom:18},panel:{backgroundColor:"#FFF",borderRadius:18,padding:16,gap:10},label:{fontWeight:"700",color:"#30264F"},input:{borderWidth:1,borderColor:"#DED8EF",borderRadius:10,padding:12,color:"#201A3B"},multiline:{minHeight:88,textAlignVertical:"top"},primary:{backgroundColor:"#7655E9",padding:14,borderRadius:12,alignItems:"center"},primaryText:{color:"#FFF",fontWeight:"800"},secondary:{padding:12,borderRadius:10,backgroundColor:"#EEE9FA"},secondaryText:{color:"#6043C6",fontWeight:"700"},section:{fontSize:18,fontWeight:"800",color:"#201A3B",marginTop:22,marginBottom:10},empty:{color:"#655B83",padding:16},task:{backgroundColor:"#FFF",padding:15,borderRadius:14,marginBottom:10},taskTitle:{fontSize:16,fontWeight:"800",color:"#201A3B"},body:{color:"#51486C",marginTop:6},meta:{fontSize:12,color:"#766B91",marginTop:8},actions:{flexDirection:"row",gap:20,marginTop:12},action:{color:"#6043C6",fontWeight:"800"}});
