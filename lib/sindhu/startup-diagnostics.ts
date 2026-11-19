export type SindhuStartupSnapshot = {
  stage: string;
  error: string | null;
  updatedAt: number;
};

type Listener = (snapshot: SindhuStartupSnapshot) => void;

let snapshot: SindhuStartupSnapshot = {
  stage: "JS_BUNDLE_STARTED",
  error: null,
  updatedAt: Date.now(),
};

const listeners = new Set<Listener>();

function publish(next: SindhuStartupSnapshot): void {
  snapshot = next;
  for (const listener of listeners) listener(snapshot);
}

export function markSindhuStartupStage(stage: string): void {
  console.info("[SINDHU_STARTUP]", stage);
  publish({ ...snapshot, stage, updatedAt: Date.now() });
}

export function reportSindhuStartupError(error: unknown): void {
  const message =
    error instanceof Error
      ? error.stack || error.message
      : String(error);
  console.error("[SINDHU_STARTUP_ERROR]", message);
  publish({
    ...snapshot,
    error: message.slice(0, 1800),
    updatedAt: Date.now(),
  });
}

export function getSindhuStartupSnapshot(): SindhuStartupSnapshot {
  return snapshot;
}

export function subscribeSindhuStartup(
  listener: Listener,
): () => void {
  listeners.add(listener);
  listener(snapshot);
  return () => listeners.delete(listener);
}
