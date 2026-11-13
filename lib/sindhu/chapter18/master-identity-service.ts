import {
  IdentityVerificationAdapter,
  MasterAuthResult,
  MasterIdentityFactor,
} from "./chapter18-contract";

const REQUIRED_FACTORS: MasterIdentityFactor[] = [
  "fingerprint",
  "face",
  "secret_code",
];

export class SindhuMasterIdentityService {
  constructor(
    private readonly adapter: IdentityVerificationAdapter
  ) {}

  async authenticateMaster(): Promise<MasterAuthResult> {
    const verified: MasterIdentityFactor[] = [];

    try {
      const fingerprint =
        await this.adapter.verifyFingerprint();

      if (fingerprint) verified.push("fingerprint");

      const face = await this.adapter.verifyFace();

      if (face) verified.push("face");

      const secretCode =
        await this.adapter.verifySecretCode();

      if (secretCode) verified.push("secret_code");

      const missing = REQUIRED_FACTORS.filter(
        factor => !verified.includes(factor)
      );

      return {
        authorized: missing.length === 0,
        verifiedFactors: verified,
        missingFactors: missing,
        reason:
          missing.length === 0
            ? "AUTHORIZED"
            : "INCOMPLETE",
      };
    } catch {
      return {
        authorized: false,
        verifiedFactors: verified,
        missingFactors: REQUIRED_FACTORS.filter(
          factor => !verified.includes(factor)
        ),
        reason: "VERIFICATION_UNAVAILABLE",
      };
    }
  }
}
