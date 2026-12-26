import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";
import { xasiGetMe, xasiLogin, xasiLogout, xasiRefreshSession, xasiRegister, xasiStartOAuthLogin, type XasiAccount } from "@/lib/_core/auth";

const purple = "#7655E9";

export default function AccountScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [account, setAccount] = useState<XasiAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("சர்வர் கணக்கு இணைக்கப்படவில்லை");

  const checkSession = async () => {
    try {
      const user = await xasiGetMe();
      setAccount(user);
      setStatus("Session சரிபார்ப்பு வெற்றி");
    } catch {
      setAccount(null);
      setStatus("Login தேவை");
    }
  };

  useEffect(() => {
    let active = true;
    void xasiGetMe().then(user => {
      if (active) { setAccount(user); setStatus("Session சரிபார்ப்பு வெற்றி"); }
    }).catch(() => {
      if (active) { setAccount(null); setStatus("Login தேவை"); }
    });
    return () => { active = false; };
  }, []);

  const run = async (action: "login" | "register") => {
    if (!email.trim() || password.length < 10) {
      Alert.alert("XASI", "சரியான Email மற்றும் குறைந்தது 10 எழுத்துகள் கொண்ட Password உள்ளிடவும்.");
      return;
    }
    setBusy(true);
    try {
      const result = action === "register" ? await xasiRegister(email, password) : await xasiLogin(email, password);
      setAccount(result.user);
      setStatus(action === "register" ? "புதிய கணக்கு உருவாக்கப்பட்டது" : "Login வெற்றி");
      setPassword("");
    } catch (error) {
      Alert.alert("XASI Account", error instanceof Error ? error.message : "கணக்கு செயல்பாடு தோல்வியடைந்தது");
    } finally { setBusy(false); }
  };

  const refresh = async () => {
    setBusy(true);
    try { await xasiRefreshSession(); await checkSession(); }
    catch (error) { Alert.alert("Session", error instanceof Error ? error.message : "Refresh தோல்வி"); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    setBusy(true);
    try { await xasiLogout(); setAccount(null); setStatus("Logout வெற்றி"); }
    finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.card}>
        <Text style={styles.title}>XASI Account</Text>
        <Text style={styles.status}>{status}</Text>
        {account ? (
          <>
            <Text style={styles.info}>Signed in: {account.email}</Text>
            <Pressable style={styles.button} onPress={() => void refresh()} disabled={busy}><Text style={styles.buttonText}>Session Refresh / Test</Text></Pressable>
            <Pressable style={styles.secondary} onPress={() => void checkSession()} disabled={busy}><Text style={styles.secondaryText}>Session Check</Text></Pressable>
            <Pressable style={styles.secondary} onPress={() => void logout()} disabled={busy}><Text style={styles.secondaryText}>Logout</Text></Pressable>
          </>
        ) : (
          <>
            <TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Email" value={email} onChangeText={setEmail} />
            <TextInput style={styles.input} secureTextEntry placeholder="Password (minimum 10 characters)" value={password} onChangeText={setPassword} />
            <Pressable style={styles.button} onPress={() => void run("login")} disabled={busy}><Text style={styles.buttonText}>Login</Text></Pressable>
            <Pressable style={styles.secondary} onPress={() => void run("register")} disabled={busy}><Text style={styles.secondaryText}>Create Account / Register</Text></Pressable>
            <Pressable style={styles.secondary} onPress={() => void xasiStartOAuthLogin().catch(error => Alert.alert("XASI OAuth", error instanceof Error ? error.message : "OAuth login failed"))} disabled={busy}><Text style={styles.secondaryText}>Continue with XASI OAuth</Text></Pressable>
          </>
        )}
        {busy ? <ActivityIndicator color={purple} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:"#F8F6FF",justifyContent:"center",padding:18},
  card:{backgroundColor:"#FFFFFF",padding:20,borderRadius:18,borderWidth:1,borderColor:"#EEE9FA"},
  title:{fontSize:24,fontWeight:"800",color:"#201A3B"},
  status:{fontSize:13,color:"#655B83",marginTop:8,marginBottom:18},
  info:{fontSize:15,color:"#201A3B",marginBottom:18},
  input:{borderWidth:1,borderColor:"#DDD5F4",borderRadius:12,padding:13,marginBottom:12,color:"#201A3B"},
  button:{backgroundColor:purple,padding:14,borderRadius:12,alignItems:"center",marginTop:8},
  buttonText:{color:"#FFFFFF",fontWeight:"800"},
  secondary:{padding:14,borderRadius:12,alignItems:"center",marginTop:8,borderWidth:1,borderColor:purple},
  secondaryText:{color:purple,fontWeight:"800"}
});
