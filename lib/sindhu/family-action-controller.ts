import type {
  SindhuFamilyAction,
  SindhuFamilyApi,
  SindhuAuthorizationResult,
} from "./family-access-contract";
import { authorizeSindhuFamilyCapability } from "./family-access-gateway";

export type SindhuFamilyActionExecutor = (
  action: SindhuFamilyAction,
) => Promise<unknown>;

export async function executeSindhuFamilyAction(
  api: SindhuFamilyApi,
  action: SindhuFamilyAction,
  executor: SindhuFamilyActionExecutor,
): Promise<{
  success: boolean;
  authorization: SindhuAuthorizationResult;
  result?: unknown;
  error?: string;
}> {
  const authorization = await authorizeSindhuFamilyCapability(
    api,
    action.capability,
  );

  if (!authorization.allowed) {
    return {
      success: false,
      authorization,
      error: authorization.reason,
    };
  }

  try {
    const result = await executor(action);
    return { success: true, authorization, result };
  } catch {
    return {
      success: false,
      authorization,
      error: "FAMILY_ACTION_FAILED",
    };
  }
}
