import { useLocation } from "react-router-dom";
import { Shimmer } from "@/components/ui/shimmer";

function ConsoleRouteSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Header & Range Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-lg font-bold text-foreground">Productivity Overview</div>
          <div className="text-xs text-muted-foreground">Real-time indexing & workflow telemetry</div>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl border border-border/60 bg-card p-1">
          {["Today", "7 Days", "30 Days", "All Time"].map((t) => (
            <span key={t} className="px-3 py-1.5 rounded-lg text-xs font-medium">
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Category Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-border/60 bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <span className="block text-xs font-semibold uppercase tracking-wider">Category Metric</span>
                <span className="block text-[11px] text-muted-foreground">Daily average output</span>
              </div>
              <div className="size-9 rounded-xl bg-muted/60" />
            </div>
            <div className="text-3xl font-extrabold font-mono">1,240</div>
            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-muted/60" />
              <div className="flex justify-between text-[11px] font-mono">
                <span>Share 24%</span>
                <span>18 days active</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Matrix + Trend Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-border/60 bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Category Contribution Matrix</span>
            <span className="text-xs font-mono">Top 6</span>
          </div>
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium">Workflow Category {i + 1}</span>
                <div className="flex-1 h-2 rounded-full bg-muted/60 max-w-[180px]" />
                <span className="text-xs font-mono font-bold">320</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold">Daily Output Trend</span>
            <span className="text-xs font-mono">Last 14 days</span>
          </div>
          <div className="h-44 flex items-end justify-between gap-2 pt-4">
            {[45, 72, 60, 88, 66, 94, 52, 78, 84, 68, 90, 74].map((h, i) => (
              <div key={i} className="flex-1 rounded-t-md bg-muted/70" style={{ height: `${h}%` }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function CounterRouteSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-6">
      {/* Hero Summary Card */}
      <div className="rounded-2xl border border-border/65 bg-card p-5 sm:p-6">
        <div className="flex flex-col xl:flex-row xl:items-center gap-6">
          <div className="space-y-3 xl:w-[340px] shrink-0">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-border/60">
                Today&apos;s Session
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-border/60">
                Synced
              </span>
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-5xl font-black font-mono">128</span>
              <span className="text-xs font-mono uppercase tracking-widest">DOCS</span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <span className="h-8 px-3.5 rounded-xl bg-muted inline-flex items-center text-xs font-semibold">
                Copy Count
              </span>
              <span className="h-8 px-3 rounded-xl border border-border/60 inline-flex items-center text-xs">
                Reset
              </span>
            </div>
          </div>
          <div className="flex-1 space-y-3 xl:border-l border-border/45 xl:pl-7">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Category Share Breakdown</span>
              <span className="font-mono">6 active</span>
            </div>
            <div className="h-3 w-full rounded-full bg-muted/70" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="rounded-xl border border-border/50 p-2.5 flex items-center justify-between">
                  <span className="text-xs font-medium">Category {i + 1}</span>
                  <span className="text-xs font-mono font-bold">24</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Active Counter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-border/65 bg-card p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <span className="block text-sm font-bold">Document Category</span>
                <span className="block text-[11px] font-mono">CAT · 18% share</span>
              </div>
              <span className="size-7 rounded-lg bg-muted/60" />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="size-10 rounded-xl border border-border/60" />
              <span className="text-3xl font-black font-mono">24</span>
              <span className="size-10 rounded-xl bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TablePageRouteSkeleton({ statsCount = 4, rows = 7 }: { statsCount?: number; rows?: number }) {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-lg font-bold">Workspace Records</div>
          <div className="text-xs text-muted-foreground">Filtered entries and operational status</div>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-9 w-28 rounded-xl border border-border/60 bg-card inline-block" />
          <span className="h-9 w-32 rounded-xl bg-muted inline-block" />
        </div>
      </div>

      {/* KPI Strip */}
      {statsCount > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: statsCount }).map((_, i) => (
            <div key={i} className="rounded-2xl border border-border/60 bg-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase">Summary Metric</span>
                <span className="size-7 rounded-lg bg-muted/60" />
              </div>
              <div className="text-2xl font-bold font-mono">142</div>
              <div className="text-[11px] text-muted-foreground">Updated today</div>
            </div>
          ))}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-3">
        <div className="h-9 w-64 rounded-xl bg-muted/50" />
        <div className="flex items-center gap-2">
          <div className="h-8 w-20 rounded-lg bg-muted/50" />
          <div className="h-8 w-24 rounded-lg bg-muted/50" />
        </div>
      </div>

      {/* Structural Data Table */}
      <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
        <div data-shimmer-ignore className="grid grid-cols-5 gap-4 px-4 py-3 border-b border-border/60 bg-muted/20 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
          <span>Primary Record</span>
          <span>Details</span>
          <span>Date</span>
          <span>Status</span>
          <span className="text-right">Value</span>
        </div>
        <div className="divide-y divide-border/40">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="grid grid-cols-5 gap-4 items-center px-4 py-3.5">
              <div className="space-y-1">
                <span className="block text-xs font-semibold">Record Entry #{1040 + i}</span>
                <span className="block text-[10px] font-mono">ID-2026-0{i + 1}</span>
              </div>
              <span className="text-xs">Clinical workflow packet</span>
              <span className="text-xs font-mono">Apr {12 - i}, 2026</span>
              <span className="inline-flex w-20 h-5 rounded-full bg-muted/60" />
              <div className="flex justify-end">
                <span className="text-xs font-mono font-bold">48 docs</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CardsGridRouteSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-lg font-bold">Directory & Access</div>
          <div className="text-xs text-muted-foreground">Configured accounts and member profiles</div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-56 rounded-xl border border-border/60 bg-card" />
          <div className="h-9 w-28 rounded-xl bg-muted" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-border/60 bg-card p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-xl bg-muted/60 shrink-0" />
              <div className="space-y-1 flex-1 min-w-0">
                <span className="block text-sm font-semibold">Workspace Item {i + 1}</span>
                <span className="block text-xs text-muted-foreground">Active configuration</span>
              </div>
            </div>
            <div className="rounded-xl border border-border/40 p-3 flex items-center justify-between">
              <span className="text-xs font-mono">Status</span>
              <span className="text-xs font-mono font-bold">Verified</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span>Updated recently</span>
              <span className="h-6 w-16 rounded-lg bg-muted/60" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsRouteSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-6 w-full">
      <div className="flex flex-wrap items-center gap-2 border-b border-border/60 pb-3">
        {["Account & Security", "Preferences", "Categories", "Danger Zone"].map((tab) => (
          <span key={tab} className="px-3.5 py-2 rounded-xl border border-border/50 bg-card text-xs font-medium">
            {tab}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="rounded-2xl border border-border/60 bg-card p-6 space-y-5">
            <div className="space-y-1">
              <span className="block text-base font-bold">Configuration Panel</span>
              <span className="block text-xs text-muted-foreground">Manage personal workspace preferences</span>
            </div>
            <div className="space-y-3">
              <div className="h-10 w-full rounded-xl bg-muted/50" />
              <div className="h-10 w-full rounded-xl bg-muted/50" />
              <div className="h-10 w-2/3 rounded-xl bg-muted/50" />
            </div>
            <div className="pt-2 flex justify-end">
              <span className="h-9 w-28 rounded-xl bg-muted inline-block" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ScenariosRouteSkeleton() {
  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div className="flex items-center gap-2">
        {["Flowcharts", "SOP Scenarios", "Quick Rules"].map((t) => (
          <span key={t} className="px-3.5 py-2 rounded-xl border border-border/60 bg-card text-xs font-semibold">
            {t}
          </span>
        ))}
      </div>
      <div className="rounded-2xl border border-border/60 bg-card p-6 space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border/50 p-4 flex items-start gap-3.5">
            <span className="size-8 rounded-lg bg-muted/60 shrink-0" />
            <div className="space-y-1.5 flex-1">
              <span className="block text-sm font-bold">Clinical Decision Step {i + 1}</span>
              <span className="block text-xs text-muted-foreground">
                Verify patient chart criteria and route document to the designated inbox queue.
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RouteSkeletonFallback({ standalone = false }: { standalone?: boolean }) {
  const { pathname } = useLocation();

  if (standalone) {
    return (
      <div className="min-h-dvh w-full bg-background p-6 sm:p-12">
        <Shimmer loading>
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-mono border border-border/60">
                Legal & Compliance
              </span>
              <div className="text-3xl font-bold">Policy Documentation</div>
              <div className="text-sm text-muted-foreground">Last updated for TrackBasata workspace</div>
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="rounded-2xl border border-border/60 bg-card p-6 space-y-3">
                <div className="text-base font-bold">Section {i + 1} · Operational Standards</div>
                <div className="text-xs text-muted-foreground">
                  Detailed compliance terms, zero-PHI data handling rules, and security commitments.
                </div>
                <div className="h-3 w-4/5 rounded bg-muted/50" />
              </div>
            ))}
          </div>
        </Shimmer>
      </div>
    );
  }

  let content: React.ReactNode;
  if (pathname === "/" || pathname === "/console") {
    content = <ConsoleRouteSkeleton />;
  } else if (pathname === "/counter") {
    content = <CounterRouteSkeleton />;
  } else if (pathname === "/log") {
    content = <TablePageRouteSkeleton statsCount={0} rows={8} />;
  } else if (pathname === "/facilities") {
    content = <TablePageRouteSkeleton statsCount={0} rows={8} />;
  } else if (pathname === "/tracker" || pathname === "/fax-tracker" || pathname === "/overtime" || pathname === "/report") {
    content = <TablePageRouteSkeleton statsCount={4} rows={6} />;
  } else if (pathname === "/vault" || pathname === "/team") {
    content = <CardsGridRouteSkeleton />;
  } else if (pathname === "/settings") {
    content = <SettingsRouteSkeleton />;
  } else if (pathname === "/scenarios") {
    content = <ScenariosRouteSkeleton />;
  } else {
    content = <ConsoleRouteSkeleton />;
  }

  return (
    <div className="flex-1 min-h-0 overflow-hidden">
      <Shimmer loading>{content}</Shimmer>
    </div>
  );
}
