import { verifySindhuMaster } from "./master-biometric-service";

import {
  getSindhuTravelTimeline,
} from "./travel-timeline-service";

import {
  calculateSindhuTravelAnalytics,
} from "./travel-analytics-service";

import {
  clearSindhuTravelHistoryInternal,
} from "./travel-history-store";

export async function getSindhuTravelReport(
  fromTimestamp?: number,
  toTimestamp?: number
) {
  const authorized = await verifySindhuMaster();

  if (!authorized) {
    throw new Error("Master authorization required.");
  }

  const points = await getSindhuTravelTimeline(
    fromTimestamp,
    toTimestamp
  );

  const analytics =
    calculateSindhuTravelAnalytics(points);

  return {
    generatedAt: Date.now(),
    period: {
      from: fromTimestamp ?? null,
      to: toTimestamp ?? null,
    },
    analytics,
    timeline: points,
  };
}

/**
 * Destructive operation:
 * requires Master authorization before deleting location history.
 */
export async function deleteSindhuTravelHistory() {
  const authorized = await verifySindhuMaster();

  if (!authorized) {
    throw new Error("Master authorization required.");
  }

  await clearSindhuTravelHistoryInternal();

  return {
    success: true,
    message: "Sindhu travel history deleted.",
  };
}
