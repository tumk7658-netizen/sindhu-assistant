import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, Map } from "@maplibre/maplibre-react-native";

const OPENFREEMAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

export default function MapScreen() {
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState(false);
  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.map}>
        <Map mapStyle={OPENFREEMAP_STYLE} attribution logo compass scaleBar
          preferredFramesPerSecond={30}
          onDidFinishLoadingMap={() => setMapReady(true)}
          onDidFailLoadingMap={() => setMapError(true)}>
          <Camera initialViewState={{ center: [78.1198, 9.9252], zoom: 12, pitch: 52, bearing: 0 }} />
        </Map>
        {!mapReady && !mapError ? <View style={styles.status}><ActivityIndicator color="#7655E9" /><Text style={styles.statusText}>மதுரை 3D வரைபடம் ஏற்றப்படுகிறது…</Text></View> : null}
        {mapError ? <View style={styles.error}><Text style={styles.errorText}>வரைபடத்தை ஏற்ற முடியவில்லை. இணைய இணைப்பைச் சரிபார்க்கவும்.</Text></View> : null}
      </View>
      <View style={styles.footer}>
        <Text style={styles.footerTitle}>XASI ROAD MAP</Text>
        <Text style={styles.footerText}>MapLibre Native · OpenFreeMap · OpenStreetMap</Text>
        <Text style={styles.footerText}>3D கட்டிடக் காட்சி வரைபடத் தரவு கிடைக்கும் இடங்களில் மட்டுமே.</Text>
      </View>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F8F6FF" }, map: { flex: 1 },
  status: { position: "absolute", top: 18, alignSelf: "center", backgroundColor: "#FFFFFF", borderRadius: 14, padding: 12, flexDirection: "row", alignItems: "center", gap: 9 },
  statusText: { color: "#30294B", fontSize: 12, fontWeight: "700" },
  error: { position: "absolute", top: 16, left: 16, right: 16, padding: 12, borderRadius: 12, backgroundColor: "#FFFFFF" },
  errorText: { color: "#9B2C2C", fontSize: 12 },
  footer: { backgroundColor: "#FFFFFF", padding: 12, borderTopWidth: 1, borderTopColor: "#EEE9FA" },
  footerTitle: { color: "#201A3B", fontWeight: "800", fontSize: 12, letterSpacing: 1 },
  footerText: { color: "#77738B", fontSize: 10, marginTop: 3 },
});
