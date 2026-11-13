import {
  SindhuTask,
  SindhuTaskPlan,
  SindhuTaskStep,
} from "./autonomy-contract";

import { SindhuAutonomyPolicy } from "./autonomy-policy";

export class SindhuTaskPlanningEngine {
  constructor(
    private readonly policy: SindhuAutonomyPolicy =
      new SindhuAutonomyPolicy()
  ) {}

  createTask(input: {
    id: string;
    title: string;
    description: string;
    risk: SindhuTask["risk"];
    reversible: boolean;
    requiresExternalAccess?: boolean;
    estimatedCost?: number;
  }): SindhuTask {
    const now = Date.now();

    return {
      ...input,
      requiresExternalAccess:
        input.requiresExternalAccess ?? false,
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    };
  }

  createPlan(
    task: SindhuTask,
    descriptions: string[]
  ): SindhuTaskPlan {
    const decision = this.policy.evaluate(task);

    const steps: SindhuTaskStep[] = descriptions.map(
      (description, index) => ({
        id: `${task.id}-step-${index + 1}`,
        taskId: task.id,
        description,
        order: index + 1,
        status: "PENDING",
      })
    );

    return {
      task: {
        ...task,
        status: decision.approvalRequired
          ? "AWAITING_APPROVAL"
          : "AUTHORIZED",
        updatedAt: Date.now(),
      },
      steps,
      approvalRequired: decision.approvalRequired,
      approvalReason: decision.approvalRequired
        ? decision.reason
        : undefined,
    };
  }
}
