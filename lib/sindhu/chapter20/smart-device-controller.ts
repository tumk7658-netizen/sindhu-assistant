import {
  SindhuDeviceAdapter,
  SindhuDeviceCommand,
  SindhuPermissionContext,
} from "./ecosystem-contract";

export class SindhuSmartDeviceController {
  constructor(
    private readonly adapter: SindhuDeviceAdapter
  ) {}

  async execute(
    command: SindhuDeviceCommand,
    context: SindhuPermissionContext
  ): Promise<{ success: boolean; message: string }> {
    if (
      !context.masterAuthenticated &&
      !context.familyAuthenticated
    ) {
      return {
        success: false,
        message: "Authentication required",
      };
    }

    if (!context.grantedCapabilities.includes("home_device.control")) {
      return {
        success: false,
        message: "Home device permission not granted",
      };
    }

    if (!command.deviceId.trim() || !command.action.trim()) {
      return {
        success: false,
        message: "Invalid device command",
      };
    }

    return this.adapter.execute(command);
  }
}
