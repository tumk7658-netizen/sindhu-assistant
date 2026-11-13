import type {
  SindhuFamilyUiAuditEvent,
  SindhuFamilyUiRole,
  SindhuFamilyUiCapability,
} from "./family-ui-contract";

const MAX_EVENTS = 300;
const events: SindhuFamilyUiAuditEvent[] = [];

export function recordFamilyUiAudit(
  event: SindhuFamilyUiAuditEvent["event"],
  role: SindhuFamilyUiRole,
  reason: string,
  capability?: SindhuFamilyUiCapability,
): void {
  events.push({
    event,
    role,
    reason,
    ...(capability ? { capability } : {}),
    timestamp: Date.now(),
  });

  if (events.length > MAX_EVENTS) {
    events.splice(0, events.length - MAX_EVENTS);
  }
}

export function getFamilyUiAuditEvents(): SindhuFamilyUiAuditEvent[] {
  return events.map(event => ({ ...event }));
}

export function clearFamilyUiAuditEvents(): void {
  events.length = 0;
}
