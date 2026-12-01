import { lazy } from "react";
import { preloadResources } from "@/pages/Resources";

// Centralized route chunks so navigation can prefetch on hover/focus intent.
const consoleImporter = () => import("@/pages/Console.tsx");

const importers = {
  "/": consoleImporter,
  "/console": consoleImporter,
  "/log": () => import("@/pages/DailyLog.tsx"),
  "/settings": () => import("@/pages/Settings.tsx"),
  "/report": () => import("@/pages/Report.tsx"),
  "/counter": () => import("@/pages/Counter.tsx"),
  "/tracker": () => import("@/pages/FaxTracker.tsx"),
  "/fax-tracker": () => import("@/pages/FaxTracker.tsx"),
  "/overtime": () => import("@/pages/Overtime.tsx"),
  "/vault": () => import("@/pages/Credentials.tsx"),
  "/team": () => import("@/pages/Team.tsx"),
  "/facilities": () => import("@/pages/Facilities.tsx"),
  "/scenarios": () => import("@/pages/Scenarios.tsx"),
  "/privacy": () => import("@/pages/PrivacyPolicy.tsx"),
  "/cookies": () => import("@/pages/CookiesPolicy.tsx"),
  "/terms": () => import("@/pages/TermsOfService.tsx"),
  "*": () => import("@/pages/NotFound.tsx"),
} as const;

export const ConsolePage = lazy(importers["/"]);
export const DailyLogPage = lazy(importers["/log"]);
export const SettingsPage = lazy(importers["/settings"]);
export const ReportPage = lazy(importers["/report"]);
export const CounterPage = lazy(importers["/counter"]);
export const FaxTrackerPage = lazy(importers["/tracker"]);
export const OvertimePage = lazy(importers["/overtime"]);
export const VaultPage = lazy(importers["/vault"]);
export const TeamPage = lazy(importers["/team"]);
export const FacilitiesPage = lazy(importers["/facilities"]);
export const ScenariosPage = lazy(importers["/scenarios"]);
export const PrivacyPolicyPage = lazy(importers["/privacy"]);
export const CookiesPolicyPage = lazy(importers["/cookies"]);
export const TermsOfServicePage = lazy(importers["/terms"]);
export const ResourcePage = () => null;
export const NotFound = lazy(importers["*"]);

export function prefetchRoute(path: string) {
  if (path.startsWith("/resources/")) {
    preloadResources();
    return;
  }
  // ponytail: thunk returns a cached promise, so repeated hovers are no-ops
  const fn = (importers as Record<string, (() => Promise<unknown>) | undefined>)[path];
  if (fn) void fn();
}

let routesWarmed = false;

export function warmRouteChunks() {
  if (routesWarmed) return;
  routesWarmed = true;

  // Skip speculative warmup on Data Saver or slow cellular connections;
  // hover/focus intent prefetching in the sidebar still handles those cleanly.
  const conn = (navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  }).connection;
  if (conn?.saveData || conn?.effectiveType === "slow-2g" || conn?.effectiveType === "2g") {
    return;
  }

  // Only warm the lightweight daily-driver associate routes on idle so we don't
  // pull Recharts (400+ KB) or admin-only chunks unless hovered or visited.
  const corePaths: (keyof typeof importers)[] = ["/counter", "/log"];
  const run = () => {
    for (const p of corePaths) {
      void importers[p]().catch(() => {});
    }
  };
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    (window as Window & { requestIdleCallback: (cb: () => void) => number }).requestIdleCallback(run);
  } else {
    setTimeout(run, 400);
  }
}
