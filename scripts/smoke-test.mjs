import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { constants } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (path) => readFile(join(root, path), "utf8");
const exists = async (path) => {
  await access(join(root, path), constants.R_OK);
};

const pkg = JSON.parse(await read("package.json"));
const app = JSON.parse(await read("app.json"));
const nativeModuleConfig = JSON.parse(await read("modules/sindhu-voice/expo-module.config.json"));
const mainApplication = await read("android/app/src/main/java/com/sindhuassistantv1/sindhuassistant/MainApplication.kt");
const startupLayout = await read("src/app/_layout.tsx");
const homeRoute = await read("src/app/index.tsx");

assert.equal(pkg.main, "expo-router/entry", "Expo Router entry must be configured");
assert.ok(app.expo.plugins.includes("expo-router"), "Expo Router plugin is missing");
assert.ok(app.expo.plugins.includes("./modules/sindhu-voice/app.plugin.js"), "Sindhu Voice config plugin is missing");
assert.ok(nativeModuleConfig.android.modules.includes("expo.modules.sindhuvoice.SindhuVoiceModule"), "Sindhu Voice Expo module is not registered");
assert.match(mainApplication, /SindhuVoicePackage\(\)/, "Native Sindhu Voice package is not registered");
assert.match(startupLayout, /SplashScreen\.hideAsync/, "Startup layout must release the native splash screen");
assert.match(startupLayout, /ErrorBoundary/, "Expo Router error boundary is missing");
assert.match(homeRoute, /useSindhuAssistant/, "Home route is not connected to the assistant runtime");

for (const path of [
  "src/app/_layout.tsx",
  "src/app/index.tsx",
  "src/services/sindhu-voice.ts",
  "modules/sindhu-voice/android/src/main/java/expo/modules/sindhuvoice/SindhuVoiceModule.kt",
  "modules/sindhu-voice/android/src/main/java/expo/modules/sindhuvoice/SindhuVoiceService.kt",
  "modules/sindhu-voice/android/src/main/java/expo/modules/sindhuvoice/SindhuNotificationListener.kt",
  "android/gradlew",
  "assets/images/icon.png",
  "assets/images/splash-icon.png",
]) {
  await exists(path);
}

console.log("Sindhu smoke test passed: Expo entry, routes, startup recovery, native voice module, notification listener, and Android build inputs are present.");
