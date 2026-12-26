import React, {useEffect,useState} from 'react';
import {Alert,Button,ScrollView,Text,TextInput,View} from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import {useSindhuAccessProfile} from '@/hooks/use-sindhu-access-profile';
type Task={id:string;title:string;description:string;at:number;notification?:string;done:boolean};
const file=()=>{if(!FS.documentDirectory)throw Error('சேமிப்பிடம் இல்லை');return FS.documentDirectory+'sindhu-tasks.json'};
async function read():Promise<Task[]> {const p=file();if(!(await FS.getInfoAsync(p)).exists)return [];const v=JSON.parse(await FS.readAsStringAsync(p));if(!Array.isArray(v))throw Error('தரவு பிழை');return v;}
async function save(v:Task[]){const p=file();if((await FS.getInfoAsync(p)).exists)await FS.copyAsync({from:p,to:p+'.bak'});await FS.writeAsStringAsync(p,JSON.stringify(v));}
export default function PersonalManager(){
const profile=useSindhuAccessProfile();
const [tasks,setTasks]=useState<Task[]>([]),[title,T]=useState(''),[desc,D]=useState(''),[date,A]=useState(''),[editing,E]=useState(''),[busy,B]=useState(false);
const err=(e:unknown)=>Alert.alert('பிழை',e instanceof Error?e.message:'முடிக்க முடியவில்லை');
useEffect(()=>{if(profile.isMaster)void read().then(setTasks).catch(err)},[profile.isMaster]);
async function persist(v:Task[]){await save(v);setTasks(v)}
async function add(){if(busy)return;const at=Date.parse(date.replace(' ','T'));if(!title.trim()||!desc.trim()||!Number.isFinite(at)||at<=Date.now()){Alert.alert('தலைப்பு, விவரம் மற்றும் எதிர்கால நேரம் தேவை');return} B(true);try{
const perm=await Notifications.requestPermissionsAsync();if(!perm.granted)throw Error('அறிவிப்பு அனுமதி தேவை');
await Notifications.setNotificationChannelAsync('tasks',{name:'நினைவூட்டல்கள்',importance:Notifications.AndroidImportance.HIGH});
const notification=await Notifications.scheduleNotificationAsync({content:{title:title.trim(),body:desc.trim()},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(at),channelId:'tasks'}});
const old=tasks.find(t=>t.id===editing);const item={id:editing||String(Date.now()),title:title.trim(),description:desc.trim(),at,notification,done:false};
try{await persist([...tasks.filter(t=>t.id!==editing),item])}catch(e){await Notifications.cancelScheduledNotificationAsync(notification);throw e}
if(old?.notification)await Notifications.cancelScheduledNotificationAsync(old.notification);T('');D('');A('');E('');
}catch(e){err(e)}finally{B(false)}}
async function remove(t:Task,done:boolean){if(busy)return;B(true);try{await persist(done?tasks.map(x=>x.id===t.id?{...x,done:true}:x):tasks.filter(x=>x.id!==t.id));if(t.notification)await Notifications.cancelScheduledNotificationAsync(t.notification)}catch(e){err(e)}finally{B(false)}}
if(!profile.isMaster)return <Text>உரிமையாளர் அனுமதி தேவை.</Text>;
return <ScrollView contentContainerStyle={{padding:20,gap:12}}><Text style={{fontSize:24}}>Personal Manager</Text>
<TextInput placeholder="வேலை தலைப்பு" value={title} onChangeText={T}/><TextInput placeholder="விவரம்" value={desc} onChangeText={D}/><TextInput placeholder="2026-12-30 09:00" value={date} onChangeText={A}/>
<Button title={editing?'திருத்தத்தைச் சேமி':'நினைவூட்டல் சேமி'} disabled={busy} onPress={()=>void add()}/>
{tasks.map(t=><View key={t.id} style={{padding:12,gap:6}}><Text>{t.title} {t.done?'✓':''}</Text><Text>{t.description}</Text><Text>{new Date(t.at).toLocaleString()}</Text><Button title="திருத்து" onPress={()=>{E(t.id);T(t.title);D(t.description);const d=new Date(t.at);A(new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16).replace('T',' '))}}/><Button title="முடிந்தது" disabled={busy||t.done} onPress={()=>void remove(t,true)}/><Button title="நீக்கு" disabled={busy} onPress={()=>Alert.alert('நீக்கவா?',t.title,[{text:'ரத்து'},{text:'நீக்கு',onPress:()=>void remove(t,false)}])}/></View>)}</ScrollView>;
}
