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
    const title = input.title.trim();
    const description = input.description.trim();
    if (!input.id.trim() || !title || !description) {
      throw new Error("Task id, title and description are required");
    }
    if (
      input.estimatedCost !== undefined &&
      (!Number.isFinite(input.estimatedCost) || input.estimatedCost < 0)
    ) {
      throw new Error("Estimated task cost must be a non-negative number");
    }

    const now = Date.now();

    return {
      ...input,
      title,
      description,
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
    const cleanDescriptions = descriptions
      .map((description) => description.trim())
      .filter(Boolean);
    if (cleanDescriptions.length === 0) {
      throw new Error("At least one non-empty task step is required");
    }

    const decision = this.policy.evaluate(task);

    const steps: SindhuTaskStep[] = cleanDescriptions.map(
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
