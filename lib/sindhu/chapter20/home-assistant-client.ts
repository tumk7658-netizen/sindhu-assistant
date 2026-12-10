import * as SecureStore from "expo-secure-store";
import { DeviceCapabilityRegistry, type DeviceCapability, type DeviceDescriptor } from "./device-capability-registry";

const ENDPOINT_KEY = "xasi.home-assistant.endpoint.v1";
const TOKEN_KEY = "xasi.home-assistant.token.v1";
export type HomeAssistantState = { entity_id: string; state: string; attributes: Record<string, unknown>; last_changed: string };

function normalizeLocalEndpoint(value: string): string {
  const raw = value.trim().replace(/\/$/, "");
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("Home Assistant URL must use HTTP or HTTPS.");
  if (url.username || url.password || url.search || url.hash) throw new Error("Do not embed credentials or query strings in the Home Assistant URL.");
  const host = url.hostname.toLowerCase();
  const isLocal = host === "localhost" || host.endsWith(".local") || host === "homeassistant"
    || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    || host === "::1" || host.startsWith("fd") || host.startsWith("fe80:");
  if (!isLocal) throw new Error("Only a local Home Assistant address is accepted; cloud endpoints are disabled.");
  return raw;
}
async function credentials() {
  const endpoint = await SecureStore.getItemAsync(ENDPOINT_KEY);
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!endpoint || !token) throw new Error("Home Assistant local connection is not configured.");
  return { endpoint, token };
}
async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { endpoint, token } = await credentials();
  const response = await fetch(endpoint + "/api/" + path.replace(/^\/+/, ""), {
    ...init,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...init.headers },
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("Home Assistant returned " + response.status + ": " + detail.slice(0, 240));
  }
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}
export async function saveHomeAssistantConnection(endpointInput: string, tokenInput: string) {
  const endpoint = normalizeLocalEndpoint(endpointInput);
  const token = tokenInput.trim();
  if (!token || token.length < 20) throw new Error("A valid Home Assistant long-lived access token is required.");
  await SecureStore.setItemAsync(ENDPOINT_KEY, endpoint);
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  try { await api<{ message: string }>(""); }
  catch (error) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(ENDPOINT_KEY);
    throw error;
  }
  return true;
}
export async function clearHomeAssistantConnection() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(ENDPOINT_KEY);
}
export async function getHomeAssistantConnectionStatus() {
  const endpoint = await SecureStore.getItemAsync(ENDPOINT_KEY);
  const token = await SecureStore.getItemAsync(TOKEN_KEY);
  return { configured: Boolean(endpoint && token), endpoint: endpoint ?? "" };
}
export async function getHomeAssistantStates(): Promise<HomeAssistantState[]> { return api<HomeAssistantState[]>("states"); }

const capabilityDomain: Partial<Record<DeviceCapability, string>> = {
  "media.play": "media_player", "media.pause": "media_player", "media.volume": "media_player",
  "home.tv.power": "media_player", "home.tv.volume": "media_player", "home.tv.input": "media_player",
  "home.ac.power": "climate", "home.ac.mode": "climate", "home.ac.setpoint": "climate",
  "home.light.power": "light",
};

export async function executeHomeAssistantCapability(
  entityId: string, capability: DeviceCapability,
  parameters: Record<string, string | number | boolean> = {},
) {
  const domain = entityId.split(".")[0];
  if (!entityId.includes(".") || capabilityDomain[capability] !== domain) {
    throw new Error("This entity does not support the requested XASI capability.");
  }
  const descriptor: DeviceDescriptor = {
    id: entityId, vendor: "Home Assistant", model: entityId,
    category: domain === "climate" ? "air-conditioner" : domain === "media_player" ? "television" : "smart-home",
    transport: "wifi-lan", trust: "verified", capabilities: [capability],
    documentedInterface: true, userConsented: true,
  };
  const registry = new DeviceCapabilityRegistry();
  registry.register(descriptor);
  const decision = registry.authorize(
    { deviceId: entityId, capability, parameters },
    { authenticated: true, grantedCapabilities: [capability], inMotion: false },
  );
  if (!decision.allowed) throw new Error(decision.reason);

  let service: string;
  const data: Record<string, unknown> = { entity_id: entityId };
  switch (capability) {
    case "home.tv.power":
    case "home.ac.power":
    case "home.light.power": {
      const on = parameters.power === "on" || parameters.power === true;
      service = on ? "turn_on" : "turn_off";
      break;
    }
    case "home.tv.volume":
    case "media.volume": {
      const volume = Number(parameters.volume);
      if (!Number.isFinite(volume) || volume < 0 || volume > 1) throw new Error("Volume must be between 0 and 1.");
      service = "volume_set"; data.volume_level = volume; break;
    }
    case "home.tv.input": {
      const source = String(parameters.source ?? "").trim();
      if (!source || source.length > 80) throw new Error("A valid TV input/source is required.");
      service = "select_source"; data.source = source; break;
    }
    case "home.ac.setpoint": {
      const temperature = Number(parameters.temperature);
      if (!Number.isFinite(temperature) || temperature < 16 || temperature > 32) throw new Error("AC temperature must be between 16 and 32°C.");
      service = "set_temperature"; data.temperature = temperature; break;
    }
    case "home.ac.mode": {
      const mode = String(parameters.mode ?? "");
      if (!["off", "heat", "cool", "auto", "dry", "fan_only"].includes(mode)) throw new Error("Unsupported HVAC mode.");
      service = "set_hvac_mode"; data.hvac_mode = mode; break;
    }
    case "media.play": service = "media_play"; break;
    case "media.pause": service = "media_pause"; break;
    default: throw new Error("This Home Assistant capability is not implemented.");
  }
  await api("services/" + domain + "/" + service, { method: "POST", body: JSON.stringify(data) });
  return { success: true, entityId, capability, service };
}
