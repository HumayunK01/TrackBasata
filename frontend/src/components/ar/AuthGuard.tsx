import { lazy, Suspense, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { Shimmer } from "@/components/ui/shimmer";
import { AppLogo } from "@/components/ar/AppLogo";
import { Ban } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";

import { useLocation } from "react-router-dom";

const LoginPage = lazy(() => import("@/pages/Login"));

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const queryClient = useQueryClient();
  const location = useLocation();

  const isPublicLegalRoute =
    location.pathname === "/privacy" ||
    location.pathname === "/cookies" ||
    location.pathname === "/terms";

  useEffect(() => {
    if (!user && !loading) {
      queryClient.clear();
    }
  }, [user, loading, queryClient]);

  // Public legal transparency routes are accessible without signing in
  if (isPublicLegalRoute && !user) {
    return <>{children}</>;
  }

  if (loading || (user && profileLoading)) {
    return (
      <div className="min-h-dvh flex flex-col bg-background">
        {/* Real Top Bar Shell Shimmer */}
        <Shimmer loading>
          <div className="h-14 border-b border-border/50 bg-sidebar/85 px-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AppLogo className="h-7 w-28 object-contain" />
              <span className="hidden sm:inline-block text-xs font-medium px-2 py-0.5 rounded-md">
                Workspace
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-8 w-36 rounded-xl" />
              <div className="size-8 rounded-xl" />
              <div className="h-8 w-28 rounded-xl" />
            </div>
          </div>
        </Shimmer>
        <div className="flex-1 p-5 sm:p-6">
          <Shimmer loading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-2xl border border-border/65 bg-card p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium">Loading Metric</span>
                    <span className="size-2.5 rounded-full" />
                  </div>
                  <div className="text-3xl font-bold font-mono">000</div>
                  <div className="text-xs"> Preparing workspace… </div>
                </div>
              ))}
            </div>
          </Shimmer>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense fallback={<div className="min-h-dvh bg-background" />}>
        <LoginPage />
      </Suspense>
    );
  }

  if (profile?.is_disabled) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="max-w-md w-full text-center space-y-4 p-6 sm:p-8 rounded-2xl border border-destructive/30 bg-destructive/[0.03] shadow-lg">
          <div className="size-12 rounded-full bg-destructive/10 text-destructive grid place-items-center mx-auto">
            <Ban className="size-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold tracking-tight text-foreground">Account Deactivated</h2>
            <p className="text-xs text-muted-foreground">
              This account ID has been disabled by an administrator.
            </p>
          </div>
          <p className="text-xs text-muted-foreground/80 leading-relaxed bg-muted/30 p-3 rounded-xl border border-border/40">
            Your historical work and activity records remain saved, but active dashboard access has been suspended. Please contact your manager or an administrator for assistance.
          </p>
          <Button
            variant="outline"
            className="w-full text-xs font-semibold cursor-pointer"
            onClick={() => signOut()}
          >
            Sign Out
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
