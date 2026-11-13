import type { SindhuProtocolMode } from "./protocol-types";

type Listener = (mode: SindhuProtocolMode) => void;

let currentMode: SindhuProtocolMode = "ORDINARY";

const listeners = new Set<Listener>();

export function getSindhuProtocolMode(): SindhuProtocolMode {
  return currentMode;
}

export function subscribeSindhuProtocol(
  listener: Listener
): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/**
 * Internal application state only.
 * This is NOT an authorization boundary.
 * Always authorize Master before changing protocol mode.
 */
export function updateSindhuProtocolMode(
  mode: SindhuProtocolMode
): void {
  currentMode = mode;

  for (const listener of listeners) {
    listener(currentMode);
  }
}
