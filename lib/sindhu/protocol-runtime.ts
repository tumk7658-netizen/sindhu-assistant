import type { SindhuProtocolMode } from "./protocol-security";
import type { SindhuProtocolVoiceResult } from "./protocol-voice-integration";
import { subscribeSindhuProtocolVoiceEvents } from "./protocol-voice-events";

export type SindhuProtocolRuntimeState = {
  mode: SindhuProtocolMode;
  lastResult: SindhuProtocolVoiceResult | null;
  lastMessage: string | null;
  listening: boolean;
};

export function startSindhuProtocolRuntime(
  initialMode: SindhuProtocolMode,
  onStateChange: (state: SindhuProtocolRuntimeState) => void,
) {
  let state: SindhuProtocolRuntimeState = {
    mode: initialMode,
    lastResult: null,
    lastMessage: null,
    listening: true,
  };

  const publish = () => onStateChange({ ...state });

  const unsubscribe = subscribeSindhuProtocolVoiceEvents(
    () => state.mode,
    result => {
      if (!result) return;

      state = {
        ...state,
        lastResult: result,
        lastMessage: typeof result.message === "string" ? result.message : null,
        mode:
          result.authorized &&
          result.transition &&
          "accepted" in result.transition &&
          result.transition.accepted === true &&
          "mode" in result.transition
            ? result.transition.mode as SindhuProtocolMode
            : state.mode,
      };

      publish();
    },
  );

  publish();

  return {
    getState: () => ({ ...state }),
    stop: () => {
      unsubscribe();
      state = { ...state, listening: false };
      publish();
    },
  };
}
