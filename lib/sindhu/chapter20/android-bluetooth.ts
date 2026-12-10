import { NativeEventEmitter, NativeModules, PermissionsAndroid, Platform } from "react-native";

type BluetoothDevice = { address: string; name: string | null; bondState: number; type: number; rssi?: number };
type BluetoothNative = {
  getAdapterState(): Promise<"on" | "off" | "unavailable">;
  getBondedDevices(): Promise<BluetoothDevice[]>;
  startClassicDiscovery(): Promise<boolean>;
  stopClassicDiscovery(): Promise<boolean>;
  pairDevice(address: string): Promise<boolean>;
  startBleScan(): Promise<boolean>;
  stopBleScan(): Promise<boolean>;
  connectBle(address: string): Promise<boolean>;
  disconnectBle(): Promise<boolean>;
};
const native = NativeModules.SindhuBluetoothModule as BluetoothNative | undefined;
const emitter = native ? new NativeEventEmitter(NativeModules.SindhuBluetoothModule) : null;

export async function requestBluetoothPermissions(): Promise<boolean> {
  if (Platform.OS !== "android" || !native) return false;
  if (Number(Platform.Version) >= 31) {
    const result = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    return result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED
      && result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED;
  }
  return (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION)) === PermissionsAndroid.RESULTS.GRANTED;
}
function requireNative(): BluetoothNative {
  if (Platform.OS !== "android" || !native) throw new Error("Android Bluetooth native module is unavailable.");
  return native;
}
export const bluetoothAvailable = Platform.OS === "android" && Boolean(native);
export async function getBluetoothState() { return requireNative().getAdapterState(); }
export async function getPairedBluetoothDevices() {
  if (!(await requestBluetoothPermissions())) throw new Error("Nearby devices permission was not granted.");
  return requireNative().getBondedDevices();
}
export async function startBluetoothDiscovery() {
  if (!(await requestBluetoothPermissions())) throw new Error("Nearby devices permission was not granted.");
  return requireNative().startClassicDiscovery();
}
export async function stopBluetoothDiscovery() { return requireNative().stopClassicDiscovery(); }
export async function pairBluetoothDevice(address: string) {
  if (!(await requestBluetoothPermissions())) throw new Error("Nearby devices permission was not granted.");
  return requireNative().pairDevice(address);
}
export async function startBleDiscovery() {
  if (!(await requestBluetoothPermissions())) throw new Error("Nearby devices permission was not granted.");
  return requireNative().startBleScan();
}
export async function stopBleDiscovery() { return requireNative().stopBleScan(); }
export async function connectBleDevice(address: string) {
  if (!(await requestBluetoothPermissions())) throw new Error("Nearby devices permission was not granted.");
  return requireNative().connectBle(address);
}
export async function disconnectBleDevice() { return requireNative().disconnectBle(); }
export function onBluetoothEvent(
  event: "onClassicDeviceFound" | "onClassicScanFinished" | "onBondStateChanged" | "onBleDeviceFound" | "onBleScanError" | "onBleConnectionState" | "onBleServicesDiscovered",
  callback: (payload: any) => void,
) {
  if (!emitter) return { remove() {} };
  return emitter.addListener(event, callback);
}
