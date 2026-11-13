import {
  SindhuTask,
  SindhuTaskPlan,
} from "./autonomy-contract";

import { SindhuAutonomyPolicy } from "./autonomy-policy";
import { SindhuTaskPlanningEngine } from "./task-planning-engine";
import { SindhuProactiveAssistanceService } from "./proactive-assistance-service";

export class SindhuAutonomousIntelligenceController {
  readonly policy = new SindhuAutonomyPolicy();
  readonly planner = new SindhuTaskPlanningEngine(this.policy);
  readonly proactive = new SindhuProactiveAssistanceService();

  createTask(input: {
    id: string;
    title: string;
    description: string;
    risk: SindhuTask["risk"];
    reversible: boolean;
    requiresExternalAccess?: boolean;
    estimatedCost?: number;
    steps: string[];
  }): SindhuTaskPlan {
    const task = this.planner.createTask(input);

    return this.planner.createPlan(
      task,
      input.steps
    );
  }

  getTaskDecision(task: SindhuTask) {
    return this.policy.evaluate(task);
  }

  createProactiveNotice(input: {
    id: string;
    title: string;
    message: string;
    priority: "INFO" | "WARNING" | "URGENT";
  }) {
    return this.proactive.publishNotice(input);
  }
}
