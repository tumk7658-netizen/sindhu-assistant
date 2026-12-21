import React from 'react';
import { useRouter } from 'expo-router';
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const sections = [
  {
    icon: '🎙️',
    title: 'குரல் நுண்ணறிவு',
    description: 'இயல்பான தமிழ் பெண் குரல், பேச்சு அடையாளம் மற்றும் குரல் உரையாடல்.',
    status: 'இணைக்க வேண்டியது',
  },
  {
    icon: '🧠',
    title: 'Smart Memory',
    description: 'பாபு அனுமதிக்கும் முக்கிய தகவல்கள், விருப்பங்கள் மற்றும் திட்டங்களை நினைவில் வைத்தல்.',
    status: 'உருவாக்க வேண்டியது',
  },
  {
    icon: '📅',
    title: 'Personal Manager',
    description: 'தினசரி வேலைகள், திட்டங்கள், நினைவூட்டல்கள் மற்றும் நேர மேலாண்மை.',
    status: 'உருவாக்க வேண்டியது',
  },

  {
    icon: '👁️',
    title: 'Vision Intelligence',
    description: 'படங்கள், ஆவணங்கள் மற்றும் கேமரா உள்ளீடுகளைப் புரிந்துகொள்ளுதல்.',
    status: 'உருவாக்க வேண்டியது',
  },
  {
    icon: '✨',
    title: 'Creative Studio',
    description: 'படம், வீடியோ, ஆடியோ, இணையதளம் மற்றும் செயலி உருவாக்க உதவி.',
    status: 'உருவாக்க வேண்டியது',
  },
  {
    icon: '🌐',
    title: 'Research Intelligence',
    description: 'இணையத் தேடல், தகவல் ஆய்வு மற்றும் பல ஆதாரங்கள் மூலம் சரிபார்த்தல்.',
    status: 'உருவாக்க வேண்டியது',
  },
  {
    icon: '📂',
    title: 'Document Intelligence',
    description: 'PDF, கடிதங்கள், ரசீதுகள் மற்றும் ஆவணங்களை வாசித்து விளக்குதல்.',
    status: 'உருவாக்க வேண்டியது',
  },
  {
    icon: '🚨',
    title: 'Emergency Assistant',
    description: 'அவசர எச்சரிக்கை மற்றும் பாபுவின் அனுமதியுடன் உதவி தொடர்பு.',
    status: 'உருவாக்க வேண்டியது',
  },
  {
    icon: '⚙️',
    title: 'Device Control',
    description: 'Android அனுமதிகளின் அடிப்படையில் சாதன வசதிகளைக் கட்டுப்படுத்துதல்.',
    status: 'உருவாக்க வேண்டியது',
  },
];

export default function ExploreScreen() {
  const router = useRouter();
  const routes: Record<string, string> = {
    'குரல் நுண்ணறிவு': '/voice-diagnostics',
    'Smart Memory': '/memory',
    'Personal Manager': '/personal-manager',
    'Vision Intelligence': '/vision-intelligence',
    'Creative Studio': '/creative-studio',
    'Research Intelligence': '/system-tools',
    'Document Intelligence': '/system-tools',
    'Emergency Assistant': '/system-tools',
    'Device Control': '/system-tools',
  };
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <Text style={styles.title}>சிந்துின் திறன்கள்</Text>
        <Text style={styles.subtitle}>
          உங்கள் தனிப்பட்ட AI உதவியாளரின் வசதிகள்
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.banner}>
          <Text style={styles.bannerIcon}>✿</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.bannerTitle}>SINDHU EA ASSISTANT</Text>
            <Text style={styles.bannerText}>
              பாபுவின் கட்டுப்பாட்டில் இயங்கும் தனிப்பட்ட AI அமைப்பு.
            </Text>
          </View>
        </View>

        {sections.map((item, index) => (
          <Pressable style={styles.card} key={item.title} onPress={() => router.push(routes[item.title] as never)}>
            <View style={styles.iconBox}>
              <Text style={styles.icon}>{item.icon}</Text>
            </View>

            <View style={styles.details}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.description}>{item.description}</Text>
              <Text style={styles.status}>திறந்து பயன்படுத்தவும்</Text>
            </View>

            <Text style={styles.number}>
              {String(index + 1).padStart(2, '0')}
            </Text>
          </Pressable>
        ))}

        <Text style={styles.footer}>
          SINDHU EA • BUILT FOR BABU
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#F8F6FF',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 18,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#EEE9FA',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#201A3B',
  },
  subtitle: {
    fontSize: 12,
    color: '#858096',
    marginTop: 5,
  },
  content: {
    padding: 15,
    paddingBottom: 30,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 17,
    backgroundColor: '#EAE3FF',
    borderRadius: 18,
    marginBottom: 17,
  },
  bannerIcon: {
    fontSize: 40,
    color: '#7655E9',
    marginRight: 14,
  },
  bannerTitle: {
    color: '#51427D',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
  },
  bannerText: {
    color: '#655B83',
    fontSize: 12,
    lineHeight: 19,
    marginTop: 5,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 13,
    marginBottom: 11,
    borderWidth: 1,
    borderColor: '#EEE9FA',
  },
  iconBox: {
    width: 47,
    height: 47,
    borderRadius: 14,
    backgroundColor: '#F0ECFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  icon: {
    fontSize: 24,
  },
  details: {
    flex: 1,
  },
  cardTitle: {
    color: '#201A3B',
    fontSize: 14,
    fontWeight: '800',
  },
  description: {
    color: '#77738B',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 5,
  },
  status: {
    color: '#7655E9',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 7,
  },
  number: {
    color: '#C1B9DB',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 5,
  },
  footer: {
    textAlign: 'center',
    color: '#AAA3BC',
    fontSize: 10,
    letterSpacing: 2,
    marginTop: 18,
  },
});
