import { getSindhuTravelTimeline } from "./travel-timeline-service";

export type SindhuTravelReplayFrame = {
  timestamp: number;
  latitude: number;
  longitude: number;
  speedKmh: number | null;
  activity: string;
  sourcePointIndex: number;
};

export type SindhuTravelReplay = {
  sessionId: string;
  frames: SindhuTravelReplayFrame[];
  durationMs: number;
  totalFrames: number;
};

export async function createSindhuTravelReplay(
  sessionId: string
): Promise<SindhuTravelReplay> {
  void sessionId;
  const timeline = await getSindhuTravelTimeline();

  const frames = timeline
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp)
    .map((point, index) => ({
      timestamp: point.timestamp,
      latitude: point.latitude,
      longitude: point.longitude,
      speedKmh: point.speedKmh ?? null,
      activity: point.activity,
      sourcePointIndex: index,
    }));

  const first = frames[0];
  const last = frames[frames.length - 1];

  return {
    sessionId,
    frames,
    durationMs:
      first && last ? Math.max(0, last.timestamp - first.timestamp) : 0,
    totalFrames: frames.length,
  };
}

export function getSindhuReplayFrameAt(
  replay: SindhuTravelReplay,
  timestamp: number
): SindhuTravelReplayFrame | null {
  if (!Number.isFinite(timestamp) || replay.frames.length === 0) {
    return null;
  }

  const frames = replay.frames;
  if (timestamp <= frames[0].timestamp) return frames[0];

  const last = frames[frames.length - 1];
  if (timestamp >= last.timestamp) return last;

  let low = 0;
  let high = frames.length - 1;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const frame = frames[middle];

    if (frame.timestamp === timestamp) return frame;

    if (frame.timestamp < timestamp) low = middle + 1;
    else high = middle - 1;
  }

  const before = frames[Math.max(0, high)];
  const after = frames[Math.min(frames.length - 1, low)];
  const interval = after.timestamp - before.timestamp;

  if (interval <= 0) return before;

  const progress = (timestamp - before.timestamp) / interval;

  return {
    timestamp,
    latitude: before.latitude +
      (after.latitude - before.latitude) * progress,
    longitude: before.longitude +
      (after.longitude - before.longitude) * progress,
    speedKmh: before.speedKmh,
    activity: before.activity,
    sourcePointIndex: before.sourcePointIndex,
  };
}
