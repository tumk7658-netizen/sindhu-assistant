export type SindhuSecurityEventType =
  | "MASTER_SESSION_STARTED"
  | "MASTER_SESSION_EXPIRED"
  | "MASTER_BIOMETRIC_FAILED"
  | "MASTER_VOICE_MISMATCH"
  | "MASTER_SUSPICIOUS_VOICE"
  | "FAMILY_ROLE_ASSIGNED"
  | "FAMILY_ACCESS_DENIED"
  | "EMERGENCY_PROTOCOL_ACTIVATED"
  | "EMERGENCY_MESSAGE_SENT"
  | "EMERGENCY_MESSAGE_FAILED"
  | "SAFETY_MODE_ACTIVATED"
  | "SAFETY_MODE_CANCELLED"
  | "MASTER_INTERFACE_RESTORED";

export type SindhuSecurityEvent = {
  id: string;
  type: SindhuSecurityEventType;
  timestamp: number;
  deviceId?: string;
  details?: Record<string, string | number | boolean | null>;
};

export interface SecurityEventStore {
  append(event: SindhuSecurityEvent): Promise<void>;
  list(limit: number): Promise<SindhuSecurityEvent[]>;
}

export class SindhuSecurityAudit {
  constructor(private readonly store: SecurityEventStore) {}

  async record(
    type: SindhuSecurityEventType,
    details?: SindhuSecurityEvent["details"],
    deviceId?: string,
  ): Promise<void> {
    await this.store.append({
      id: createEventId(),
      type,
      timestamp: Date.now(),
      deviceId,
      details,
    });
  }

  async recent(limit = 100): Promise<SindhuSecurityEvent[]> {
    const safeLimit = Math.max(1, Math.min(250, Math.floor(limit)));
    const events = await this.store.list(safeLimit);
    return events
      .filter(event =>
        Number.isFinite(event.timestamp) &&
        typeof event.id === "string" &&
        typeof event.type === "string",
      )
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, safeLimit);
  }
}

function createEventId(): string {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, value => value.toString(16).padStart(2, "0")).join("");
}
