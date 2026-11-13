import { masterSecurityBridge } from "./master-security-bridge";

export type EmergencyLocation = {
  latitude: number;
  longitude: number;
  accuracy?: number;
  timestamp: number;
};

export type EmergencyContact = {
  name: string;
  phone: string;
  official: boolean;
};

export interface EmergencyAdapters {
  requestLocationPermission(): Promise<boolean>;
  getCurrentLocation(): Promise<EmergencyLocation | null>;
  findOfficialEmergencyContact(
    location: EmergencyLocation,
  ): Promise<EmergencyContact | null>;
  requestMasterApproval(details: {
    message: string;
    location: EmergencyLocation;
    contact: EmergencyContact;
  }): Promise<boolean>;
  sendEmergencyMessage(
    contact: EmergencyContact,
    message: string,
  ): Promise<{ sent: boolean; reference?: string }>;
  showEmergencyCallOption(contact: EmergencyContact | null): Promise<void>;
  writeSecurityAudit(event: string, details?: Record<string, unknown>): Promise<void>;
}

export type EmergencyResult = {
  completed: boolean;
  sent: boolean;
  reason: string;
  reference?: string;
};

export async function activateSindhuEmergency(
  adapters: EmergencyAdapters,
): Promise<EmergencyResult> {
  const session = await masterSecurityBridge.getSessionStatus().catch(() => ({
    active: false,
    remainingMs: 0,
  }));

  if (!session.active) {
    await adapters.writeSecurityAudit("EMERGENCY_DENIED_NO_MASTER_SESSION");
    return {
      completed: false,
      sent: false,
      reason: "MASTER_AUTHORIZATION_REQUIRED",
    };
  }

  try {
    const permitted = await adapters.requestLocationPermission();
    if (!permitted) {
      await adapters.showEmergencyCallOption(null);
      await adapters.writeSecurityAudit("EMERGENCY_LOCATION_PERMISSION_DENIED");
      return {
        completed: false,
        sent: false,
        reason: "LOCATION_PERMISSION_DENIED",
      };
    }

    const location = await adapters.getCurrentLocation();
    if (
      !location ||
      !Number.isFinite(location.latitude) ||
      !Number.isFinite(location.longitude) ||
      Math.abs(location.latitude) > 90 ||
      Math.abs(location.longitude) > 180 ||
      Date.now() - location.timestamp > 120000 ||
      Date.now() < location.timestamp
    ) {
      await adapters.showEmergencyCallOption(null);
      await adapters.writeSecurityAudit("EMERGENCY_LOCATION_UNAVAILABLE");
      return {
        completed: false,
        sent: false,
        reason: "VALID_LOCATION_UNAVAILABLE",
      };
    }

    const contact = await adapters.findOfficialEmergencyContact(location);
    if (!contact || !contact.official || !contact.phone.trim()) {
      await adapters.showEmergencyCallOption(null);
      await adapters.writeSecurityAudit("EMERGENCY_OFFICIAL_CONTACT_UNVERIFIED");
      return {
        completed: false,
        sent: false,
        reason: "OFFICIAL_CONTACT_UNVERIFIED",
      };
    }

    const message =
      `Please help me. My current location: ` +
      `https://maps.google.com/?q=${location.latitude},${location.longitude}`;

    const approved = await adapters.requestMasterApproval({
      message,
      location,
      contact,
    });

    if (!approved) {
      await adapters.writeSecurityAudit("EMERGENCY_SEND_NOT_APPROVED");
      return {
        completed: false,
        sent: false,
        reason: "MASTER_APPROVAL_REQUIRED",
      };
    }

    const result = await adapters.sendEmergencyMessage(contact, message);
    await adapters.writeSecurityAudit(
      result.sent ? "EMERGENCY_MESSAGE_SENT" : "EMERGENCY_MESSAGE_FAILED",
      { contact: contact.name, reference: result.reference },
    );

    if (!result.sent) {
      await adapters.showEmergencyCallOption(contact);
    }

    return {
      completed: result.sent,
      sent: result.sent,
      reason: result.sent ? "SENT" : "SEND_FAILED",
      reference: result.reference,
    };
  } catch {
    await adapters.writeSecurityAudit("EMERGENCY_PROTOCOL_ERROR").catch(() => {});
    await adapters.showEmergencyCallOption(null).catch(() => {});
    return {
      completed: false,
      sent: false,
      reason: "EMERGENCY_SERVICE_UNAVAILABLE",
    };
  }
}
