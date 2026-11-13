import { getSindhuTravelTimeline } from "./travel-timeline-service";

export type SindhuRouteCoordinate = {
  latitude: number;
  longitude: number;
  timestamp: number;
};

export type SindhuTravelRoute = {
  sessionId: string;
  coordinates: SindhuRouteCoordinate[];
  totalPoints: number;
  startedAt: number;
  endedAt: number | null;
};

export async function getSindhuTravelRoute(
  sessionId: string
): Promise<SindhuTravelRoute> {
  void sessionId;
  const timeline = await getSindhuTravelTimeline();

  const coordinates = timeline
    .filter((point) =>
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      point.latitude >= -90 &&
      point.latitude <= 90 &&
      point.longitude >= -180 &&
      point.longitude <= 180
    )
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((point) => ({
      latitude: point.latitude,
      longitude: point.longitude,
      timestamp: point.timestamp,
    }));

  return {
    sessionId,
    coordinates,
    totalPoints: coordinates.length,
    startedAt: coordinates[0]?.timestamp ?? 0,
    endedAt: coordinates.length ? coordinates[coordinates.length - 1].timestamp : null,
  };
}
