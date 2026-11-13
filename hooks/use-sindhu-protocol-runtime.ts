import { useEffect, useState } from "react";
import {
  startSindhuProtocolRuntime,
  type SindhuProtocolRuntimeState,
} from "@/lib/sindhu/protocol-runtime";
import type { SindhuProtocolMode } from "@/lib/sindhu/protocol-security";

const INITIAL_STATE: SindhuProtocolRuntimeState = {
  mode: "ORDINARY",
  lastResult: null,
  lastMessage: null,
  listening: false,
};

export function useSindhuProtocolRuntime(
  initialMode: SindhuProtocolMode = "ORDINARY",
  enabled: boolean = true,
) {
  const [state, setState] = useState<SindhuProtocolRuntimeState>({
    ...INITIAL_STATE,
    mode: initialMode,
  });

  useEffect(() => {
    if (!enabled) {
      setState({ ...INITIAL_STATE, mode: initialMode });
      return;
    }

    const runtime = startSindhuProtocolRuntime(initialMode, nextState => {
      setState(nextState);
    });

    return () => runtime.stop();
  }, [initialMode, enabled]);

  return {
    ...state,
    isEmergencyMode: state.mode === "EMERGENCY",
    isSafetyMode:
      state.mode === "SAFETY" || state.mode === "GUEST_RESTRICTED",
  };
}
