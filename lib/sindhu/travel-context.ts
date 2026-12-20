import type { TravelUpdateEvent } from "@/lib/sindhu/android-bridge";

export type TravelContext = {
  activity: string;
  speedKmh: number;
  accuracyMeters: number;
  motionMagnitude: number;
  activitySource: string;
  activityConfidence: number;
  activityRecognitionRegistered: boolean;
  travelMode: "WALKING" | "BICYCLE" | "VEHICLE" | "UNKNOWN";
  confidence: "HIGH" | "MEDIUM" | "LOW";
  movement: "STATIONARY" | "WALKING" | "BICYCLE" | "VEHICLE" | "UNCERTAIN";
  summary: string;
  safetyNote: string;
};

export function buildTravelContext(
  update: TravelUpdateEvent
): TravelContext {
  const gpsSpeedValid = update.gpsSpeedValid !== false;
  const speed =
    Number.isFinite(update.speedKmh) && gpsSpeedValid
      ? Math.max(0, update.speedKmh)
      : 0;

  const accuracy =
    Number.isFinite(update.accuracyMeters) && update.accuracyMeters > 0
      ? update.accuracyMeters
      : 9999;

  const motionMagnitude =
    Number.isFinite(update.motionMagnitude) && (update.motionMagnitude ?? 0) >= 0
      ? update.motionMagnitude ?? 0
      : 0;

  const activitySource = update.activitySource || "UNKNOWN";
  const activityConfidence =
    Number.isFinite(update.activityConfidence)
      ? Math.max(0, update.activityConfidence ?? 0)
      : 0;

  const activityRecognitionRegistered =
    update.activityRecognitionRegistered === true;

  const confidence: TravelContext["confidence"] =
    accuracy <= 15 ? "HIGH" :
    accuracy <= 40 ? "MEDIUM" : "LOW";

  const activityClassificationAllowed =
    activitySource !== "ANDROID_ACTIVITY_RECOGNITION" ||
    activityConfidence >= 60;

  const activityRecognitionValid =
    activitySource === "ANDROID_ACTIVITY_RECOGNITION" &&
    activityConfidence >= 60;

  let travelMode: TravelContext["travelMode"] = "UNKNOWN";
  let movement: TravelContext["movement"] = "UNCERTAIN";
  let activity = "பயண நிலையை உறுதிப்படுத்த முடியவில்லை";

  const motionConflict =
    gpsSpeedValid &&
    speed < 2 &&
    motionMagnitude >= 3 &&
    update.activity === "STATIONARY_OR_SLOW";

  const gpsClassificationAllowed =
    gpsSpeedValid &&
    accuracy <= 40 &&
    activityClassificationAllowed &&
    !motionConflict;

  if (gpsClassificationAllowed) {
    if (speed < 2) {
      movement = "STATIONARY";
      activity = "நிற்கிறார் அல்லது மிக மெதுவாக நகர்கிறார்";
    } else if (
      update.activity === "WALKING_LIKELY" &&
      speed <= 7
    ) {
      movement = "WALKING";
      travelMode = "WALKING";
      activity = "நடந்து செல்வதாக இருக்கலாம்";
    } else if (
      update.activity === "BICYCLE_LIKELY" &&
      speed >= 3 &&
      speed <= 35
    ) {
      movement = "BICYCLE";
      travelMode = "BICYCLE";
      activity = "சைக்கிளில் பயணிப்பதாக இருக்கலாம்";
    } else if (
      update.activity === "VEHICLE_LIKELY" &&
      speed > 7
    ) {
      movement = "VEHICLE";
      travelMode = "VEHICLE";
      activity = "வாகனத்தில் பயணிப்பதாக இருக்கலாம்";
    }
  } else if (
    (!gpsSpeedValid || accuracy > 40) &&
    activityRecognitionValid
  ) {
    if (update.activity === "STATIONARY_OR_SLOW") {
      movement = "STATIONARY";
      activity = "Android இயக்க அடையாளத்தின்படி நிற்கிறார் அல்லது மெதுவாக நகர்கிறார்";
    } else if (update.activity === "WALKING_LIKELY") {
      movement = "WALKING";
      travelMode = "WALKING";
      activity = "Android இயக்க அடையாளத்தின்படி நடந்து செல்லக்கூடும்";
    } else if (update.activity === "BICYCLE_LIKELY") {
      movement = "BICYCLE";
      travelMode = "BICYCLE";
      activity = "Android இயக்க அடையாளத்தின்படி சைக்கிளில் செல்லக்கூடும்";
    } else if (update.activity === "VEHICLE_LIKELY") {
      movement = "VEHICLE";
      travelMode = "VEHICLE";
      activity = "Android இயக்க அடையாளத்தின்படி வாகனத்தில் செல்லக்கூடும்";
    }
  }

  const travelModeText =
    travelMode === "WALKING" ? "நடைப்பயணம்" :
    travelMode === "BICYCLE" ? "சைக்கிள் பயணம்" :
    travelMode === "VEHICLE" ? "வாகனப் பயணம்" :
    "உறுதிப்படுத்தப்படாத பயண முறை";

  const activitySourceText =
    activitySource === "ANDROID_ACTIVITY_RECOGNITION"
      ? "Android இயக்க அடையாளம்"
      : activitySource === "GPS_SPEED_ESTIMATE"
        ? "GPS வேகக் கணிப்பு"
        : "இயக்க ஆதாரம் தெரியவில்லை";

  const activityRegistrationText =
    activityRecognitionRegistered
      ? "Android பதிவு செயலில் உள்ளது"
      : "Android பதிவு உறுதியாகவில்லை";

  const safetyNote =
    confidence === "LOW"
      ? "GPS துல்லியம் குறைவு. பயண நிலையை உறுதியாகக் கருத வேண்டாம்."
      : motionConflict
        ? "GPS மற்றும் Motion Sensor தரவுகளில் முரண்பாடு உள்ளது."
        : movement === "UNCERTAIN"
          ? "பயண முறையை உறுதிப்படுத்த கூடுதல் தரவு தேவை."
          : speed >= 80
            ? "வேகம் அதிகமாக இருக்கலாம். சாலை வேக வரம்பைச் சரிபார்த்து பாதுகாப்பாகச் செல்லவும்."
            : "பயணத் தரவை தொடர்ந்து கவனிக்கவும்.";

  const summary =
    `பயண நிலை: ${activity}. ` +
    `பயண முறை: ${travelModeText}. ` +
    `வேகம்: ${speed.toFixed(1)} கி.மீ/மணி. ` +
    `GPS துல்லியம்: ${accuracy.toFixed(0)} மீட்டர். ` +
    `Motion Sensor: ${motionMagnitude.toFixed(2)}. ` +
    `இயக்க ஆதாரம்: ${activitySourceText}. ` +
    `இயக்க அடையாள நம்பிக்கை: ${activityConfidence}%. ` +
    `${activityRegistrationText}. ` +
    `நம்பகத்தன்மை: ${confidence}. ${safetyNote}`;

  return {
    activity,
    speedKmh: speed,
    accuracyMeters: accuracy,
    motionMagnitude,
    activitySource,
    activityConfidence,
    activityRecognitionRegistered,
    travelMode,
    confidence,
    movement,
    summary,
    safetyNote,
  };
}
