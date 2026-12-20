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
    const id = input.id.trim();
    const title = input.title.trim();
    const description = input.description.trim();
    if (!id || !title || !description) {
      throw new Error("Task id, title and description are required");
    }
    if (title.length > 180 || description.length > 4000 || id.length > 120) {
      throw new Error("Task id, title or description exceeds the allowed length");
    }
    if (!["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(input.risk)) {
      throw new Error("Task risk value is invalid");
    }
    if (typeof input.reversible !== "boolean") {
      throw new Error("Task reversibility must be specified");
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
      id,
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
