import type {
  SindhuTravelAnalytics,
  SindhuTravelHistoryPoint,
} from "./travel-history-types";

export function calculateSindhuTravelAnalytics(
  points: SindhuTravelHistoryPoint[]
): SindhuTravelAnalytics {
  let totalDistanceMeters = 0;
  let speedTotal = 0;
  let speedCount = 0;
  let maximumSpeedKmh: number | null = null;

  let walkingPoints = 0;
  let cyclingPoints = 0;
  let vehiclePoints = 0;
  let stationaryPoints = 0;

  for (const point of points) {
    if (
      Number.isFinite(point.distanceFromPreviousMeters) &&
      point.distanceFromPreviousMeters >= 0
    ) {
      totalDistanceMeters +=
        point.distanceFromPreviousMeters;
    }

    if (
      point.speedKmh !== undefined &&
      Number.isFinite(point.speedKmh) &&
      point.speedKmh >= 0
    ) {
      speedTotal += point.speedKmh;
      speedCount += 1;

      maximumSpeedKmh =
        maximumSpeedKmh === null
          ? point.speedKmh
          : Math.max(maximumSpeedKmh, point.speedKmh);
    }

    switch (point.activity) {
      case "walking":
        walkingPoints += 1;
        break;
      case "cycling":
        cyclingPoints += 1;
        break;
      case "vehicle":
        vehiclePoints += 1;
        break;
      case "stationary":
        stationaryPoints += 1;
        break;
    }
  }

  return {
    totalDistanceMeters,
    totalDistanceKm: totalDistanceMeters / 1000,
    averageSpeedKmh:
      speedCount > 0 ? speedTotal / speedCount : null,
    maximumSpeedKmh,
    recordedPoints: points.length,
    walkingPoints,
    cyclingPoints,
    vehiclePoints,
    stationaryPoints,
  };
}
