import { apiCall } from "@/lib/_core/api";
import type { AssistantMessage, Language } from "./commands";

export type ChatResponse = { text: string; language: string };
export type TranscriptionResponse = { text: string; language: string };

export function askSindhu(input: {
  message: string;
  language: Language;
  history: Pick<AssistantMessage, "role" | "text">[];
}): Promise<ChatResponse> {
  return apiCall<ChatResponse>("/api/sindhu/chat", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function transcribeSindhu(input: {
  audioBase64: string;
  mimeType: string;
  language: Language;
}): Promise<TranscriptionResponse> {
  return apiCall<TranscriptionResponse>("/api/sindhu/transcribe", {
    method: "POST",
    body: JSON.stringify(input),
  });
}


export type SindhuAIStatus = {
  provider: "groq" | "custom";
  model: string | null;
  onlineConfigured: boolean;
  paidFallbackEnabled: false;
  offlineCapabilities: string[];
  offlineGeneralLLMAvailable: boolean;
  quotaPolicy: {
    maxRequestsPerMinute: number;
    maxRequestsPerDay: number;
    automaticPaidFallback: false;
  };
};

export function getSindhuAIStatus(): Promise<SindhuAIStatus> {
  return apiCall<SindhuAIStatus>("/api/sindhu/status", { method: "GET" });
}
