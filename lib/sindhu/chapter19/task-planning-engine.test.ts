import { describe, expect, it } from "vitest";
import { SindhuTaskPlanningEngine } from "./task-planning-engine";

describe("Personal Manager task validation", () => {
  const engine = new SindhuTaskPlanningEngine();
  const base = {
    id: "task-1",
    title: "Paint the room",
    description: "Prepare and paint the room",
    risk: "LOW" as const,
    reversible: true,
    steps: ["Prepare surface", "Apply paint"],
  };

  it("rejects empty and whitespace-only task title or description", () => {
    expect(() => engine.createTask({ ...base, title: "   " })).toThrow();
    expect(() => engine.createTask({ ...base, description: "\n  " })).toThrow();
    expect(() => engine.createTask({ ...base, id: "  " })).toThrow();
  });

  it("trims task fields and rejects invalid costs", () => {
    const task = engine.createTask({ ...base, title: "  Paint  ", description: "  Room  " });
    expect(task.title).toBe("Paint");
    expect(task.description).toBe("Room");
    expect(() => engine.createTask({ ...base, estimatedCost: -1 })).toThrow();
    expect(() => engine.createTask({ ...base, estimatedCost: Number.NaN })).toThrow();
  });

  it("requires a non-empty plan step and flags high-risk work for approval", () => {
    const task = engine.createTask({ ...base, risk: "HIGH" });
    expect(() => engine.createPlan(task, [" ", ""])).toThrow();
    const plan = engine.createPlan(task, ["Review scope"]);
    expect(plan.approvalRequired).toBe(true);
    expect(plan.task.status).toBe("AWAITING_APPROVAL");
  });
});
