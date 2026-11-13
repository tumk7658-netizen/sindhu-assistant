import {
  PermissionsAndroid,
  Platform,
} from "react-native";

export type SindhuPermission =
  | "camera"
  | "location";

function ensureAndroid(): void {
  if (Platform.OS !== "android") {
    throw new Error("இந்த Permission செயல்பாடு Android-க்கு மட்டுமே.");
  }
}

export async function requestCameraPermission(): Promise<boolean> {
  ensureAndroid();

  const permission = PermissionsAndroid.PERMISSIONS.CAMERA;

  const current = await PermissionsAndroid.check(permission);
  if (current) return true;

  const result = await PermissionsAndroid.request(permission, {
    title: "Sindhu Camera Permission",
    message: "Camera செயல்பாட்டிற்காக சிந்துவுக்கு அனுமதி தேவை.",
    buttonPositive: "Allow",
    buttonNegative: "Deny",
    buttonNeutral: "Later",
  });

  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export async function requestLocationPermission(): Promise<boolean> {
  ensureAndroid();

  const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  const coarse = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;

  const fineGranted = await PermissionsAndroid.check(fine);
  const coarseGranted = await PermissionsAndroid.check(coarse);

  if (fineGranted || coarseGranted) return true;

  const result = await PermissionsAndroid.requestMultiple([
    fine,
    coarse,
  ]);

  return (
    result[fine] === PermissionsAndroid.RESULTS.GRANTED ||
    result[coarse] === PermissionsAndroid.RESULTS.GRANTED
  );
}

export async function hasCameraPermission(): Promise<boolean> {
  ensureAndroid();
  return PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.CAMERA,
  );
}

export async function hasLocationPermission(): Promise<boolean> {
  ensureAndroid();

  const fine = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
  );

  const coarse = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
  );

  return fine || coarse;
}

export async function requestSindhuPermission(
  permission: SindhuPermission,
): Promise<boolean> {
  switch (permission) {
    case "camera":
      return requestCameraPermission();

    case "location":
      return requestLocationPermission();

    default:
      return false;
  }
}
