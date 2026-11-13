import type { SindhuVoiceAuditEvent } from "./voice-command-types";

const MAX_EVENTS = 100;

const events: SindhuVoiceAuditEvent[] = [];

export function recordSindhuVoiceAudit(
  event: SindhuVoiceAuditEvent
): void {
  events.push({
    action: event.action,
    success: event.success,
    timestamp: event.timestamp,
    reason: event.reason?.slice(0, 200),
  });

  if (events.length > MAX_EVENTS) {
    events.splice(0, events.length - MAX_EVENTS);
  }
}

/**
 * Returns a copy of the in-memory audit events.
 * This is diagnostic data, not permanent secure storage.
 */
export function getSindhuVoiceAuditEvents():
  SindhuVoiceAuditEvent[] {
  return events.map(event => ({ ...event }));
}

export function clearSindhuVoiceAuditEvents(): void {
  events.length = 0;
}
