import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StatusBar, StyleSheet, Text, TextInput, View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { startSindhuVoice, stopSindhuVoice, onSindhuTranscript, getSindhuVoiceStatus, openSindhuNotificationSettings } from '../services/sindhu-voice';
import { useSindhuAssistant } from '@/hooks/use-sindhu-assistant';
import { useSindhuProtocolRuntime } from '@/hooks/use-sindhu-protocol-runtime';
import { useSindhuAccessProfile } from '@/hooks/use-sindhu-access-profile';
import { loadSindhuFamilyUiContext } from '@/lib/sindhu/family-ui-controller';
import type { SindhuFamilyUiContext } from '@/lib/sindhu/family-ui-contract';
import { speakFamilyVoice, beginSpeakerEnrollment, beginSpeakerVerification, getSpeakerStatus } from '../services/sindhu-voice';
import { parseSindhuTamilProtocolIntent } from '@/lib/sindhu/tamil-protocol-intents';

const purple = '#7655E9';

export default function HomeScreen() {
  const router = useRouter();
  const assistant = useSindhuAssistant();
  const submitText = assistant.submitText;
  const accessProfile = useSindhuAccessProfile();
  const [familyUiContext, setFamilyUiContext] = useState<SindhuFamilyUiContext | null>(null);

  useEffect(() => {
    let active = true;
    void loadSindhuFamilyUiContext().then(context => {
      if (active) setFamilyUiContext(context);
    });
    return () => { active = false; };
  }, []);
  const protocolRuntime = useSindhuProtocolRuntime("ORDINARY", accessProfile.isMaster);
  const [message, setMessage] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [familyVoiceGender, setFamilyVoiceGender] = useState<'male' | 'female'>('male');
  const [familyVoiceId, setFamilyVoiceId] = useState<string | undefined>(undefined);
  // SINDHU_FAMILY_VOICE_PROFILE_V1
  useEffect(() => {
    let active = true;
    Speech.getAvailableVoicesAsync().then((voices) => {
      if (!active) return;
      const tamil = voices.filter(v => (v.language || '').toLowerCase().startsWith('ta'));
      const pool = tamil.length ? tamil : voices;
      const match = pool.find(v => {
        const label = `${v.name} ${v.identifier}`.toLowerCase();
        return familyVoiceGender === 'male'
          ? /male|man|masculine|ravi|kumar/.test(label)
          : /female|woman|feminine|lekha|kalpana/.test(label);
      });
      setFamilyVoiceId(match?.identifier);
    }).catch(() => setFamilyVoiceId(undefined));
    return () => { active = false; };
  }, [familyVoiceGender]);

  const testFamilyVoice = () => {
    Speech.stop();
    Speech.speak('வணக்கம். நான் குடும்ப குரல் உதவியாளர். உங்களுக்கு என்ன உதவி வேண்டும்?',
      { language: 'ta-IN', voice: familyVoiceId, rate: 0.9 });
  };

  const [familyGender, setFamilyGender] = useState<'male' | 'female'>('male');
  const [speakerStatus, setSpeakerStatus] = useState('பதிவு செய்யப்படவில்லை');
  const [lastTranscript, setLastTranscript] = useState('');
  useEffect(() => {
    const sub = onSindhuTranscript((text) => {
      setLastTranscript(text);
      if (parseSindhuTamilProtocolIntent(text)) return;
      if (assistant.emergencyPhraseEnabled && text.toLocaleLowerCase().includes(assistant.emergencyPhrase.toLocaleLowerCase())) {
        void submitText(text);
        return;
      }
      if (assistant.wakeWordEnabled) {
        const match = /சிந்து|sindhu/i.exec(text);
        if (!match || match.index === undefined) return;
        const commandText = text.slice(match.index + match[0].length).replace(/^[\s,.:!?-]+/, "").trim();
        if (!commandText) return;
        void submitText(commandText);
        return;
      }
      void submitText(text);
    });
    return () => sub.remove();
  }, [assistant.emergencyPhrase, assistant.emergencyPhraseEnabled, assistant.wakeWordEnabled, submitText]);

  const features = [
    ['🎙️', 'குரல் உரையாடல்', 'தமிழில் இயல்பாகப் பேசலாம்'],
    ['🧠', 'Smart Memory', 'முக்கிய தகவல்களை நினைவில் வைக்க'],
    ['📅', 'Personal Manager', 'வேலைகள் மற்றும் நினைவூட்டல்கள்'],
    ['🛡️', 'Security Center', 'பாபுவுக்கான பாதுகாப்பு'],
    ['👁️', 'Vision Intelligence', 'படங்கள் மற்றும் ஆவணங்களைப் புரிந்துகொள்ள'],
    ['✨', 'Creative Studio', 'படைப்புகள் மற்றும் உள்ளடக்க உருவாக்கம்'],
  ];
  const familyFeatureCards: Record<string, [string, string, string]> = {
    assistant: ['🎙️', 'குரல் உரையாடல்', 'தமிழில் இயல்பாகப் பேசலாம்'],
    whatsapp: ['💬', 'WhatsApp', 'அனுமதிக்கப்பட்ட WhatsApp செயல்கள்'],
    youtube: ['▶️', 'YouTube', 'YouTube திறந்து பயன்படுத்தலாம்'],
    browser: ['🌐', 'Browser', 'இணையத்தைப் பயன்படுத்தலாம்'],
    notes: ['📝', 'Notes', 'குறிப்புகளைப் படிக்கவும் எழுதவும்'],
    homeDevices: ['🏠', 'Home Devices', 'அனுமதிக்கப்பட்ட சாதனக் கட்டுப்பாடு'],
    bike: ['🏍️', 'Bike Support', 'ஆதரிக்கப்படும் பைக் செயல்கள்'],
  };

  const visibleFeatures = accessProfile.isMaster
    ? features
    : familyUiContext?.authenticated && familyUiContext.role === 'FAMILY'
      ? familyUiContext.features
          .map(feature => familyFeatureCards[feature])
          .filter((item): item is [string, string, string] => Boolean(item))
      : [];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <Text style={styles.logo}>✿</Text>
          <View style={{flex: 1}}>
            <Text style={styles.brand}>சிந்து</Text>
            <Text style={styles.brandSub}>EA ASSISTANT</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="உள்நுழைவு மற்றும் கணக்கு" onPress={() => router.push("/account")} style={{marginRight:12,paddingHorizontal:12,paddingVertical:8,borderRadius:12,backgroundColor:"#EEE8FF"}}><Text style={{color:purple,fontWeight:"800"}}>உள்நுழைவு</Text></Pressable>
          <View style={styles.status}>
            <View style={styles.dot}/>
            <Text style={styles.statusText}>தயார்</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.hero}>
            <View style={styles.orb}>
              <Text style={styles.orbText}>✿</Text>
            </View>
            <Text style={styles.welcome}>
              {accessProfile.isMaster ? 'வணக்கம் பாபு!' : 'வணக்கம்!'}
            </Text>
            <Text style={styles.intro}>
              நான் சிந்து. உங்களுக்கு இன்று என்ன உதவி செய்ய வேண்டும்?
            </Text>
            <Text style={styles.tagline}>உங்கள் அன்பான AI துணை</Text>
          </View>

          <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,marginBottom:14}}>
            {([
              ["Tasks","/personal-manager"],["Vision","/vision-intelligence"],["Creative","/creative-studio"],
              ["Memory","/memory"],["குரல் சோதனை","/voice-diagnostics"],["கணக்கு","/account"],["அமைப்புகள்","/settings"],
            ] as const).map(([label,href]) => (
              <Pressable key={href} onPress={() => router.push(href)} style={{paddingHorizontal:14,paddingVertical:10,borderRadius:12,backgroundColor:"#EEE8FF"}}>
                <Text style={{color:purple,fontWeight:"800"}}>{label}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.messageBox}>
            <Text style={styles.messageTitle}>சிந்து உரையாடல்</Text>
            {assistant.messages.slice(-6).map((item) => (
              <Text key={item.id} style={styles.messageDesc}>
                {item.role === "user" ? "நீங்கள்: " : "சிந்து: "}{item.text}
              </Text>
            ))}
            {assistant.error ? <Text style={styles.messageDesc}>{assistant.error}</Text> : null}
            <Text style={[styles.messageTitle, {marginTop:12}]}>பயண நிலை</Text>
            <Text style={styles.messageDesc}>{assistant.travelStatusText}</Text>
          </View>

          <Text style={styles.heading}>என்னுடைய AI வசதிகள்</Text>

          <View style={styles.grid}>
            {visibleFeatures.map(([icon, title, desc]) => (
              <View style={styles.card} key={title}>
                <Text style={styles.cardIcon}>{icon}</Text>
                <Text style={styles.cardTitle}>{title}</Text>
                <Text style={styles.cardDesc}>{desc}</Text>
              </View>
            ))}
          </View>

          <View style={styles.messageBox}>
            <Text style={styles.messageTitle}>Family Voice</Text>
            <Text style={styles.messageDesc}>குடும்பக் குரல்: {familyGender === 'male' ? 'ஆண்' : 'பெண்'}</Text>
            <View style={{flexDirection:'row', gap:18, marginTop:10}}>
              <Pressable onPress={() => setFamilyGender('male')}><Text style={{color:familyGender==='male'?purple:'#655B83',fontWeight:'700'}}>ஆண்</Text></Pressable>
              <Pressable onPress={() => setFamilyGender('female')}><Text style={{color:familyGender==='female'?purple:'#655B83',fontWeight:'700'}}>பெண்</Text></Pressable>
              <Pressable onPress={() => speakFamilyVoice('வணக்கம். குடும்பக் குரல் சோதனை.', familyGender)}><Text style={{color:purple,fontWeight:'700'}}>குரல் சோதனை</Text></Pressable>
            </View>
            {accessProfile.isMaster ? (
              <>
                <Text style={[styles.messageTitle,{marginTop:16}]}>Speaker Authentication</Text>
                <Text style={styles.messageDesc}>நிலை: {speakerStatus}</Text>
                <View style={{flexDirection:'row',flexWrap:'wrap',gap:14,marginTop:10}}>
                  <Pressable onPress={async () => { const ok=await startSindhuVoice(); if(ok && await beginSpeakerEnrollment()) setSpeakerStatus('பதிவு நடைபெறுகிறது — 5 விநாடிகள் பேசுங்கள்'); else Alert.alert('சிந்து','குரல் சேவையைத் தொடங்க முடியவில்லை.'); }}><Text style={{color:purple,fontWeight:'700'}}>என் குரலைப் பதிவு செய்</Text></Pressable>
                  <Pressable onPress={async () => { const ok=await startSindhuVoice(); if(ok && await beginSpeakerVerification()) setSpeakerStatus('சரிபார்ப்பு நடைபெறுகிறது — 5 விநாடிகள் பேசுங்கள்'); else Alert.alert('சிந்து','குரல் சேவையைத் தொடங்க முடியவில்லை.'); }}><Text style={{color:purple,fontWeight:'700'}}>குரலைச் சரிபார்</Text></Pressable>
                  <Pressable onPress={async () => { const status=await getSpeakerStatus(); const labels:Record<string,string>={enrolled:'குரல் பதிவு முடிந்தது',verified:'குரல் உறுதி செய்யப்பட்டது',rejected:'குரல் பொருந்தவில்லை',not_enrolled:'முதலில் குரலைப் பதிவு செய்யவும்',error:'சரிபார்ப்பில் பிழை',enrolling:'பதிவு நடைபெறுகிறது',verifying:'சரிபார்ப்பு நடைபெறுகிறது',unavailable:'சாதனத்தில் கிடைக்கவில்லை'}; setSpeakerStatus(labels[status]||status); }}><Text style={{color:purple,fontWeight:'700'}}>நிலையைப் புதுப்பி</Text></Pressable>
                </View>
              </>
            ) : null}
            <Text style={[styles.messageTitle,{marginTop:18}]}>சிந்து தயாராக இருக்கிறது</Text>
            <Text style={styles.messageDesc}>
              பாபு, உங்கள் கட்டளைக்காகக் காத்திருக்கிறேன்.
            {lastTranscript ? <Text style={styles.messageDesc}>கேட்டது: {lastTranscript}</Text> : null}
            {accessProfile.isMaster ? (
              <>
                {protocolRuntime.lastMessage ? (
                  <Text style={styles.messageDesc}>{protocolRuntime.lastMessage}</Text>
                ) : null}
                {protocolRuntime.isEmergencyMode ? (
                  <Text style={styles.messageDesc}>அவசரநிலை நெறிமுறை செயலில் உள்ளது</Text>
                ) : null}
                {protocolRuntime.isSafetyMode ? (
                  <Text style={styles.messageDesc}>பாதுகாப்பு நெறிமுறை செயலில் உள்ளது</Text>
                ) : null}
              </>
            ) : null}
            </Text>
          </View>

          <View style={styles.messageBox}>
            <Text style={styles.messageTitle}>Family Voice</Text>
            <Text style={styles.messageDesc}>குடும்பத்திற்கான குரலைத் தேர்வு செய்யுங்கள். இயல்புநிலை: ஆண் குரல்.</Text>
            <View style={{flexDirection:'row', gap:10, marginTop:12}}>
              <Pressable onPress={() => setFamilyVoiceGender('male')}
                style={{flex:1, padding:12, borderRadius:12, backgroundColor:familyVoiceGender === 'male' ? purple : '#FFFFFF', borderWidth:1, borderColor:purple}}>
                <Text style={{textAlign:'center', color:familyVoiceGender === 'male' ? '#FFFFFF' : purple, fontWeight:'700'}}>ஆண் குரல்</Text>
              </Pressable>
              <Pressable onPress={() => setFamilyVoiceGender('female')}
                style={{flex:1, padding:12, borderRadius:12, backgroundColor:familyVoiceGender === 'female' ? purple : '#FFFFFF', borderWidth:1, borderColor:purple}}>
                <Text style={{textAlign:'center', color:familyVoiceGender === 'female' ? '#FFFFFF' : purple, fontWeight:'700'}}>பெண் குரல்</Text>
              </Pressable>
            </View>
            <Pressable onPress={testFamilyVoice} style={{marginTop:10, padding:12, borderRadius:12, backgroundColor:'#FFFFFF'}}>
              <Text style={{textAlign:'center', color:purple, fontWeight:'700'}}>குரலைக் கேட்டு பார்க்க</Text>
            </Pressable>


            <Text style={styles.messageDesc}>குரல் பதிவு மற்றும் சரிபார்ப்பு 5 விநாடி மைக்ரோஃபோன் மாதிரியைப் பயன்படுத்தும். Speaker embedding Android Keystore AES-GCM மூலம் குறியாக்கம் செய்யப்படும். 0.78 ஒற்றுமை வரம்பு சாதனச் சோதனையில் calibration செய்யப்பட வேண்டும்.</Text>
            <Text style={styles.messageDesc}>கிடைக்கும் Android TTS குரல்களில் பொருத்தமான குரல் தேர்வு செய்யப்படும்; குரல் கிடைப்பது சாதனத்தின் TTS engine-ஐப் பொறுத்தது.</Text>
          </View>

        </ScrollView>

        <View style={styles.composer}>
          <Pressable
            style={styles.mic}
            onPress={async () => {
              if (voiceEnabled) {
                stopSindhuVoice();
                setVoiceEnabled(false);
                Alert.alert('சிந்து', 'குரல் சேவை நிறுத்தப்பட்டது.');
              } else {
                const started = await startSindhuVoice();
                if (started) {
                  setVoiceEnabled(true);
                  Alert.alert('சிந்து', 'குரல் சேவை இயக்கப்பட்டது.');
                } else {
                  const status = await getSindhuVoiceStatus();
                  const reasons = [
                    status?.hasRecordAudioPermission ? null : 'மைக்ரோஃபோன் அனுமதி வழங்கப்படவில்லை.',
                    status?.lastError ? 'குரல் சேவை பிழை: ' + status.lastError : null,
                    status && !status.hasNotificationAccess ? 'அறிவிப்புகளை வாசிக்க Notification Access அமைப்பில் தனியாக அனுமதி வழங்க வேண்டும்.' : null,
                    status && !status.hasPostNotificationsPermission ? 'Android அறிவிப்பு அனுமதி வழங்கப்படவில்லை; குரல் சேவை இதனால் மட்டும் தடுக்கப்படாது.' : null,
                  ].filter(Boolean).join('\\n');
                  Alert.alert('சிந்து – குரல் சேவை தொடங்கவில்லை',
                    reasons || 'Native குரல் சேவை Listening நிலையை அடையவில்லை. செயலியை மூடி மீண்டும் திறந்து முயற்சிக்கவும்.',
                    [
                      { text: 'சரி', style: 'cancel' },
                      ...(!status?.hasNotificationAccess ? [{ text: 'Notification Access', onPress: () => { void openSindhuNotificationSettings(); } }] : []),
                    ]);
                }
              }
            }}
          >
            <Text style={{fontSize:20}}>🎙️</Text>
          </Pressable>
          <TextInput
            style={styles.input}
            value={message}
            onChangeText={setMessage}
            placeholder="சிந்துவிடம் பேசுங்கள்..."
            placeholderTextColor="#999"
            onSubmitEditing={() => {
              if (message.trim()) {
                void assistant.submitText(message);
                setMessage('');
              }
            }}
            returnKeyType="send"
          />
          <Pressable
            style={styles.send}
            onPress={() => {
              if (message.trim()) {
                void assistant.submitText(message);
                setMessage('');
              }
            }}
          >
            <Text style={styles.sendText}>➤</Text>
          </Pressable>
        </View>
        <Text style={styles.footer}>SINDHU EA • YOUR PERSONAL AI</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {flex:1, backgroundColor:'#F8F6FF'},
  container: {flex:1},
  header: {
    flexDirection:'row', alignItems:'center',
    padding:16, backgroundColor:'#FFFFFF',
    borderBottomWidth:1, borderBottomColor:'#EEE9FA'
  },
  logo: {fontSize:38, color:purple, marginRight:12},
  brand: {fontSize:22, fontWeight:'800', color:'#201A3B'},
  brandSub: {fontSize:9, letterSpacing:2, color:'#888'},
  status: {flexDirection:'row', alignItems:'center', gap:6},
  dot: {width:8, height:8, borderRadius:4, backgroundColor:'#35B879'},
  statusText: {fontSize:12, color:'#398C69'},
  content: {padding:17, paddingBottom:25},
  hero: {
    alignItems:'center', backgroundColor:'#FFFFFF',
    borderRadius:24, padding:24, marginBottom:24
  },
  orb: {
    width:105, height:105, borderRadius:55,
    backgroundColor:'#EAE3FF', alignItems:'center',
    justifyContent:'center', marginBottom:15
  },
  orbText: {fontSize:66, color:purple},
  welcome: {fontSize:25, fontWeight:'800', color:'#201A3B'},
  intro: {
    fontSize:15, color:'#5E5876',
    textAlign:'center', lineHeight:25, marginTop:10
  },
  tagline: {fontSize:12, color:purple, marginTop:12, fontWeight:'700'},
  heading: {fontSize:18, fontWeight:'800', color:'#201A3B', marginBottom:13},
  grid: {flexDirection:'row', flexWrap:'wrap', gap:10},
  card: {
    width:'48%', flexGrow:1, minHeight:125,
    backgroundColor:'#FFFFFF', borderRadius:17,
    padding:14, borderWidth:1, borderColor:'#EEE9FA'
  },
  cardIcon: {fontSize:25, marginBottom:9},
  cardTitle: {fontSize:14, fontWeight:'700', color:'#201A3B'},
  cardDesc: {fontSize:11, color:'#858096', marginTop:6, lineHeight:17},
  messageBox: {
    backgroundColor:'#EAE3FF', borderRadius:16,
    padding:17, marginTop:22
  },
  messageTitle: {fontSize:15, fontWeight:'700', color:'#51427D'},
  messageDesc: {fontSize:13, color:'#655B83', marginTop:6},
  composer: {
    flexDirection:'row', alignItems:'center',
    marginHorizontal:12, padding:7,
    backgroundColor:'#FFFFFF', borderRadius:28,
    borderWidth:1, borderColor:'#E8E1FA'
  },
  mic: {
    width:42, height:42, borderRadius:22,
    backgroundColor:'#EEE8FF', alignItems:'center', justifyContent:'center'
  },
  input: {flex:1, paddingHorizontal:12, color:'#201A3B'},
  send: {
    width:40, height:40, borderRadius:22,
    backgroundColor:purple, alignItems:'center', justifyContent:'center'
  },
  sendText: {fontSize:20, color:'#FFFFFF'},
  footer: {
    textAlign:'center', color:'#AAA3BC',
    fontSize:9, letterSpacing:2, paddingVertical:9
  }
});
