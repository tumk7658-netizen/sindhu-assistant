import { NativeEventEmitter, NativeModules, Platform } from "react-native";
export type TravelUpdateEvent = { latitude:number; longitude:number; speedKmh:number; gpsSpeedValid?:boolean; accuracyMeters:number; motionMagnitude?:number; activitySource?:string; activityConfidence?:number; activityRecognitionRegistered?:boolean; activity:"STATIONARY_OR_SLOW"|"WALKING_LIKELY"|"BICYCLE_LIKELY"|"VEHICLE_LIKELY"|"UNCERTAIN"; timestamp:number; };

export type TravelUpdateEvent = { latitude:number; longitude:number; speedKmh:number; gpsSpeedValid?:boolean; accuracyMeters:number; motionMagnitude?:number; activitySource?:string; activityConfidence?:number; activityRecognitionRegistered?:boolean; activity:"STATIONARY_OR_SLOW"|"WALKING_LIKELY"|"BICYCLE_LIKELY"|"VEHICLE_LIKELY"|"UNCERTAIN"; timestamp:number; };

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

type SindhuLegacyVoiceModule = {
  addListener(eventName: string): void;
  removeListeners(count: number): void;
  requestTravelLocationPermission(): Promise<boolean>;
  startTravelTracking(): Promise<boolean>;
  stopTravelTracking(): Promise<boolean>;
};

const device = NativeModules.SindhuDeviceModule as SindhuDeviceNativeModule | undefined;
const biometric = NativeModules.SindhuBiometricModule as SindhuBiometricNativeModule | undefined;
const legacyVoice = NativeModules.SindhuVoice as SindhuLegacyVoiceModule | undefined;
const legacyVoiceEvents = legacyVoice ? new NativeEventEmitter(legacyVoice) : null;

function requireAndroid(): void {
  if (Platform.OS !== "android") {
    throw new Error("இந்த Native செயல்பாடு Android-ல் மட்டுமே கிடைக்கும்.");
  }
}

function requireDevice(): SindhuDeviceNativeModule {
  requireAndroid();

  if (!device) {
    throw new Error(
      "SindhuDeviceModule கிடைக்கவில்லை. Android Native Registration மற்றும் புதிய Build தேவை."
    );
  }

  return device;
}

function requireBiometric(): SindhuBiometricNativeModule {
  requireAndroid();

  if (!biometric) {
    throw new Error(
      "SindhuBiometricModule கிடைக்கவில்லை. Android Native Registration மற்றும் புதிய Build தேவை."
    );
  }

  return biometric;
}

export const nativeSindhu = {
  async requestTravelLocationPermission(): Promise<boolean> {
    return legacyVoice!.requestTravelLocationPermission();
  },
  async startTravelTracking(): Promise<boolean> {
    return legacyVoice!.startTravelTracking();
  },
  async stopTravelTracking(): Promise<boolean> {
    return legacyVoice!.stopTravelTracking();
  },
  addTravelUpdateListener(listener: (event: TravelUpdateEvent) => void) {
    if (Platform.OS !== "android" || !legacyVoiceEvents) return { remove() {} };
    return legacyVoiceEvents.addListener("onTravelUpdate", listener);
  },

  async openCamera(): Promise<boolean> {
    return requireDevice().openCamera();
  },

  async openDialer(number: string): Promise<boolean> {
    return requireDevice().openDialer(number);
  },

  async sendMediaKey(
    action: "play" | "pause" | "next" | "previous" | "stop",
  ): Promise<boolean> {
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
