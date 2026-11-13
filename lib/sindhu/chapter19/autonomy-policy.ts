import {
  SindhuTask,
  SindhuTaskRisk,
} from "./autonomy-contract";

export type SindhuAutonomyDecision = {
  allowed: boolean;
  approvalRequired: boolean;
  reason: string;
};

export class SindhuAutonomyPolicy {
  evaluate(task: SindhuTask): SindhuAutonomyDecision {
    if (
      task.risk === "HIGH" ||
      task.risk === "CRITICAL"
    ) {
      return {
        allowed: false,
        approvalRequired: true,
        reason: "HIGH_CONSEQUENCE_ACTION",
      };
    }

    if (!task.reversible) {
      return {
        allowed: false,
        approvalRequired: true,
        reason: "IRREVERSIBLE_ACTION",
      };
    }

    if (task.requiresExternalAccess) {
      return {
        allowed: false,
        approvalRequired: true,
        reason: "EXTERNAL_ACCESS_REQUIRES_APPROVAL",
      };
    }

    if (
      task.estimatedCost !== undefined &&
      task.estimatedCost > 0
    ) {
      return {
        allowed: false,
        approvalRequired: true,
        reason: "COSTLY_ACTION_REQUIRES_APPROVAL",
      };
    }

    if (task.risk === "MEDIUM") {
      return {
        allowed: false,
        approvalRequired: true,
        reason: "MEDIUM_RISK_REQUIRES_APPROVAL",
      };
    }

    return {
      allowed: true,
      approvalRequired: false,
      reason: "LOW_RISK_REVERSIBLE_ACTION",
    };
  }
}
