import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  createSindhuNote,
  deleteSindhuNote,
  listSindhuMemoryBackups,
  listSindhuNotes,
  retrieveSindhuNotes,
  restoreSindhuMemoryBackup,
  updateSindhuNote,
  exportSindhuMemoryToAndroidFolder,
  getSindhuMemoryFileStatus,
  type SindhuMemoryBackup,
  type SindhuNote,
} from "@/lib/sindhu/notes-storage";

export default function MemoryScreen() {
  const [notes, setNotes] = useState<SindhuNote[]>([]);
  const [backups, setBackups] = useState<SindhuMemoryBackup[]>([]);
  const [query, setQuery] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("நினைவகத்தைச் சரிபார்க்கிறது…");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [storedNotes, storedBackups, fileStatus] = await Promise.all([
        listSindhuNotes(),
        listSindhuMemoryBackups(),
        getSindhuMemoryFileStatus(),
      ]);
      setNotes(storedNotes);
      setBackups(storedBackups);
      setStatus(`JSON: ${fileStatus.exists ? "சரிபார்க்கப்பட்டது" : "இன்னும் உருவாக்கப்படவில்லை"} • ${Math.ceil(fileStatus.size / 1024)} KB • ${storedNotes.length} நினைவுகள் • ${fileStatus.backupCount} Backup`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "நினைவகத்தைப் படிக்க முடியவில்லை.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(() => load()); }, [load]);

  const visibleNotes = useMemo(() => {
    if (!query.trim()) return notes;
    const q = query.trim().toLocaleLowerCase();
    return notes.filter((note) =>
      note.title.toLocaleLowerCase().includes(q) ||
      note.content.toLocaleLowerCase().includes(q),
    );
  }, [notes, query]);

  const resetEditor = () => {
    setEditingId(null);
    setTitle("");
    setBody("");
  };

  const save = async () => {
    if (!title.trim() || !body.trim()) {
      Alert.alert("Smart Memory", "தலைப்பையும் நினைவக விவரத்தையும் நிரப்பவும்.");
      return;
    }
    setBusy(true);
    try {
      if (editingId) await updateSindhuNote(editingId, body, title);
      else await createSindhuNote(title, body);
      resetEditor();
      await load();
      Alert.alert("Smart Memory", editingId ? "நினைவு திருத்தப்பட்டது." : "நினைவு சேமிக்கப்பட்டது. பழைய கோப்புக்கு Backup உருவாக்கப்பட்டது.");
    } catch (error) {
      Alert.alert("சேமிக்க முடியவில்லை", error instanceof Error ? error.message : "தெரியாத பிழை.");
    } finally {
      setBusy(false);
    }
  };

  const edit = (note: SindhuNote) => {
    setEditingId(note.id);
    setTitle(note.title);
    setBody(note.content);
  };

  const remove = (note: SindhuNote) => {
    Alert.alert("நினைவை நீக்கவா?", `“${note.title}” நீக்கப்படும். அதற்கு முன் தற்போதைய JSON Backup பாதுகாக்கப்படும்.`, [
      { text: "ரத்து", style: "cancel" },
      {
        text: "நீக்கு",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          try {
            await deleteSindhuNote(note.id);
            if (editingId === note.id) resetEditor();
            await load();
          } catch (error) {
            Alert.alert("நீக்க முடியவில்லை", error instanceof Error ? error.message : "தெரியாத பிழை.");
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const exportMemory = async () => {
    setBusy(true);
    try {
      const uri = await exportSindhuMemoryToAndroidFolder();
      if (uri) Alert.alert("Export முடிந்தது", "முழு நினைவகமும் JSON கோப்பாக நீங்கள் தேர்ந்தெடுத்த Android கோப்புறையில் சேமிக்கப்பட்டது.");
      else Alert.alert("Export ரத்து", "கோப்புறை அனுமதி வழங்கப்படவில்லை.");
    } catch (error) {
      Alert.alert("Export தோல்வி", error instanceof Error ? error.message : "JSON export செய்ய முடியவில்லை.");
    } finally {
      setBusy(false);
    }
  };

  const restore = (backup: SindhuMemoryBackup) => {
    Alert.alert("Backup மீட்டமைக்கவா?", "தற்போதைய நினைவுகளுக்கு முதலில் புதிய Backup உருவாக்கப்படும். தேர்ந்தெடுத்த Backup பின்னர் மீட்டமைக்கப்படும்.", [
      { text: "ரத்து", style: "cancel" },
      {
        text: "மீட்டமை",
        onPress: async () => {
          setBusy(true);
          try {
            const count = await restoreSindhuMemoryBackup(backup.uri);
            await load();
            Alert.alert("மீட்டமைப்பு முடிந்தது", `${count} நினைவுகள் மீட்டமைக்கப்பட்டன.`);
          } catch (error) {
            Alert.alert("மீட்டமைக்க முடியவில்லை", error instanceof Error ? error.message : "Backup கோப்பைப் படிக்க முடியவில்லை.");
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const search = async () => {
    if (!query.trim()) return load();
    setBusy(true);
    try {
      const matches = await retrieveSindhuNotes(query, 10);
      setNotes(matches);
      setStatus(`தேடலில் ${matches.length} பொருத்தமான நினைவுகள் கிடைத்தன.`);
    } catch (error) {
      Alert.alert("தேடல் தோல்வி", error instanceof Error ? error.message : "நினைவகத்தைத் தேட முடியவில்லை.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Smart Memory</Text>
      <Text style={styles.subtitle}>சேமிப்பு • திருத்தம் • தேடல் • Backup • JSON Export</Text>

      <View style={styles.statusCard}>
        <Text style={styles.statusTitle}>சாதன நினைவக நிலை</Text>
        <Text style={styles.statusText}>{status}</Text>
        <Text style={styles.small}>ஒவ்வொரு மாற்றத்துக்கும் முன் முந்தைய JSON கோப்பு தனி Backup ஆகச் சேமிக்கப்படும். கோப்பு பழுதடைந்தால் கிடைக்கும் சரியான Backup தானாக மீட்டமைக்கப்படும்.</Text>
        <Pressable style={styles.secondaryButton} onPress={() => void load()}><Text style={styles.secondaryText}>நிலையைப் புதுப்பி</Text></Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{editingId ? "நினைவைத் திருத்து" : "புதிய நினைவைச் சேமி"}</Text>
        <TextInput value={title} onChangeText={setTitle} placeholder="தலைப்பு" placeholderTextColor="#8B849F" style={styles.input} />
        <TextInput value={body} onChangeText={setBody} placeholder="நினைவில் வைக்க வேண்டிய முழு விவரம்" placeholderTextColor="#8B849F" style={[styles.input, styles.multiline]} multiline textAlignVertical="top" />
        <View style={styles.actions}>
          <Pressable disabled={busy} onPress={() => void save()} style={styles.primaryButton}><Text style={styles.primaryText}>{busy ? "செயல்படுகிறது…" : editingId ? "மாற்றத்தைச் சேமி" : "நினைவைச் சேமி"}</Text></Pressable>
          {editingId ? <Pressable onPress={resetEditor} style={styles.secondaryButton}><Text style={styles.secondaryText}>ரத்து</Text></Pressable> : null}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>நினைவக Retrieval</Text>
        <TextInput value={query} onChangeText={setQuery} placeholder="தலைப்பு அல்லது நினைவு விவரம் தேடு" placeholderTextColor="#8B849F" style={styles.input} onSubmitEditing={() => void search()} />
        <Pressable disabled={busy} onPress={() => void search()} style={styles.secondaryButton}><Text style={styles.secondaryText}>தேடு</Text></Pressable>
        <Text style={styles.small}>தேடல் தலைப்புக்கு அதிக முன்னுரிமை தரும்; உள்ளடக்கத்திலும் பொருத்தம் தேடும்.</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.headingRow}>
          <Text style={styles.sectionTitle}>சேமிக்கப்பட்ட நினைவுகள் ({visibleNotes.length})</Text>
          {loading ? <ActivityIndicator color="#7655E9" /> : null}
        </View>
        {visibleNotes.length ? visibleNotes.map((note) => (
          <View key={note.id} style={styles.noteCard}>
            <Text style={styles.noteTitle}>{note.title}</Text>
            <Text style={styles.noteBody}>{note.content}</Text>
            <Text style={styles.noteMeta}>ID: {note.id} • புதுப்பிப்பு: {new Date(note.updatedAt).toLocaleString()}</Text>
            <View style={styles.actions}>
              <Pressable onPress={() => edit(note)} style={styles.secondaryButton}><Text style={styles.secondaryText}>திருத்து</Text></Pressable>
              <Pressable onPress={() => remove(note)} style={styles.deleteButton}><Text style={styles.deleteText}>நீக்கு</Text></Pressable>
            </View>
          </View>
        )) : <Text style={styles.empty}>சேமிக்கப்பட்ட நினைவுகள் இல்லை அல்லது தேடலில் பொருத்தம் இல்லை.</Text>}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>JSON Export</Text>
        <Text style={styles.small}>முழு நினைவுகளையும் JSON கோப்பாக Android-ல் நீங்கள் தேர்ந்தெடுக்கும் கோப்புறைக்கு Export செய்யும்.</Text>
        <Pressable disabled={busy} onPress={() => void exportMemory()} style={styles.primaryButton}><Text style={styles.primaryText}>முழு நினைவகத்தை JSON ஆக Export செய்</Text></Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>தானியங்கி Backup / Restore ({backups.length})</Text>
        {backups.length ? backups.map((backup) => (
          <View key={backup.uri} style={styles.backupRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.backupName}>{backup.name}</Text>
              <Text style={styles.noteMeta}>{Math.round(backup.size / 1024)} KB • {backup.modifiedAt ? new Date(backup.modifiedAt * 1000).toLocaleString() : "நேரம் தெரியவில்லை"}</Text>
            </View>
            <Pressable onPress={() => restore(backup)} style={styles.secondaryButton}><Text style={styles.secondaryText}>மீட்டமை</Text></Pressable>
          </View>
        )) : <Text style={styles.empty}>முதல் மாற்றத்திற்குப் பிறகு பழைய JSON-க்கு Backup உருவாகும்.</Text>}
      </View>
      <Text style={styles.footer}>SINDHU EA • PRIVATE LOCAL MEMORY</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8F6FF" },
  content: { padding: 16, paddingBottom: 36 },
  title: { fontSize: 25, fontWeight: "800", color: "#201A3B" },
  subtitle: { fontSize: 12, color: "#77738B", marginTop: 5, marginBottom: 16 },
  card: { backgroundColor: "#FFFFFF", borderRadius: 17, padding: 15, marginBottom: 14, borderWidth: 1, borderColor: "#EEE9FA" },
  statusCard: { backgroundColor: "#EAE3FF", borderRadius: 17, padding: 15, marginBottom: 14 },
  statusTitle: { fontSize: 15, fontWeight: "800", color: "#51427D" },
  statusText: { fontSize: 13, color: "#30294B", marginTop: 7 },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#51427D", marginBottom: 11, flex: 1 },
  input: { borderWidth: 1, borderColor: "#E4DDF5", borderRadius: 11, padding: 12, color: "#201A3B", backgroundColor: "#FFFFFF", marginBottom: 10, fontSize: 14 },
  multiline: { minHeight: 110 },
  actions: { flexDirection: "row", gap: 9, flexWrap: "wrap", marginTop: 5 },
  primaryButton: { backgroundColor: "#7655E9", borderRadius: 11, paddingVertical: 11, paddingHorizontal: 14, alignItems: "center", marginTop: 8 },
  primaryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 12 },
  secondaryButton: { backgroundColor: "#F0ECFF", borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, alignSelf: "flex-start", marginTop: 8 },
  secondaryText: { color: "#51427D", fontWeight: "800", fontSize: 12 },
  deleteButton: { backgroundColor: "#FCECEC", borderRadius: 10, paddingVertical: 9, paddingHorizontal: 12, alignSelf: "flex-start", marginTop: 8 },
  deleteText: { color: "#A52D35", fontWeight: "800", fontSize: 12 },
  small: { fontSize: 11, color: "#77738B", lineHeight: 17, marginTop: 6 },
  headingRow: { flexDirection: "row", alignItems: "center" },
  noteCard: { borderTopWidth: 1, borderTopColor: "#F0EDF7", paddingTop: 12, marginTop: 10 },
  noteTitle: { fontSize: 14, fontWeight: "800", color: "#201A3B" },
  noteBody: { fontSize: 13, color: "#514B66", lineHeight: 20, marginTop: 6 },
  noteMeta: { fontSize: 10, color: "#8A849B", marginTop: 7 },
  backupRow: { borderTopWidth: 1, borderTopColor: "#F0EDF7", paddingTop: 10, marginTop: 8, flexDirection: "row", alignItems: "center", gap: 10 },
  backupName: { fontSize: 11, fontWeight: "700", color: "#30294B" },
  empty: { color: "#8A849B", fontSize: 12, paddingVertical: 10 },
  footer: { textAlign: "center", color: "#AAA3BC", fontSize: 10, letterSpacing: 1.5, marginTop: 8 },
});
