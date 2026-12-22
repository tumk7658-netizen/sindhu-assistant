import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";
import { xasiGetMe, xasiLogin, xasiLogout, xasiRegister, type XasiAccount } from "@/lib/_core/auth";

const purple = "#7655E9";

export default function AccountScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [account, setAccount] = useState<XasiAccount | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("உங்கள் XASI கணக்கில் உள்நுழையவும்.");

  const checkSession = async () => {
    try {
      const user = await xasiGetMe();
      setAccount(user);
      setStatus("உள்நுழைவு செயலில் உள்ளது");
    } catch {
      setAccount(null);
      setStatus("இன்னும் உள்நுழையவில்லை");
    }
  };

  useEffect(() => { void checkSession(); }, []);

  const submit = async (mode: "login" | "register") => {
    if (!email.trim() || password.length < 10) {
      Alert.alert("XASI", "சரியான Email மற்றும் குறைந்தது 10 எழுத்துகள் கொண்ட Password உள்ளிடவும்.");
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const result = mode === "login"
        ? await xasiLogin(email, password)
        : await xasiRegister(email, password);
      setAccount(result.user);
      setPassword("");
      setStatus(mode === "login" ? "Login வெற்றி" : "கணக்கு உருவாக்கப்பட்டது");
    } catch (error) {
      Alert.alert("XASI Login", error instanceof Error ? error.message : "உள்நுழைய முடியவில்லை. மீண்டும் முயற்சிக்கவும்.");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await xasiLogout();
      setAccount(null);
      setStatus("வெளியேறிவிட்டீர்கள்");
    } catch (error) {
      Alert.alert("XASI", error instanceof Error ? error.message : "Logout தோல்வி");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.card}>
        <Text style={styles.title}>XASI கணக்கு</Text>
        <Text style={styles.status}>{status}</Text>
        {account ? (
          <>
            <Text style={styles.label}>உள்நுழைந்த கணக்கு</Text>
            <Text style={styles.email}>{account.email}</Text>
            <Pressable accessibilityRole="button" style={styles.button} onPress={() => void checkSession()} disabled={busy}>
              <Text style={styles.buttonText}>Session சரிபார்</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={styles.outline} onPress={() => void logout()} disabled={busy}>
              <Text style={styles.outlineText}>Logout</Text>
            </Pressable>
          </>
        ) : (
          <>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="Email முகவரி"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              accessibilityLabel="Email முகவரி"
            />
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Password (குறைந்தது 10 எழுத்துகள்)"
              secureTextEntry
              autoCapitalize="none"
              editable={!busy}
              accessibilityLabel="Password"
            />
            <Pressable accessibilityRole="button" style={[styles.button, busy && styles.disabled]} onPress={() => void submit("login")} disabled={busy}>
              <Text style={styles.buttonText}>{busy ? "சரிபார்க்கிறது..." : "Login"}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" style={[styles.outline, busy && styles.disabled]} onPress={() => void submit("register")} disabled={busy}>
              <Text style={styles.outlineText}>புதிய கணக்கு உருவாக்கு</Text>
            </Pressable>
            <Text style={styles.hint}>Password 10 முதல் 128 எழுத்துகள் வரை இருக்க வேண்டும்.</Text>
          </>
        )}
        {busy ? <ActivityIndicator color={purple} style={{ marginTop: 14 }} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8F6FF", justifyContent: "center", padding: 18 },
  card: { backgroundColor: "#FFFFFF", padding: 20, borderRadius: 18, borderWidth: 1, borderColor: "#EEE9FA" },
  title: { fontSize: 24, fontWeight: "800", color: "#201A3B" },
  status: { fontSize: 13, color: "#655B83", marginTop: 8, marginBottom: 18 },
  label: { color: "#655B83", fontSize: 13 },
  email: { color: "#201A3B", fontSize: 16, fontWeight: "700", marginTop: 6, marginBottom: 12 },
  input: { borderWidth: 1, borderColor: "#DDD5F4", borderRadius: 12, padding: 13, marginBottom: 12, color: "#201A3B" },
  button: { backgroundColor: purple, padding: 14, borderRadius: 12, alignItems: "center", marginTop: 8 },
  buttonText: { color: "#FFFFFF", fontWeight: "800" },
  outline: { padding: 14, borderRadius: 12, alignItems: "center", marginTop: 10, borderWidth: 1, borderColor: purple },
  outlineText: { color: purple, fontWeight: "800" },
  hint: { color: "#858096", fontSize: 12, marginTop: 14 },
  disabled: { opacity: 0.55 },
});
