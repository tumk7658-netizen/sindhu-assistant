export type SindhuTaskRisk =
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "CRITICAL";

export type SindhuTaskStatus =
  | "PENDING"
  | "PLANNING"
  | "AWAITING_APPROVAL"
  | "AUTHORIZED"
  | "RUNNING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type SindhuTask = {
  id: string;
  title: string;
  description: string;
  risk: SindhuTaskRisk;
  reversible: boolean;
  requiresExternalAccess: boolean;
  estimatedCost?: number;
  status: SindhuTaskStatus;
  createdAt: number;
  updatedAt: number;
};

export type SindhuTaskStep = {
  id: string;
  taskId: string;
  description: string;
  order: number;
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED";
};

export type SindhuTaskPlan = {
  task: SindhuTask;
  steps: SindhuTaskStep[];
  approvalRequired: boolean;
  approvalReason?: string;
};

export type SindhuApprovalRequest = {
  taskId: string;
  reason: string;
  requestedAt: number;
};

export type SindhuExecutionAdapter = {
  executeStep(step: SindhuTaskStep): Promise<boolean>;
};

export type SindhuProactiveNotice = {
  id: string;
  title: string;
  message: string;
  priority: "INFO" | "WARNING" | "URGENT";
  createdAt: number;
  delivered: boolean;
};

export type SindhuGoal = {
  id: string;
  title: string;
  description: string;
  priority: number;
  active: boolean;
  createdAt: number;
};
