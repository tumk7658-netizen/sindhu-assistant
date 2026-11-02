import { z } from "zod";

export const chatSchema = z.object({
  message: z.string().trim().min(1).max(4_000),
  language: z.enum(["ta", "en"]).default("ta"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(2_000),
      }),
    )
    .max(8)
    .default([]),
});

export const transcriptionSchema = z.object({
  audioBase64: z.string().min(16).max(10_700_000),
  mimeType: z.enum([
    "audio/webm",
    "audio/mp4",
    "audio/m4a",
    "audio/mpeg",
    "audio/mp3",
    "audio/wav",
    "audio/ogg",
  ]),
  language: z.enum(["ta", "en"]).default("ta"),
});
