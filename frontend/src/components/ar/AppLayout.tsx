import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { useLenis } from "@/hooks/useLenis";
import { useLocation } from "react-router-dom";
import { AppSidebar } from "@/components/ar/AppSidebar";
import { MobileTabBar } from "@/components/ar/MobileTabBar";
import { PageHeader } from "@/components/ar/PageHeader";
import { ResourceViewer, preloadResources } from "@/pages/Resources";
import { warmRouteChunks } from "@/lib/routePreload";
import { RouteSkeletonFallback } from "@/components/ar/RouteSkeletonFallback";
import { cn } from "@/lib/utils";

const QuickLinksSlider = lazy(() =>
  import("@/components/ar/QuickLinksSlider").then((m) => ({ default: m.QuickLinksSlider })),
);
const HrmsReminder = lazy(() =>
  import("@/components/ar/HrmsReminder").then((m) => ({ default: m.HrmsReminder })),
);
const CommandPalette = lazy(() =>
  import("@/components/ar/CommandPalette").then((m) => ({ default: m.CommandPalette })),
);

const pageTitles: Record<string, string> = {
  "/log": "Daily Log",
  "/counter": "Counter",
  "/tracker": "Tracker",
  "/overtime": "Overtime",
  "/report": "Report",
  "/vault": "Vault",
  "/console": "Console",
  "/settings": "Settings",
  "/team": "Team",
  "/facilities": "Facilities",
  "/scenarios": "Scenarios & SOP Guide",
  "/resources/cheat-sheet": "Cheat Sheet",
  "/resources/test-patients": "Inbox Label Guide",
  "/resources/phoenix-heart-updates": "Phoenix Heart Updates",
  "/privacy": "Privacy Policy",
  "/cookies": "Cookie Policy",
  "/terms": "Terms of Service",
};

export function AnimatedPage({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const pageRef = useRef<HTMLDivElement>(null);

  useLenis({
    containerRef: pageRef,
    targetSelector: "main",
    lerp: 0.12,
    wheelMultiplier: 0.85,
  });

  return (
    <motion.div
      ref={pageRef}
      initial={reduce ? { opacity: 1 } : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={reduce ? { duration: 0 } : { duration: 0.15, ease: "easeOut" }}
      className="flex-1 min-h-0 flex flex-col min-w-0 overflow-hidden"
    >
      {children}
    </motion.div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    // Idle background warmup for workspace route chunks & Google Docs
    const routeTimer = setTimeout(() => {
      warmRouteChunks();
    }, 600);
    const docTimer = setTimeout(() => {
      preloadResources();
    }, 1500);
    return () => {
      clearTimeout(routeTimer);
      clearTimeout(docTimer);
    };
  }, []);

  const title = pageTitles[location.pathname] ?? "";
  const isResourceRoute = location.pathname.startsWith("/resources/");

  return (
    <div className="flex h-dvh w-full bg-background text-foreground overflow-hidden relative">
      <AppSidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        <PageHeader now={now} title={title} />

        {/* Persistent keep-alive Resource Viewer */}
        <div
          className={cn(
            "flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden",
            isResourceRoute
              ? "relative flex"
              : "absolute inset-0 invisible pointer-events-none -z-50",
          )}
        >
          <ResourceViewer />
        </div>

        {/* Regular route pages with animated transitions */}
        <div
          className={cn(
            "flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden",
            isResourceRoute && "hidden",
          )}
        >
          <AnimatedPage key={location.pathname}>
            <Suspense fallback={<RouteSkeletonFallback />}>
              {children}
            </Suspense>
          </AnimatedPage>
        </div>

        <MobileTabBar />
      </div>
      <Suspense fallback={null}>
        <QuickLinksSlider />
        <HrmsReminder />
        <CommandPalette />
      </Suspense>
    </div>
  );
}
