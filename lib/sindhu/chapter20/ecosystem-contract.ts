export type SindhuModule =
  | "assistant"
  | "painting"
  | "home_devices"
  | "bike"
  | "live_tv"
  | "digital_services"
  | "official_updates";

export type SindhuPermissionContext = {
  masterAuthenticated: boolean;
  familyAuthenticated: boolean;
  grantedCapabilities: string[];
};

export type SindhuActionRequest = {
  id: string;
  module: SindhuModule;
  action: string;
  payload?: Record<string, unknown>;
  requiresMasterApproval: boolean;
};

export type SindhuActionResult = {
  success: boolean;
  actionId: string;
  message: string;
  data?: Record<string, unknown>;
};

export type SindhuModuleAdapter = {
  execute(
    request: SindhuActionRequest
  ): Promise<SindhuActionResult>;
};

export type SindhuUpdateNotice = {
  id: string;
  product: string;
  version?: string;
  summary: string;
  officialSource: string;
  publishedAt?: string;
  requiresMasterReview: boolean;
};

export type SindhuUpdateProvider = {
  checkOfficialUpdates(): Promise<SindhuUpdateNotice[]>;
};

export type SindhuPaintingProject = {
  id: string;
  name: string;
  spaceType: "INTERIOR" | "EXTERIOR";
  surface: string;
  finish: string;
  colors: string[];
  texture?: string;
  measurements?: {
    length?: number;
    width?: number;
    height?: number;
  };
};

export type SindhuPaintingEstimate = {
  projectId: string;
  areaSquareFeet: number;
  estimatedLitres: number;
  coats: number;
  assumptions: string[];
};

export type SindhuDeviceCommand = {
  deviceId: string;
  action: string;
  parameters?: Record<string, unknown>;
};

export type SindhuDeviceAdapter = {
  execute(
    command: SindhuDeviceCommand
  ): Promise<{ success: boolean; message: string }>;
};

export type SindhuLiveTvAdapter = {
  startBroadcast(channelId: string): Promise<boolean>;
  stopBroadcast(channelId: string): Promise<boolean>;
  playStream(channelId: string, streamUrl: string): Promise<boolean>;
};

export type SindhuOtpAdapter = {
  requestOtp(phoneNumber: string): Promise<boolean>;
  verifyOtp(phoneNumber: string, otp: string): Promise<boolean>;
};
