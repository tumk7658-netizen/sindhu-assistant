/**
 * Capability-first device registry.
 *
 * This is a policy/metadata layer only: it does not scan, pair, connect to,
 * or send commands to hardware. Concrete transports must be separately
 * documented, consented to, and tested on the target device.
 */

export type DeviceTransport =
  | "bluetooth-classic"
  | "ble"
  | "wifi-lan"
  | "matter"
  | "android-auto"
  | "obd-ii"
  | "infrared";

export type DeviceCategory =
  | "phone-accessory"
  | "motorcycle"
  | "car"
  | "television"
  | "air-conditioner"
  | "smart-home"
  | "diagnostic-adapter";

export type DeviceTrustState =
  | "discovered"
  | "paired"
  | "verified"
  | "revoked";

export type DeviceCapability =
  | "audio.route"
  | "media.play"
  | "media.pause"
  | "media.volume"
  | "navigation.phone"
  | "navigation.cluster"
  | "home.tv.power"
  | "home.tv.volume"
  | "home.tv.input"
  | "home.ac.power"
  | "home.ac.mode"
  | "home.ac.setpoint"
  | "home.light.power"
  | "home.switch.power"
  | "home.fan.power"
  | "vehicle.obd.read"
  | "vehicle.call.audio";

export type DeviceDescriptor = {
  id: string;
  vendor: string;
  model: string;
  firmware?: string;
  category: DeviceCategory;
  transport: DeviceTransport;
  trust: DeviceTrustState;
  capabilities: readonly DeviceCapability[];
  /** True only when a vendor-supported/documented interface was verified. */
  documentedInterface: boolean;
  /** Must be true before any adapter is allowed to perform a write operation. */
  userConsented: boolean;
};

export type DeviceCommand = {
  deviceId: string;
  capability: DeviceCapability;
  parameters?: Readonly<Record<string, string | number | boolean>>;
};

export type DeviceCommandContext = {
  authenticated: boolean;
  grantedCapabilities: readonly string[];
  /** While riding/driving, only safe glance-free functions may be invoked. */
  inMotion: boolean;
};

export type DeviceCommandDecision =
  | { allowed: true; device: DeviceDescriptor; readOnly: boolean }
  | { allowed: false; reason: string };

const NEVER_ALLOW_CAPABILITIES = new Set<string>([
  "vehicle.engine.start",
  "vehicle.engine.stop",
  "vehicle.throttle.control",
  "vehicle.steering.control",
  "vehicle.brake.control",
  "vehicle.immobilizer.control",
  "vehicle.ecu.write",
  "vehicle.abs.write",
  "vehicle.can.inject",
]);

const READ_ONLY_CAPABILITIES = new Set<DeviceCapability>([
  "vehicle.obd.read",
]);

const MOTION_SAFE_CAPABILITIES = new Set<DeviceCapability>([
  "audio.route",
  "media.play",
  "media.pause",
  "media.volume",
  "navigation.phone",
  "navigation.cluster",
  "vehicle.call.audio",
]);

export class DeviceCapabilityRegistry {
  private readonly devices = new Map<string, DeviceDescriptor>();

  register(device: DeviceDescriptor): void {
    if (!device.id.trim() || !device.vendor.trim() || !device.model.trim()) {
      throw new Error("Device identity is incomplete.");
    }
    if (device.trust === "revoked") {
      throw new Error("A revoked device cannot be registered.");
    }
    if (this.devices.has(device.id)) {
      throw new Error("Device ID is already registered.");
    }
    this.devices.set(device.id, {
      ...device,
      capabilities: [...new Set(device.capabilities)],
    });
  }

  get(deviceId: string): DeviceDescriptor | undefined {
    const device = this.devices.get(deviceId);
    return device ? { ...device, capabilities: [...device.capabilities] } : undefined;
  }

  list(): DeviceDescriptor[] {
    return [...this.devices.values()].map((device) => ({
      ...device,
      capabilities: [...device.capabilities],
    }));
  }

  revoke(deviceId: string): boolean {
    const device = this.devices.get(deviceId);
    if (!device) return false;
    this.devices.set(deviceId, { ...device, trust: "revoked", userConsented: false });
    return true;
  }

  authorize(
    command: DeviceCommand,
    context: DeviceCommandContext,
  ): DeviceCommandDecision {
    if (NEVER_ALLOW_CAPABILITIES.has(command.capability)) {
      return { allowed: false, reason: "Safety-critical vehicle control is not supported." };
    }

    const device = this.devices.get(command.deviceId);
    if (!device) return { allowed: false, reason: "Device is not registered." };
    if (device.trust === "revoked") return { allowed: false, reason: "Device access was revoked." };
    if (device.trust !== "verified") return { allowed: false, reason: "Device has not been verified." };
    if (!device.userConsented) return { allowed: false, reason: "User consent is required." };
    if (!device.capabilities.includes(command.capability)) {
      return { allowed: false, reason: "The device has not declared this capability." };
    }
    if (!context.authenticated) return { allowed: false, reason: "Authentication is required." };
    if (!context.grantedCapabilities.includes(command.capability)) {
      return { allowed: false, reason: "The user has not granted this capability." };
    }
    if (context.inMotion && !MOTION_SAFE_CAPABILITIES.has(command.capability)) {
      return { allowed: false, reason: "This action is available only when stopped." };
    }

    // TFT cluster output remains unavailable until TVS publishes a supported
    // interface or gives written authorization for this exact integration.
    if (
      device.category === "motorcycle" &&
      command.capability === "navigation.cluster" &&
      !device.documentedInterface
    ) {
      return { allowed: false, reason: "Manufacturer-approved TFT interface is not verified." };
    }

    // OBD-II is read-only by policy. It is never a route to ECU actuation.
    if (device.transport === "obd-ii" && !READ_ONLY_CAPABILITIES.has(command.capability)) {
      return { allowed: false, reason: "OBD-II integration is read-only." };
    }

    if (!device.documentedInterface) {
      return { allowed: false, reason: "A documented or explicitly authorized device interface is required." };
    }

    return {
      allowed: true,
      device: { ...device, capabilities: [...device.capabilities] },
      readOnly: READ_ONLY_CAPABILITIES.has(command.capability),
    };
  }
}
