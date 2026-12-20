import { vi } from "vitest";

// Native Expo modules cannot load in Node; unit tests mock them per-file when behaviour matters.
vi.mock("expo-modules-core", () => ({
  requireOptionalNativeModule: () => null,
  requireNativeModule: () => ({}),
  EventEmitter: class { addListener() { return { remove() {} }; } },
}));
vi.mock("expo-secure-store", () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock("expo-linking", () => ({ createURL: (p: string) => "xasi:/" + p, openURL: vi.fn() }));
vi.mock("expo-constants", () => ({ default: { expoConfig: { extra: {} } } }));
