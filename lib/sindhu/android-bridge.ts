import { SindhuVoice, type TravelUpdateEvent } from "@/modules/sindhu-voice";
import {
  NativeModules,
  Platform,
} from "react-native";

type NativeLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
  speedMetersPerSecond: number | null;
  provider: string | null;
};

type SindhuDeviceNativeModule = {
  openCamera(): Promise<boolean>;
  openDialer(number: string): Promise<boolean>;
  sendMediaKey(action: string): Promise<boolean>;
  getLastKnownLocation(): Promise<NativeLocation>;
};

type SindhuBiometricNativeModule = {
  isBiometricAvailable(): Promise<boolean>;
  authenticate(reason: string): Promise<boolean>;
  cancelAuthentication(): Promise<boolean>;
};

const device = NativeModules.SindhuDeviceModule as SindhuDeviceNativeModule | undefined;
const biometric = NativeModules.SindhuBiometricModule as SindhuBiometricNativeModule | undefined;

function requireAndroid(): void {
  if (Platform.OS !== "android") {
    throw new Error("இந்த Native செயல்பாடு Android-ல் மட்டுமே கிடைக்கும்.");
  }
}

function requireDevice(): SindhuDeviceNativeModule {
  requireAndroid();
  if (!device) {
    throw new Error("SindhuDeviceModule கிடைக்கவில்லை. Android Native Registration மற்றும் புதிய Build தேவை.");
  }
  return device;
}

function requireBiometric(): SindhuBiometricNativeModule {
  requireAndroid();
  if (!biometric) {
    throw new Error("SindhuBiometricModule கிடைக்கவில்லை. Android Native Registration மற்றும் புதிய Build தேவை.");
  }
  return biometric;
}

export const nativeSindhu = {
  async requestTravelLocationPermission(): Promise<boolean> {
    return SindhuVoice.requestTravelLocationPermission();
  },
  async startTravelTracking(): Promise<boolean> {
    return SindhuVoice.startTravelTracking();
  },
  async stopTravelTracking(): Promise<boolean> {
    return SindhuVoice.stopTravelTracking();
  },
  addTravelUpdateListener(listener: (event: TravelUpdateEvent) => void) {
    // Travel tracking is optional; a missing native module must not crash Home.
    if (Platform.OS !== "android" || !SindhuVoice.isAvailable) {
      return { remove() {} };
    }
    try {
      return SindhuVoice.addTravelUpdateListener(listener);
    } catch (error) {
      console.warn("Sindhu travel listener unavailable:", error);
      return { remove() {} };
    }
  },
  async openCamera(): Promise<boolean> {
    return requireDevice().openCamera();
  },
  async openDialer(number: string): Promise<boolean> {
    return requireDevice().openDialer(number);
  },
  async sendMediaKey(action: "play" | "pause" | "next" | "previous" | "stop"): Promise<boolean> {
    return requireDevice().sendMediaKey(action);
  },
  async getLastKnownLocation(): Promise<NativeLocation> {
    return requireDevice().getLastKnownLocation();
  },
  async isBiometricAvailable(): Promise<boolean> {
    return requireBiometric().isBiometricAvailable();
  },
  async authenticateMaster(reason = "Master authorization"): Promise<boolean> {
    return requireBiometric().authenticate(reason);
  },
  async cancelBiometricAuthentication(): Promise<boolean> {
    return requireBiometric().cancelAuthentication();
  },
};
