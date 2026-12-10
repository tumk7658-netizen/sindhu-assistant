import { describe, expect, it } from "vitest";
import {
  DeviceCapabilityRegistry,
  type DeviceDescriptor,
} from "../lib/sindhu/chapter20/device-capability-registry";

const context = {
  authenticated: true,
  grantedCapabilities: ["audio.route", "navigation.cluster", "home.ac.setpoint", "vehicle.obd.read"],
  inMotion: false,
};

function device(overrides: Partial<DeviceDescriptor> = {}): DeviceDescriptor {
  return {
    id: "device-1",
    vendor: "Example",
    model: "Test device",
    category: "phone-accessory",
    transport: "bluetooth-classic",
    trust: "verified",
    capabilities: ["audio.route"],
    documentedInterface: true,
    userConsented: true,
    ...overrides,
  };
}

describe("DeviceCapabilityRegistry", () => {
  it("allows a verified, consented and documented capability", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device());
    expect(registry.authorize(
      { deviceId: "device-1", capability: "audio.route" },
      context,
    )).toMatchObject({ allowed: true, readOnly: false });
  });

  it("rejects devices that have not been verified", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device({ trust: "paired" }));
    expect(registry.authorize(
      { deviceId: "device-1", capability: "audio.route" },
      context,
    )).toMatchObject({ allowed: false });
  });

  it("rejects capabilities not declared by the exact device", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device());
    expect(registry.authorize(
      { deviceId: "device-1", capability: "home.ac.setpoint" },
      context,
    )).toMatchObject({ allowed: false });
  });

  it("keeps TVS TFT navigation disabled without an approved interface", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device({
      category: "motorcycle",
      capabilities: ["navigation.cluster"],
      documentedInterface: false,
    }));
    expect(registry.authorize(
      { deviceId: "device-1", capability: "navigation.cluster" },
      context,
    )).toMatchObject({ allowed: false });
  });

  it("allows TFT navigation only after the interface is documented and authorized", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device({
      category: "motorcycle",
      capabilities: ["navigation.cluster"],
      documentedInterface: true,
    }));
    expect(registry.authorize(
      { deviceId: "device-1", capability: "navigation.cluster" },
      context,
    )).toMatchObject({ allowed: true });
  });

  it("limits OBD-II to read-only diagnostics", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device({
      category: "diagnostic-adapter",
      transport: "obd-ii",
      capabilities: ["vehicle.obd.read"],
    }));
    expect(registry.authorize(
      { deviceId: "device-1", capability: "vehicle.obd.read" },
      context,
    )).toMatchObject({ allowed: true, readOnly: true });
  });

  it("blocks non-glanceable home controls while in motion", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device({
      category: "air-conditioner",
      transport: "wifi-lan",
      capabilities: ["home.ac.setpoint"],
    }));
    expect(registry.authorize(
      { deviceId: "device-1", capability: "home.ac.setpoint" },
      { ...context, inMotion: true },
    )).toMatchObject({ allowed: false });
  });

  it("revokes consent when a device is forgotten", () => {
    const registry = new DeviceCapabilityRegistry();
    registry.register(device());
    expect(registry.revoke("device-1")).toBe(true);
    expect(registry.authorize(
      { deviceId: "device-1", capability: "audio.route" },
      context,
    )).toMatchObject({ allowed: false });
  });
});
