import {
  SindhuExecutionAdapter,
  SindhuTaskPlan,
} from "./autonomy-contract";

import { SindhuAutonomyPolicy } from "./autonomy-policy";

export class SindhuTaskExecutionController {
  constructor(
    private readonly adapter: SindhuExecutionAdapter,
    private readonly policy: SindhuAutonomyPolicy =
      new SindhuAutonomyPolicy()
  ) {}

  async approvePlan(
    plan: SindhuTaskPlan,
    masterApproved: boolean
  ): Promise<SindhuTaskPlan> {
    if (!plan.approvalRequired) return plan;

    if (!masterApproved) {
      return {
        ...plan,
        task: {
          ...plan.task,
          status: "CANCELLED",
          updatedAt: Date.now(),
        },
      };
    }

    return {
      ...plan,
      task: {
        ...plan.task,
        status: "AUTHORIZED",
        updatedAt: Date.now(),
      },
    };
  }

  async execute(
    plan: SindhuTaskPlan
  ): Promise<SindhuTaskPlan> {
    if (
      plan.task.status !== "AUTHORIZED" ||
      plan.approvalRequired
    ) {
      throw new Error("Task is not authorized");
    }

    const decision = this.policy.evaluate(plan.task);

    if (decision.approvalRequired || !decision.allowed) {
      throw new Error("Autonomy policy denied execution");
    }

    const steps = [...plan.steps];

    const runningPlan: SindhuTaskPlan = {
      ...plan,
      task: {
        ...plan.task,
        status: "RUNNING",
        updatedAt: Date.now(),
      },
    };

    for (let i = 0; i < steps.length; i++) {
      steps[i] = { ...steps[i], status: "RUNNING" };

      try {
        const success = await this.adapter.executeStep(steps[i]);

        if (!success) {
          steps[i] = { ...steps[i], status: "FAILED" };

          return {
            ...runningPlan,
            steps,
            task: {
              ...runningPlan.task,
              status: "FAILED",
              updatedAt: Date.now(),
            },
          };
        }

        steps[i] = { ...steps[i], status: "COMPLETED" };
      } catch {
        steps[i] = { ...steps[i], status: "FAILED" };

        return {
          ...runningPlan,
          steps,
          task: {
            ...runningPlan.task,
            status: "FAILED",
            updatedAt: Date.now(),
          },
        };
      }
    }

    return {
      ...runningPlan,
      steps,
      task: {
        ...runningPlan.task,
        status: "COMPLETED",
        updatedAt: Date.now(),
      },
    };
  }
}
