import { useCallback, useRef, useState } from "react";
import type { SindhuProtocolMode } from "./protocol-security";
import { processSindhuVoiceTranscript } from "./protocol-voice-integration";

export function useSindhuProtocolVoice(currentMode: SindhuProtocolMode) {
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<unknown>(null);
  const busy = useRef(false);

  const onTranscript = useCallback(async (transcript: string) => {
    if (busy.current || !transcript.trim()) return null;

    busy.current = true;
    setProcessing(true);

    try {
      const result = await processSindhuVoiceTranscript(
        transcript,
        currentMode,
      );

      if (result) setLastResult(result);
      return result;
    } finally {
      busy.current = false;
      setProcessing(false);
    }
  }, [currentMode]);

  return {
    onTranscript,
    processing,
    lastResult,
  };
}
