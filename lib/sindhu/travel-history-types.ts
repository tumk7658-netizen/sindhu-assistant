import type { SindhuTravelActivity } from "./travel-activity-detector";

export type SindhuTravelHistoryPoint = {
  timestamp: number;
  latitude: number;
  longitude: number;
  accuracy?: number;
  speedKmh?: number;
  activity: SindhuTravelActivity;
  distanceFromPreviousMeters: number;
};

export type SindhuTravelHistory = {
  version: 1;
  updatedAt: number;
  points: SindhuTravelHistoryPoint[];
};

export type SindhuTravelAnalytics = {
  totalDistanceMeters: number;
  totalDistanceKm: number;
  averageSpeedKmh: number | null;
  maximumSpeedKmh: number | null;
  recordedPoints: number;
  walkingPoints: number;
  cyclingPoints: number;
  vehiclePoints: number;
  stationaryPoints: number;
};
