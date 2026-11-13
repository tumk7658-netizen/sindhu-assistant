import { describe, expect, it } from "vitest";
import { chatSchema, transcriptionSchema } from "../server/_core/sindhu-schemas";

describe("Sindhu request schemas", () => {
  it("accepts bounded Tamil chat input and supplies defaults", () => {
    expect(chatSchema.parse({ message: "குவாண்டம் இயற்பியல் என்றால் என்ன?" })).toMatchObject({
      language: "ta",
      history: [],
    });
  });

  it("rejects empty or oversized chat input", () => {
    expect(chatSchema.safeParse({ message: " " }).success).toBe(false);
    expect(chatSchema.safeParse({ message: "a".repeat(4_001) }).success).toBe(false);
  });

  it("accepts a supported short audio payload", () => {
    expect(
      transcriptionSchema.safeParse({
        audioBase64: "A".repeat(64),
        mimeType: "audio/webm",
        language: "ta",
      }).success,
    ).toBe(true);
  });

  it("rejects unsupported audio formats and languages", () => {
    expect(
      transcriptionSchema.safeParse({
        audioBase64: "A".repeat(64),
        mimeType: "audio/unknown",
        language: "fr",
      }).success,
    ).toBe(false);
  });
});
