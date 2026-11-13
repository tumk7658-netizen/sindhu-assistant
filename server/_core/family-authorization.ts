import { TRPCError } from "@trpc/server";
import { ENV } from "./env";

export type SindhuFamilyCapability =
  | "assistant"
  | "whatsapp"
  | "youtube"
  | "browser"
  | "notes"
  | "home_devices"
  | "supported_bike";

const FAMILY_CAPABILITIES = new Set<SindhuFamilyCapability>([
  "assistant",
  "whatsapp",
  "youtube",
  "browser",
  "notes",
  "home_devices",
  "supported_bike",
]);

export function isSindhuMaster(openId: string): boolean {
  return Boolean(ENV.ownerOpenId && openId === ENV.ownerOpenId);
}

export function requireSindhuMaster(openId: string): void {
  if (!isSindhuMaster(openId)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Master authorization required",
    });
  }
}

export function requireFamilyCapability(
  role: string,
  capability: string,
): void {
  if (role === "admin" || role === "master") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Use the authorized Master access path",
    });
  }

  if (
    role !== "family" ||
    !FAMILY_CAPABILITIES.has(capability as SindhuFamilyCapability)
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Family capability not authorized",
    });
  }
}

export function getSindhuFamilyCapabilities(
  role: string,
): SindhuFamilyCapability[] {
  return role === "family" ? [...FAMILY_CAPABILITIES] : [];
}
