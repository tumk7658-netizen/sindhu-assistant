import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  bluetoothAvailable, getBluetoothState, getPairedBluetoothDevices,
  startBluetoothDiscovery, stopBluetoothDiscovery, pairBluetoothDevice,
  startBleDiscovery, stopBleDiscovery, connectBleDevice, disconnectBleDevice,
  onBluetoothEvent,
} from "@/lib/sindhu/chapter20/android-bluetooth";
import {
  clearHomeAssistantConnection, executeHomeAssistantCapability,
  getHomeAssistantConnectionStatus, getHomeAssistantStates,
  saveHomeAssistantConnection, type HomeAssistantState,
} from "@/lib/sindhu/chapter20/home-assistant-client";
import {
  listRegisteredDevices, recordPairedBluetoothDevice, removeHomeAssistantDevices,
  setDeviceControlConsent, syncHomeAssistantEntities, type StoredDeviceRecord,
} from "@/lib/sindhu/chapter20/device-registry-store";

type FoundDevice = { address: string; name: string | null; bondState: number; type: number; rssi?: number };
const BOND_BONDED = 12;

export default function DevicesScreen() {
  const [bluetoothState, setBluetoothState] = useState("சரிபார்க்கப்படுகிறது");
  const [found, setFound] = useState<FoundDevice[]>([]);
  const [paired, setPaired] = useState<FoundDevice[]>([]);
  const [connectedAddress, setConnectedAddress] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [haEndpoint, setHaEndpoint] = useState("http://homeassistant.local:8123");
  const [haToken, setHaToken] = useState("");
  const [haConnected, setHaConnected] = useState(false);
  const [entities, setEntities] = useState<HomeAssistantState[]>([]);
  const [registry, setRegistry] = useState<StoredDeviceRecord[]>([]);
  const [busy, setBusy] = useState(false);

  const refreshPaired = useCallback(async () => {
    try {
      const list = await getPairedBluetoothDevices();
      setPaired(list);
      for (const device of list) await recordPairedBluetoothDevice(device);
      setRegistry(await listRegisteredDevices());
    } catch (error) {
      setBluetoothState(error instanceof Error ? error.message : "Bluetooth கிடைக்கவில்லை");
    }
  }, []);

  const refreshHomeAssistant = useCallback(async () => {
    const states = await getHomeAssistantStates();
    setEntities(states);
    await syncHomeAssistantEntities(states);
    setRegistry(await listRegisteredDevices());
  }, []);

  useEffect(() => {
    let active = true;
    void getBluetoothState().then(state => { if (active) setBluetoothState(state); }).catch(() => { if (active) setBluetoothState("கிடைக்கவில்லை"); });
    void getHomeAssistantConnectionStatus().then(status => {
      if (!active) return;
      setHaConnected(status.configured);
      if (status.endpoint) setHaEndpoint(status.endpoint);
      if (status.configured) void refreshHomeAssistant().catch(() => setHaConnected(false));
    });
    const subscriptions = [
      onBluetoothEvent("onClassicDeviceFound", (device: FoundDevice) => setFound(current => current.some(item => item.address === device.address) ? current : [...current, device])),
      onBluetoothEvent("onBleDeviceFound", (device: FoundDevice) => setFound(current => {
        const index = current.findIndex(item => item.address === device.address);
        if (index < 0) return [...current, device];
        const next = [...current]; next[index] = { ...next[index], ...device }; return next;
      })),
      onBluetoothEvent("onBondStateChanged", (device: FoundDevice) => {
        if (device.bondState === BOND_BONDED) {
          void recordPairedBluetoothDevice(device).then(refreshPaired);
        }
      }),
      onBluetoothEvent("onBleConnectionState", (event: {address:string;state:string}) => {
        setConnectedAddress(event.state === "connected" ? event.address : "");
      }),
      onBluetoothEvent("onBleServicesDiscovered", (event: {services:Array<{uuid:string}>}) => setServices(event.services.map(service => service.uuid))),
      onBluetoothEvent("onBleScanError", (event: {code:number}) => Alert.alert("BLE", "Scan error: " + event.code)),
    ];
    return () => { active = false; subscriptions.forEach(subscription => subscription.remove()); void Promise.allSettled([stopBluetoothDiscovery(), stopBleDiscovery()]); };
  }, [refreshPaired, refreshHomeAssistant]);

  const startScan = async () => {
    setBusy(true); setFound([]);
    try {
      await startBluetoothDiscovery();
      await startBleDiscovery();
    } catch (error) {
      Alert.alert("Bluetooth", error instanceof Error ? error.message : "தேட முடியவில்லை");
    } finally { setBusy(false); }
  };
  const stopScan = async () => {
    await Promise.allSettled([stopBluetoothDiscovery(), stopBleDiscovery()]);
  };
  const pair = async (device: FoundDevice) => {
    try {
      const ok = await pairBluetoothDevice(device.address);
      if (ok) Alert.alert("Bluetooth", "Android pairing கோரிக்கை அனுப்பப்பட்டது. System pairing dialog-ஐ முடிக்கவும்.");
      await refreshPaired();
    } catch (error) { Alert.alert("Pairing", error instanceof Error ? error.message : "Pairing தோல்வி"); }
  };
  const connectHa = async () => {
    setBusy(true);
    try {
      await saveHomeAssistantConnection(haEndpoint, haToken);
      setHaToken("");
      await refreshHomeAssistant();
      setHaConnected(true);
      Alert.alert("Home Assistant", "Local API இணைப்பு சரிபார்க்கப்பட்டது.");
    } catch (error) {
      setHaConnected(false);
      Alert.alert("Home Assistant", error instanceof Error ? error.message : "இணைப்பு தோல்வி");
    } finally { setBusy(false); }
  };
  const grant = async (entityId: string, enabled: boolean) => {
    try {
      await setDeviceControlConsent(entityId, enabled);
      setRegistry(await listRegisteredDevices());
    } catch (error) { Alert.alert("Device Registry", error instanceof Error ? error.message : "பிழை"); }
  };
  const control = async (entity: HomeAssistantState, capability: "home.tv.power" | "home.ac.power" | "home.light.power" | "home.switch.power" | "home.fan.power" | "media.play" | "media.pause", parameters: Record<string,string|number|boolean>) => {
    try {
      await executeHomeAssistantCapability(entity.entity_id, capability, parameters);
      await refreshHomeAssistant();
    } catch (error) { Alert.alert("Smart Home", error instanceof Error ? error.message : "கட்டளை தோல்வி"); }
  };
  const consented = (entityId: string) => registry.find(item => item.descriptor.id === entityId)?.descriptor.userConsented === true;

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>XASI Device Hub</Text>
        <Text style={styles.subtitle}>Bluetooth · Bike/Car accessories · Smart Home · Matter via Home Assistant</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>Android Bluetooth Transport</Text>
          <Text style={styles.note}>Adapter: {bluetoothState} · {bluetoothAvailable ? "Native Android module" : "Android module unavailable"}</Text>
          <View style={styles.actions}>
            <Pressable style={styles.primary} onPress={() => void startScan()}><Text style={styles.primaryText}>சாதனங்களைத் தேடு</Text></Pressable>
            <Pressable style={styles.secondary} onPress={() => void stopScan()}><Text style={styles.secondaryText}>நிறுத்து</Text></Pressable>
          </View>
          <Text style={styles.section}>கண்டறியப்பட்ட சாதனங்கள்</Text>
          {found.map(device => (
            <View key={device.address} style={styles.device}>
              <View style={{flex:1}}>
                <Text style={styles.deviceName}>{device.name || "பெயரில்லா Bluetooth சாதனம்"}</Text>
                <Text style={styles.note}>{device.address} · RSSI {device.rssi ?? "—"} · {device.type === 2 ? "BLE" : device.type === 1 ? "Classic" : "Dual/Unknown"}</Text>
              </View>
              <Pressable style={styles.smallButton} onPress={() => void pair(device)}><Text style={styles.smallText}>Pair</Text></Pressable>
              {(device.type === 2 || device.type === 3) ? <Pressable style={styles.smallButton} onPress={() => void connectBleDevice(device.address)}><Text style={styles.smallText}>GATT</Text></Pressable> : null}
            </View>
          ))}
          <View style={styles.sectionRow}><Text style={styles.section}>Pair செய்யப்பட்டவை</Text><Pressable onPress={() => void refreshPaired()}><Text style={styles.link}>Refresh</Text></Pressable></View>
          {paired.map(device => (
            <View key={device.address} style={styles.device}>
              <View style={{flex:1}}>
                <Text style={styles.deviceName}>{device.name || "Bluetooth device"}</Text>
                <Text style={styles.note}>{device.address} · Paired</Text>
              </View>
              <Text style={styles.pairedLabel}>SYSTEM PAIRED</Text>
            </View>
          ))}
          {connectedAddress ? <View style={styles.notice}>
            <Text style={styles.deviceName}>BLE இணைப்பு: {connectedAddress}</Text>
            <Text style={styles.note}>GATT Services: {services.join(", ") || "சேவைகள் கண்டறியப்படுகின்றன"}</Text>
            <Pressable onPress={() => void disconnectBleDevice()}><Text style={styles.link}>Disconnect</Text></Pressable>
          </View> : null}
          <Text style={styles.note}>Bluetooth pairing மற்றும் BLE GATT service discovery செயல்படும். சாதனத்தின் documented profile உறுதி செய்யப்படாத வரை arbitrary write commands அனுப்பப்படாது. Calls/media audio-வை Android system profile வழியாகவே கையாள வேண்டும்.</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Home Assistant + Matter</Text>
          <Text style={styles.note}>உங்கள் வீட்டிலுள்ள Home Assistant local address மற்றும் Long-Lived Access Token மட்டும் உள்ளிடுங்கள். Token Android SecureStore-ல் சேமிக்கப்படும்; GitHub-க்கு அனுப்பப்படாது.</Text>
          <TextInput value={haEndpoint} onChangeText={setHaEndpoint} autoCapitalize="none" placeholder="http://homeassistant.local:8123" style={styles.input}/>
          <TextInput value={haToken} onChangeText={setHaToken} autoCapitalize="none" secureTextEntry placeholder={haConnected ? "Token சேமிக்கப்பட்டுள்ளது" : "Home Assistant access token"} style={styles.input}/>
          <View style={styles.actions}>
            <Pressable style={styles.primary} onPress={() => void connectHa()} disabled={busy}><Text style={styles.primaryText}>{busy ? "சரிபார்க்கிறது…" : "Local இணைப்பைச் சேமி"}</Text></Pressable>
            <Pressable style={styles.secondary} onPress={() => void refreshHomeAssistant().catch(error => Alert.alert("HA", String(error)))}><Text style={styles.secondaryText}>Refresh</Text></Pressable>
          </View>
          {haConnected ? <Text style={styles.good}>Home Assistant API இணைக்கப்பட்டுள்ளது · {entities.length} entities</Text> : <Text style={styles.note}>இன்னும் இணைக்கப்படவில்லை</Text>}
          {entities.filter(entity => ["media_player","climate","light","switch","fan"].includes(entity.entity_id.split(".")[0])).map(entity => {
            const allowed = consented(entity.entity_id);
            const domain = entity.entity_id.split(".")[0];
            const isTv = domain === "media_player" && /tv|television/i.test(String(entity.attributes.friendly_name ?? ""));
            const capability = domain === "climate" ? "home.ac.power" : domain === "light" ? "home.light.power" : domain === "switch" ? "home.switch.power" : domain === "fan" ? "home.fan.power" : isTv ? "home.tv.power" : "media.play";
            return <View key={entity.entity_id} style={styles.entity}>
              <View style={{flex:1}}>
                <Text style={styles.deviceName}>{String(entity.attributes.friendly_name ?? entity.entity_id)}</Text>
                <Text style={styles.note}>{entity.entity_id} · {entity.state}</Text>
              </View>
              <Pressable style={allowed ? styles.secondary : styles.smallButton} onPress={() => void grant(entity.entity_id, !allowed)}>
                <Text style={allowed ? styles.secondaryText : styles.smallText}>{allowed ? "அனுமதி நீக்கு" : "கட்டுப்பாட்டை அனுமதி"}</Text>
              </Pressable>
              {allowed ? <View style={styles.actions}>
                {domain === "media_player" && !isTv ? <>
                  <Pressable style={styles.smallButton} onPress={() => void control(entity, "media.play", {})}><Text style={styles.smallText}>PLAY</Text></Pressable>
                  <Pressable style={styles.smallButton} onPress={() => void control(entity, "media.pause", {})}><Text style={styles.smallText}>PAUSE</Text></Pressable>
                </> : <>
                  <Pressable style={styles.smallButton} onPress={() => void control(entity, capability as any, {power:"on"})}><Text style={styles.smallText}>ON</Text></Pressable>
                  <Pressable style={styles.smallButton} onPress={() => void control(entity, capability as any, {power:"off"})}><Text style={styles.smallText}>OFF</Text></Pressable>
                </>}
              </View> : null}
            </View>;
          })}
          <Text style={styles.note}>Matter சாதனங்களை முதலில் Home Assistant-ன் Matter integration/Matter Server-ல் commission செய்ய வேண்டும். XASI இங்கே அதன் local entity API-ஐ மட்டுமே பயன்படுத்துகிறது; Home Assistant Cloud தேவையில்லை.</Text>
          {haConnected ? <Pressable onPress={() => void clearHomeAssistantConnection().then(removeHomeAssistantDevices).then(async () => {setHaConnected(false);setEntities([]);setRegistry(await listRegisteredDevices());})}><Text style={styles.link}>Home Assistant இணைப்பை நீக்கு</Text></Pressable> : null}
        </View>
        <Text style={styles.footer}>PAIRING REQUIRES USER CONSENT · ₹0 LOCAL-FIRST</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page:{flex:1,backgroundColor:"#F8F6FF"},content:{padding:16,paddingBottom:32},
  title:{fontSize:24,fontWeight:"800",color:"#201A3B"},subtitle:{fontSize:11,color:"#77738B",marginTop:4,marginBottom:16},
  card:{backgroundColor:"#FFFFFF",borderRadius:16,padding:15,marginBottom:14,borderWidth:1,borderColor:"#EEE9FA"},
  heading:{fontSize:17,fontWeight:"800",color:"#51427D",marginBottom:8},section:{fontSize:13,fontWeight:"800",color:"#30294B",marginTop:14,marginBottom:5},
  note:{fontSize:11,color:"#817B94",lineHeight:17,marginTop:5},actions:{flexDirection:"row",gap:8,flexWrap:"wrap",marginTop:12,marginBottom:4},
  primary:{backgroundColor:"#7655E9",paddingHorizontal:14,paddingVertical:10,borderRadius:10},primaryText:{color:"#FFFFFF",fontWeight:"800",fontSize:12},
  secondary:{backgroundColor:"#EEE8FF",paddingHorizontal:12,paddingVertical:9,borderRadius:10},secondaryText:{color:"#51427D",fontWeight:"700",fontSize:11},
  smallButton:{backgroundColor:"#7655E9",paddingHorizontal:10,paddingVertical:7,borderRadius:8,alignSelf:"center"},smallText:{color:"#FFFFFF",fontSize:10,fontWeight:"800"},
  device:{flexDirection:"row",alignItems:"center",gap:8,paddingVertical:9,borderBottomWidth:1,borderBottomColor:"#F0EDF7"},deviceName:{fontSize:12,fontWeight:"700",color:"#30294B"},
  pairedLabel:{fontSize:9,color:"#398C69",fontWeight:"800"},notice:{padding:10,backgroundColor:"#F0ECFF",borderRadius:10,marginTop:8},
  input:{backgroundColor:"#F8F6FF",borderWidth:1,borderColor:"#E5DFF5",borderRadius:10,padding:11,color:"#201A3B",fontSize:12,marginTop:9},
  good:{fontSize:11,color:"#23845D",fontWeight:"800",marginTop:8},entity:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:"#F0EDF7"},
  link:{fontSize:11,color:"#7655E9",fontWeight:"800",marginTop:10},footer:{textAlign:"center",fontSize:9,color:"#AAA3BC",letterSpacing:1.5,marginTop:8},
});
