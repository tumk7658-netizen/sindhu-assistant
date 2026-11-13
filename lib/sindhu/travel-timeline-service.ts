import { verifySindhuMaster } from "./master-biometric-service";

import {
  readSindhuTravelHistoryInternal,
} from "./travel-history-store";

import type {
  SindhuTravelHistoryPoint,
} from "./travel-history-types";

export async function getSindhuTravelTimeline(
  fromTimestamp?: number,
  toTimestamp?: number
): Promise<SindhuTravelHistoryPoint[]> {
  const verification = await verifySindhuMaster();
  if (!verification.authorized) {
    throw new Error("Master authorization required.");
  }

  if (
    fromTimestamp !== undefined &&
    !Number.isFinite(fromTimestamp)
  ) {
    throw new Error("Invalid start timestamp.");
  }

  if (
    toTimestamp !== undefined &&
    !Number.isFinite(toTimestamp)
  ) {
    throw new Error("Invalid end timestamp.");
  }

  if (
    fromTimestamp !== undefined &&
    toTimestamp !== undefined &&
    fromTimestamp > toTimestamp
  ) {
    throw new Error("Invalid timeline range.");
  }

  const history = await readSindhuTravelHistoryInternal();

  return history.points.filter(point => {
    if (
      fromTimestamp !== undefined &&
      point.timestamp < fromTimestamp
    ) {
      return false;
    }

    if (
      toTimestamp !== undefined &&
      point.timestamp > toTimestamp
    ) {
      return false;
    }

    return true;
  });
}
