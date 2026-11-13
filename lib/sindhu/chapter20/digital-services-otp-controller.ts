import {
  SindhuOtpAdapter,
} from "./ecosystem-contract";

export class SindhuDigitalServicesOtpController {
  constructor(
    private readonly adapter: SindhuOtpAdapter
  ) {}

  async request(
    phoneNumber: string
  ): Promise<{ success: boolean; message: string }> {
    const normalized = phoneNumber.replace(/\s+/g, "");

    if (!/^\+?[0-9]{10,15}$/.test(normalized)) {
      return {
        success: false,
        message: "Invalid phone number",
      };
    }

    try {
      const sent = await this.adapter.requestOtp(normalized);

      return {
        success: sent,
        message: sent
          ? "OTP request accepted by provider"
          : "OTP provider did not accept the request",
      };
    } catch {
      return {
        success: false,
        message: "OTP request failed",
      };
    }
  }

  async verify(
    phoneNumber: string,
    otp: string
  ): Promise<{ success: boolean; message: string }> {
    const normalized = phoneNumber.replace(/\s+/g, "");

    if (
      !/^\+?[0-9]{10,15}$/.test(normalized) ||
      !/^[0-9]{4,8}$/.test(otp)
    ) {
      return {
        success: false,
        message: "Invalid verification input",
      };
    }

    try {
      const verified = await this.adapter.verifyOtp(
        normalized,
        otp
      );

      return {
        success: verified,
        message: verified
          ? "OTP verified"
          : "OTP verification failed",
      };
    } catch {
      return {
        success: false,
        message: "OTP verification service unavailable",
      };
    }
  }
}
