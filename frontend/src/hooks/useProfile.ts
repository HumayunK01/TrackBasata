import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";

export interface Profile {
  id: string;
  first_name: string;
  last_name: string;
  updated_at: string;
  daily_goal: number | null;
  role: "user" | "admin";
  is_disabled?: boolean;
  disabled_at?: string | null;
}

const PROFILE_CACHE_KEY = "basata_profile_cache";

export function getCachedProfile(userId?: string): Profile | undefined {
  if (!userId) return undefined;
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return undefined;
    const map = JSON.parse(raw) as Record<string, Profile>;
    const cached = map?.[userId];
    if (cached && cached.id === userId) {
      return cached;
    }
  } catch {
    // Ignore storage parse errors
  }
  return undefined;
}

export function setCachedProfile(profile: Profile | null, userId?: string): void {
  const id = profile?.id ?? userId;
  if (!id) return;
  try {
    const raw = localStorage.getItem(PROFILE_CACHE_KEY);
    const map: Record<string, Profile> = raw ? JSON.parse(raw) : {};
    if (profile) {
      map[id] = profile;
    } else {
      delete map[id];
    }
    localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota/access errors
  }
}

export function useProfile() {
  const { user } = useAuth();
  const userId = user?.id;
  return useQuery<Profile | null>({
    queryKey: ["profile", userId],
    enabled: !!userId,
    initialData: () => getCachedProfile(userId),
    // Mark seeded cache as stale (0) so Admin/Team UI renders in 0ms while
    // React Query immediately revalidates role & is_disabled in the background.
    initialDataUpdatedAt: 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId!)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        setCachedProfile(data as Profile, userId);
      }
      return data as Profile | null;
    },
  });
}

export function useUpdateProfile() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (updates: { first_name: string; last_name: string }) => {
      const { error } = await supabase
        .from("profiles")
        .upsert({ id: user!.id, ...updates, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile", user?.id] });
      qc.invalidateQueries({ queryKey: ["profiles_map"] });
      qc.invalidateQueries({ queryKey: ["team_profiles"] });
    },
  });
}

export function useUpdateDailyGoal() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (daily_goal: number) => {
      const { error } = await supabase
        .from("profiles")
        .update({ daily_goal, updated_at: new Date().toISOString() })
        .eq("id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["profile", user?.id] });
      qc.invalidateQueries({ queryKey: ["profiles_map"] });
      qc.invalidateQueries({ queryKey: ["team_profiles"] });
    },
  });
}

export function useProfilesMap() {
  const { user } = useAuth();
  return useQuery<Record<string, string>>({
    // Keyed by v2 + user?.id so stale single-user or empty persisted maps are discarded
    queryKey: ["profiles_map", "v2", user?.id],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const map: Record<string, string> = {};

      // 1. Primary: backend service-role directory (bypasses per-user profiles RLS
      //    and resolves auth metadata / email fallbacks for every coworker).
      try {
        const apiMap = await api.get<Record<string, string>>("/tracker/profiles");
        if (apiMap && typeof apiMap === "object") {
          for (const [id, name] of Object.entries(apiMap)) {
            if (typeof name === "string" && name.trim()) {
              map[id] = name.trim();
            }
          }
          if (Object.keys(map).length > 0) {
            return map;
          }
        }
      } catch {
        // Fall through to Supabase RPC / direct table query when running without backend
      }

      // 2. Secondary: SECURITY DEFINER RPC (works even when direct profiles RLS is restricted)
      try {
        const { data: rpcRows, error: rpcError } = await (supabase.rpc as unknown as (
          fn: string,
        ) => Promise<{ data: Array<{ id: string; display_name: string | null }> | null; error: unknown }>)(
          "get_worker_profiles",
        );
        if (!rpcError && Array.isArray(rpcRows)) {
          for (const r of rpcRows) {
            const cleaned = (r.display_name ?? "").trim();
            if (r.id && cleaned) map[r.id] = cleaned;
          }
          if (Object.keys(map).length > 0) {
            return map;
          }
        }
      } catch {
        // Fall through to direct profiles select
      }

      // 3. Fallback: direct public.profiles select
      const { data, error } = await supabase
        .from("profiles")
        .select("id, first_name, last_name");
      if (error) {
        throw error;
      }
      for (const p of data ?? []) {
        const fullName = `${p.first_name || ""} ${p.last_name || ""}`.trim();
        if (fullName) {
          map[p.id] = fullName;
        }
      }
      return map;
    },
  });
}

export function useIsAdmin() {
  const { data: profile } = useProfile();
  return profile?.role === "admin";
}
