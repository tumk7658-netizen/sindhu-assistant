import type { SindhuAccessProfile } from "./family-access-contract";

const MAX_SESSION_AGE_MS = 12 * 60 * 60 * 1000;

let currentProfile: SindhuAccessProfile | null = null;
let loadedAt = 0;
let generation = 0;

export function setSindhuFamilyAccessSession(
  profile: SindhuAccessProfile,
): void {
  generation += 1;
  currentProfile = { ...profile };
  loadedAt = Date.now();
}

export function getSindhuFamilyAccessSession():
  SindhuAccessProfile | null {
  if (!currentProfile) return null;

  const now = Date.now();
  const expiredByProfile =
    typeof currentProfile.expiresAt === "number" &&
    currentProfile.expiresAt <= now;
  const expiredByAge = now - loadedAt > MAX_SESSION_AGE_MS;

  if (expiredByProfile || expiredByAge) {
    clearSindhuFamilyAccessSession();
    return null;
  }

  return { ...currentProfile };
}

export function clearSindhuFamilyAccessSession(): void {
  generation += 1;
  currentProfile = null;
  loadedAt = 0;
}

export function getSindhuFamilySessionGeneration(): number {
  return generation;
}
