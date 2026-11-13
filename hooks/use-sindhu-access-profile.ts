import { useCallback, useEffect, useState } from "react";
import {
  loadSindhuAccessProfile,
  authorizeFamilyCapability,
  SindhuAuthenticatedProfile,
} from "@/lib/sindhu/family-access-service";

type AccessState = {
  profile: SindhuAuthenticatedProfile | null;
  loading: boolean;
  error: string | null;
};

export function useSindhuAccessProfile() {
  const [state, setState] = useState<AccessState>({
    profile: null,
    loading: true,
    error: null,
  });

  const refresh = useCallback(async () => {
    setState(previous => ({ ...previous, loading: true, error: null }));
    try {
      const profile = await loadSindhuAccessProfile();
      setState({ profile, loading: false, error: null });
      return profile;
    } catch {
      setState({
        profile: null,
        loading: false,
        error: "ACCESS_PROFILE_UNAVAILABLE",
      });
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    loadSindhuAccessProfile()
      .then(profile => {
        if (mounted) setState({ profile, loading: false, error: null });
      })
      .catch(() => {
        if (mounted) {
          setState({
            profile: null,
            loading: false,
            error: "ACCESS_PROFILE_UNAVAILABLE",
          });
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  return {
    ...state,
    refresh,
    isFamily: state.profile?.role === "family",
    isMaster:
      state.profile?.role === "master" &&
      state.profile.capabilities.includes("master_authorized"),
    authorize: authorizeFamilyCapability,
    canUse: (capability: string) =>
      state.profile?.authenticated === true &&
      state.profile.capabilities.includes(capability),
  };
}
