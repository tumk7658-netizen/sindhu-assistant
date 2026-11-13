import {
  SindhuActionRequest,
  SindhuActionResult,
  SindhuModuleAdapter,
  SindhuPermissionContext,
} from "./ecosystem-contract";

export class SindhuEcosystemController {
  private adapters = new Map<string, SindhuModuleAdapter>();

  registerModule(
    moduleName: string,
    adapter: SindhuModuleAdapter
  ): void {
    this.adapters.set(moduleName, adapter);
  }

  async dispatch(
    request: SindhuActionRequest,
    context: SindhuPermissionContext
  ): Promise<SindhuActionResult> {
    const authenticated =
      context.masterAuthenticated ||
      context.familyAuthenticated;

    if (!authenticated) {
      return {
        success: false,
        actionId: request.id,
        message: "Authentication required",
      };
    }

    if (
      request.requiresMasterApproval &&
      !context.masterAuthenticated
    ) {
      return {
        success: false,
        actionId: request.id,
        message: "Master authorization required",
      };
    }

    if (
      !context.masterAuthenticated &&
      !context.grantedCapabilities.includes(request.module)
    ) {
      return {
        success: false,
        actionId: request.id,
        message: "Module capability not granted",
      };
    }

    const adapter = this.adapters.get(request.module);

    if (!adapter) {
      return {
        success: false,
        actionId: request.id,
        message: "Module adapter is not registered",
      };
    }

    try {
      return await adapter.execute(request);
    } catch {
      return {
        success: false,
        actionId: request.id,
        message: "Module execution failed",
      };
    }
  }
}
