export type SindhuGPSLocation = {
  latitude: number;
  longitude: number;
  accuracy?: number;
  speed?: number;
  timestamp: number;
};

export function validateSindhuGPSLocation(
  location: SindhuGPSLocation
): boolean {
  if (
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude) ||
    !Number.isFinite(location.timestamp)
  ) {
    return false;
  }

  if (
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    return false;
  }

  if (
    location.accuracy !== undefined &&
    (!Number.isFinite(location.accuracy) ||
      location.accuracy < 0 ||
      location.accuracy > 10000)
  ) {
    return false;
  }

  if (
    location.speed !== undefined &&
    (!Number.isFinite(location.speed) ||
      location.speed < 0)
  ) {
    return false;
  }

  const age = Date.now() - location.timestamp;

  return age >= -30000 && age <= 120000;
}

export function calculateSindhuDistanceMeters(
  first: SindhuGPSLocation,
  second: SindhuGPSLocation
): number {
  const earthRadius = 6371000;
  const toRadians = (degrees: number) =>
    (degrees * Math.PI) / 180;

  const lat1 = toRadians(first.latitude);
  const lat2 = toRadians(second.latitude);
  const deltaLat = toRadians(
    second.latitude - first.latitude
  );
  const deltaLon = toRadians(
    second.longitude - first.longitude
  );

  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(deltaLon / 2) ** 2;

  return (
    earthRadius *
    2 *
    Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  );
}
