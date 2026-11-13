import type {
  SindhuProtocolMode,
  SindhuProtocolTransitionResult,
} from "./protocol-security";
import { parseSindhuTamilProtocolIntent } from "./tamil-protocol-intents";
import { handleSindhuTamilProtocolCommand } from "./tamil-protocol-handler";
import { getSindhuProtocolResultMessage } from "./protocol-result-messages";


export type SindhuProtocolVoiceResult = {
  recognized: boolean;
  command: string;
  authorized: boolean;
  transition: SindhuProtocolTransitionResult;
  message: string;
};

export async function processSindhuVoiceTranscript(
  transcript: string,
  currentMode: SindhuProtocolMode,
): Promise<SindhuProtocolVoiceResult | null> {
  const command = parseSindhuTamilProtocolIntent(transcript);
  if (!command) return null;

  const result = await handleSindhuTamilProtocolCommand(
    transcript,
    currentMode,
  );

  if (!result) return null;

  return {
    recognized: result.recognized,
    command: result.command,
    authorized: result.authorized,
    transition: result.transition,
    message: getSindhuProtocolResultMessage(result.transition as SindhuProtocolTransitionResult),
  };
}
