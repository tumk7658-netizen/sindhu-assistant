import * as SecureStore from "expo-secure-store";
import { DeviceCapabilityRegistry, type DeviceCapability, type DeviceDescriptor } from "./device-capability-registry";

const STORE_KEY = "xasi.device-registry.v1";
export type StoredDeviceRecord = {
  descriptor: DeviceDescriptor;
  address?: string;
  source: "bluetooth" | "home-assistant";
  lastSeenAt: number;
};

async function readAll(): Promise<StoredDeviceRecord[]> {
  const raw = await SecureStore.getItemAsync(STORE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as StoredDeviceRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
async function writeAll(records: StoredDeviceRecord[]) {
  await SecureStore.setItemAsync(STORE_KEY, JSON.stringify(records));
}
export async function listRegisteredDevices() { return readAll(); }

export async function recordPairedBluetoothDevice(input: {
  address: string; name: string | null; type: number;
}) {
  const records = await readAll();
  const id = "bluetooth:" + input.address.toUpperCase();
  const descriptor: DeviceDescriptor = {
    id,
    vendor: "Bluetooth",
    model: input.name?.trim() || "Unknown Bluetooth device",
    category: "phone-accessory",
    transport: input.type === 1 ? "bluetooth-classic" : "ble",
    trust: "paired",
    capabilities: [],
    documentedInterface: false,
    userConsented: true,
  };
  const next = records.filter(item => item.descriptor.id !== id);
  next.push({ descriptor, address: input.address, source: "bluetooth", lastSeenAt: Date.now() });
  await writeAll(next);
}

function homeAssistantCapabilities(entityId: string, attributes: Record<string, unknown>): DeviceCapability[] {
  const domain = entityId.split(".")[0];
  if (domain === "climate") return ["home.ac.power", "home.ac.mode", "home.ac.setpoint"];
  if (domain === "light") return ["home.light.power"];
  if (domain === "switch") return ["home.switch.power"];
  if (domain === "fan") return ["home.fan.power"];
  if (domain === "media_player") {
    const label = String(attributes.friendly_name ?? attributes.device_class ?? "").toLowerCase();
    const capabilities: DeviceCapability[] = ["media.play", "media.pause", "media.volume"];
    if (/tv|television/.test(label)) capabilities.push("home.tv.power", "home.tv.volume", "home.tv.input");
    return capabilities;
  }
  return [];
}

export async function syncHomeAssistantEntities(
  entities: Array<{ entity_id: string; attributes: Record<string, unknown> }>,
) {
  const records = await readAll();
  const byId = new Map(records.map(record => [record.descriptor.id, record]));
  for (const entity of entities) {
    const domain = entity.entity_id.split(".")[0];
    const capabilities = homeAssistantCapabilities(entity.entity_id, entity.attributes ?? {});
    if (!capabilities.length) continue;
    const existing = byId.get(entity.entity_id);
    const descriptor: DeviceDescriptor = {
      id: entity.entity_id,
      vendor: "Home Assistant",
      model: String(entity.attributes.friendly_name ?? entity.entity_id),
      category: domain === "climate" ? "air-conditioner"
        : domain === "media_player" && capabilities.includes("home.tv.power") ? "television"
        : "smart-home",
      transport: "wifi-lan",
      trust: "verified",
      capabilities,
      documentedInterface: true,
      userConsented: existing?.descriptor.userConsented ?? false,
    };
    byId.set(entity.entity_id, {
      descriptor,
      source: "home-assistant",
      lastSeenAt: Date.now(),
    });
  }
  await writeAll([...byId.values()]);
  return [...byId.values()];
}

export async function setDeviceControlConsent(deviceId: string, enabled: boolean) {
  const records = await readAll();
  const record = records.find(item => item.descriptor.id === deviceId);
  if (!record) throw new Error("Device is not registered.");
  record.descriptor = { ...record.descriptor, userConsented: enabled };
  await writeAll(records);
}

export async function authorizeRegisteredCapability(
  deviceId: string,
  capability: DeviceCapability,
  inMotion = false,
) {
  const records = await readAll();
  const record = records.find(item => item.descriptor.id === deviceId);
  if (!record) throw new Error("Device is not registered.");
  const registry = new DeviceCapabilityRegistry();
  registry.register(record.descriptor);
  const decision = registry.authorize(
    { deviceId, capability },
    { authenticated: true, grantedCapabilities: [capability], inMotion },
  );
  if (!decision.allowed) throw new Error(decision.reason);
  return decision;
}

export async function removeHomeAssistantDevices() {
  const records = await readAll();
  await writeAll(records.filter(item => item.source !== "home-assistant"));
}
