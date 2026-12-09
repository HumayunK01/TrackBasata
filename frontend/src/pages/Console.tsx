import { lazy, Suspense, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Download, LineChart } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { useDailyLogs } from "@/hooks/useDailyLogs";
import { useCategories, type Category } from "@/hooks/useCategories";
import {
  useTeamProfiles,
  useTeamProductivityRangeSummary,
  useTeamProductivitySummary,
  type TeamProductivitySummary,
} from "@/hooks/useTeamData";
import { useAuth } from "@/hooks/useAuth";
import { useIsAdmin, useProfile, type Profile } from "@/hooks/useProfile";
import { useFaxResolvedByDay, FAX_CATEGORY_KEY, FAX_CATEGORY_LABEL } from "@/hooks/useFaxTracker";
import { useIndexableResolvedByDay, INDEXABLE_CATEGORY_KEY, INDEXABLE_CATEGORY_LABEL } from "@/hooks/useIndexableTracker";
import { isoDate, totalForLog } from "@/types/log";
import { colorForKey } from "@/lib/cat-colors";
import { downloadTeamCategoryTotalsPDF, formatUSDate } from "@/lib/log-utils";
import { cn } from "@/lib/utils";
import { FigHeader, Panel, CategoryStatCard, EmptyState } from "@/components/ar/industrial";
import { CategoryContributionMatrix, isConsoleExcludedCategory } from "@/components/ar/dashboard/CategoryContributionMatrix";

const Charts = lazy(() => import("@/components/ar/Charts").then((m) => ({ default: m.Charts })));

function DocumentDoodle({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 80 84"
      fill="none"
      aria-hidden="true"
      style={{ color }}
      className="pointer-events-none select-none absolute -right-2 top-3 size-20 rotate-6 opacity-[0.12] dark:opacity-[0.16] transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3"
    >
      {/* Back tilted sheet */}
      <path
        d="M24 13 L56 9.5 Q60 9 60.5 13 L65 59 Q65.5 63 61.5 63.5 L53 64.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1 0"
        opacity="0.55"
      />
      {/* Front hand-drawn document with folded corner */}
      <path
        d="M13 18 C13 15 15 13.5 18 13.5 L40 13.5 L53 26.5 L53 67.5 C53 70.5 51 72 48 72 L18 72 C15 72 13 70.5 13 67.5 Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Dog-ear fold */}
      <path
        d="M40 13.5 L40 23 C40 25.2 41.3 26.5 43.5 26.5 L53 26.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Sketchy doodle text lines */}
      <path
        d="M21 34 Q27 32.8 34 34"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M21 42.5 Q32 43.8 44 42.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M21 51 Q28 50 35 51.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Little doodle check stamp */}
      <circle cx="41.5" cy="59.5" r="6" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M38.8 59.6 L40.7 61.5 L44.4 57.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const ADMIN_TEAM_CATEGORY_KEYS = [
  "moved_to_indexing",
  "moved_to_referral",
  "worked_on_indexing",
  "ekg",
  "cath_lab",
  "roi",
  "worked_on_outbox",
  "worked_on_clinical_document",
  "faxed_to_sharecare_for_processing",
  "fax_back",
] as const;

const ADMIN_CATEGORY_DEFAULT_LABELS: Record<(typeof ADMIN_TEAM_CATEGORY_KEYS)[number], string> = {
  moved_to_indexing: "Moved to Indexing",
  moved_to_referral: "Moved to Referral",
  worked_on_indexing: "Worked on Indexing",
  ekg: "EKG",
  cath_lab: "Cath Lab",
  roi: "ROI",
  worked_on_outbox: "Worked on Outbox",
  worked_on_clinical_document: "Worked on Clinical Document",
  faxed_to_sharecare_for_processing: "Faxed to Sharecare for Processing",
  fax_back: "Fax Back",
};

export interface AdminTeamCategoryCardItem {
  key: string;
  label: string;
  total: number;
  topContributorName: string | null;
  topContributorCount: number;
}

export function computeAdminTeamCategoryTotals(
  teamSummaries: TeamProductivitySummary[],
  categories: Category[],
  profiles: Profile[],
): { items: AdminTeamCategoryCardItem[]; grandTotal: number } {
  const catMap = new Map(categories.map((c) => [c.key, c]));
  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const items = ADMIN_TEAM_CATEGORY_KEYS.map((key) => {
    let total = 0;
    let activeTopUserId: string | null = null;
    let activeTopCount = 0;
    let overallTopUserId: string | null = null;
    let overallTopCount = 0;

    for (const summary of teamSummaries) {
      const count = summary.category_totals?.[key] ?? 0;
      if (typeof count === "number" && count > 0) {
        total += count;
        if (count > overallTopCount) {
          overallTopCount = count;
          overallTopUserId = summary.user_id;
        }
        const isDisabled = Boolean(profileMap.get(summary.user_id)?.is_disabled);
        if (!isDisabled && count > activeTopCount) {
          activeTopCount = count;
          activeTopUserId = summary.user_id;
        }
      }
    }

    const chosenUserId = activeTopUserId ?? overallTopUserId;
    const topContributorCount = activeTopUserId ? activeTopCount : overallTopCount;
    const prof = chosenUserId ? profileMap.get(chosenUserId) : undefined;
    const topContributorName = chosenUserId
      ? (prof ? `${prof.first_name || ""} ${prof.last_name || ""}`.trim() : "") || "Team member"
      : null;

    return {
      key,
      label: catMap.get(key)?.label || ADMIN_CATEGORY_DEFAULT_LABELS[key],
      total,
      topContributorName,
      topContributorCount,
    };
  })
    .filter((item) => item.total > 0)
    .sort((a, b) => b.total - a.total);

  return {
    grandTotal: items.reduce((sum, item) => sum + item.total, 0),
    items,
  };
}

export type AdminPeriodMode = "all" | "day" | "week" | "month" | "year" | "range";

export interface AdminPeriodFilterState {
  mode: AdminPeriodMode;
  day: string; // YYYY-MM-DD
  weekOffset: number; // 0 = current week, -1 = last week, etc.
  monthIndex: number; // 0..11
  monthYear: number;
  year: number;
  rangeStart: string;
  rangeEnd: string;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const ADMIN_FILTER_TABS: { id: AdminPeriodMode; label: string }[] = [
  { id: "all", label: "All Time" },
  { id: "day", label: "Date" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
  { id: "range", label: "Custom" },
];

function shiftIsoDate(iso: string, deltaDays: number): string {
  const dt = new Date(`${iso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function formatReadableIso(iso: string, includeYear = true): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  return dt.toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "numeric" } : {}),
  });
}

export function resolveAdminPeriodRange(
  filter: AdminPeriodFilterState,
  todayIso: string,
): { start: string | null; end: string | null; subtitle: string; weekLabel?: string } {
  if (filter.mode === "all") {
    return {
      start: null,
      end: null,
      subtitle: "All-time work completed by everyone on the team",
    };
  }

  if (filter.mode === "day") {
    const label =
      filter.day === todayIso
        ? `Today (${formatReadableIso(filter.day)})`
        : formatReadableIso(filter.day);
    return {
      start: filter.day,
      end: filter.day,
      subtitle: `Team work completed on ${label}`,
    };
  }

  if (filter.mode === "week") {
    const anchor = new Date(`${todayIso}T00:00:00Z`);
    const dow = anchor.getUTCDay();
    const mondayDelta = dow === 0 ? -6 : 1 - dow;
    const start = shiftIsoDate(todayIso, mondayDelta + filter.weekOffset * 7);
    const end = shiftIsoDate(start, 6);
    const sameYear = start.slice(0, 4) === end.slice(0, 4);
    const weekLabel = `${formatReadableIso(start, !sameYear)} – ${formatReadableIso(end, true)}`;
    return {
      start,
      end,
      weekLabel,
      subtitle: `Team work completed ${weekLabel}`,
    };
  }

  if (filter.mode === "month") {
    const mm = String(filter.monthIndex + 1).padStart(2, "0");
    const lastDay = new Date(Date.UTC(filter.monthYear, filter.monthIndex + 1, 0)).getUTCDate();
    const start = `${filter.monthYear}-${mm}-01`;
    const end = `${filter.monthYear}-${mm}-${String(lastDay).padStart(2, "0")}`;
    return {
      start,
      end,
      subtitle: `Team work completed in ${MONTH_NAMES[filter.monthIndex]} ${filter.monthYear}`,
    };
  }

  if (filter.mode === "year") {
    return {
      start: `${filter.year}-01-01`,
      end: `${filter.year}-12-31`,
      subtitle: `Team work completed in ${filter.year}`,
    };
  }

  const [start, end] =
    filter.rangeStart <= filter.rangeEnd
      ? [filter.rangeStart, filter.rangeEnd]
      : [filter.rangeEnd, filter.rangeStart];
  return {
    start,
    end,
    subtitle: `Team work completed ${formatReadableIso(start)} – ${formatReadableIso(end)}`,
  };
}

const CONSOLE_TEMPLATE_CARDS = [
  { key: "moved_to_indexing", label: "Moved to Indexing", value: 4280, share: 36, sparkline: [18, 24, 21, 29, 26, 32, 28], todayCount: 24 },
  { key: "ekg", label: "EKG", value: 3120, share: 26, sparkline: [14, 19, 17, 22, 20, 25, 21], todayCount: 18 },
  { key: "worked_on_indexing", label: "Worked on Indexing", value: 1840, share: 15, sparkline: [9, 12, 11, 15, 13, 16, 14], todayCount: 11 },
  { key: "fax_back", label: "Fax Back", value: 1190, share: 10, sparkline: [6, 8, 7, 10, 9, 11, 8], todayCount: 7 },
  { key: "roi", label: "ROI", value: 860, share: 7, sparkline: [4, 6, 5, 7, 6, 8, 5], todayCount: 5 },
  { key: "worked_on_outbox", label: "Worked on Outbox", value: 640, share: 6, sparkline: [3, 5, 4, 6, 5, 7, 4], todayCount: 4 },
];

const Console = () => {
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  const { data: profile } = useProfile();
  const { data: logs = [], isLoading } = useDailyLogs();
  const { data: categories = [] } = useCategories();
  const { data: teamProfiles = [], isLoading: isProfilesLoading } = useTeamProfiles();
  const { data: teamSummaries = [], isLoading: isTeamLoading } = useTeamProductivitySummary();
  const { data: faxByDay = {} } = useFaxResolvedByDay();
  const { data: indexableByDay = {} } = useIndexableResolvedByDay();

  const effectiveProfiles = useMemo(() => {
    if (teamProfiles.length > 0) return teamProfiles;
    if (profile) return [profile];
    return [];
  }, [teamProfiles, profile]);

  const todayIso = isoDate();
  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = todayIso.split("-").map(Number);
    return [y, m - 1] as const;
  }, [todayIso]);

  const [adminFilter, setAdminFilter] = useState<AdminPeriodFilterState>(() => {
    const nowIso = isoDate();
    const [y, m] = nowIso.split("-").map(Number);
    return {
      mode: "all",
      day: nowIso,
      weekOffset: 0,
      monthIndex: m - 1,
      monthYear: y,
      year: y,
      rangeStart: shiftIsoDate(nowIso, -6),
      rangeEnd: nowIso,
    };
  });

  const periodRange = useMemo(
    () => resolveAdminPeriodRange(adminFilter, todayIso),
    [adminFilter, todayIso],
  );

  const { data: rangeSummaries = [], isLoading: isRangeLoading } =
    useTeamProductivityRangeSummary(periodRange.start, periodRange.end);

  const activeTeamSummaries = adminFilter.mode === "all" ? teamSummaries : rangeSummaries;
  const isAdminSummariesLoading =
    adminFilter.mode === "all"
      ? isTeamLoading && teamSummaries.length === 0
      : isRangeLoading;

  const adminTeamStats = useMemo(
    () => computeAdminTeamCategoryTotals(activeTeamSummaries, categories, effectiveProfiles),
    [activeTeamSummaries, categories, effectiveProfiles],
  );

  const yearOptions = useMemo(() => {
    const minYear = Math.min(2024, adminFilter.year, adminFilter.monthYear, todayYear - 3);
    const list: number[] = [];
    for (let y = todayYear; y >= minYear; y--) list.push(y);
    return list;
  }, [todayYear, adminFilter.year, adminFilter.monthYear]);

  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const handleExportAdminTotalsPdf = async () => {
    if (adminTeamStats.items.length === 0 || isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      let periodLabel = "All Time";
      let filename = "team-totals-all-time.pdf";

      if (adminFilter.mode === "day" && periodRange.start) {
        periodLabel = formatUSDate(periodRange.start);
        filename = `team-totals-${periodRange.start}.pdf`;
      } else if (adminFilter.mode === "week" && periodRange.start && periodRange.end) {
        periodLabel = `${formatUSDate(periodRange.start)} to ${formatUSDate(periodRange.end)} (Week)`;
        filename = `team-totals-week-${periodRange.start}-to-${periodRange.end}.pdf`;
      } else if (adminFilter.mode === "month") {
        const mm = String(adminFilter.monthIndex + 1).padStart(2, "0");
        periodLabel = `${MONTH_NAMES[adminFilter.monthIndex]} ${adminFilter.monthYear}`;
        filename = `team-totals-${adminFilter.monthYear}-${mm}.pdf`;
      } else if (adminFilter.mode === "year") {
        periodLabel = `Year ${adminFilter.year}`;
        filename = `team-totals-${adminFilter.year}.pdf`;
      } else if (adminFilter.mode === "range" && periodRange.start && periodRange.end) {
        periodLabel = `${formatUSDate(periodRange.start)} to ${formatUSDate(periodRange.end)}`;
        filename = `team-totals-${periodRange.start}-to-${periodRange.end}.pdf`;
      }

      const exportedBy =
        [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || undefined;

      await downloadTeamCategoryTotalsPDF({
        items: adminTeamStats.items,
        grandTotal: adminTeamStats.grandTotal,
        periodLabel,
        filename,
        exportedBy,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const visibleCategories = useMemo(() => {
    return categories.filter((c) => !isConsoleExcludedCategory(c.key, c.label));
  }, [categories]);

  const stats = useMemo(() => {
    const today = isoDate();
    const working = logs.filter((l) => !l.is_off_day);
    const sortedWorking = [...working].sort((a, b) => a.log_date.localeCompare(b.log_date));
    const recent14 = sortedWorking.slice(-14);
    const todayLog = logs.find((l) => l.log_date === today);

    const categoryTotals = visibleCategories
      .map((c) => {
        const val = working.reduce((s, l) => s + ((l.counts ?? {})[c.key] ?? 0), 0);
        const sparkline = recent14.map((l) => (l.counts ?? {})[c.key] ?? 0);
        const todayCount = todayLog ? (todayLog.counts ?? {})[c.key] ?? 0 : 0;
        return {
          key: c.key,
          label: c.label,
          value: val,
          sparkline,
          todayCount,
        };
      })
      .filter((c) => c.value > 0);

    const faxTotal = Object.values(faxByDay).reduce((s, n) => s + n, 0);
    if (faxTotal > 0) {
      categoryTotals.push({
        key: FAX_CATEGORY_KEY,
        label: FAX_CATEGORY_LABEL,
        value: faxTotal,
        sparkline: recent14.map((l) => faxByDay[l.log_date] ?? 0),
        todayCount: faxByDay[today] ?? 0,
      });
    }

    const indexableTotal = Object.values(indexableByDay).reduce((s, n) => s + n, 0);
    if (indexableTotal > 0) {
      categoryTotals.push({
        key: INDEXABLE_CATEGORY_KEY,
        label: INDEXABLE_CATEGORY_LABEL,
        value: indexableTotal,
        sparkline: recent14.map((l) => indexableByDay[l.log_date] ?? 0),
        todayCount: indexableByDay[today] ?? 0,
      });
    }

    const grandTotal = categoryTotals.reduce((s, c) => s + c.value, 0);
    const maxVal = Math.max(...categoryTotals.map((c) => c.value), 1);

    return {
      todayLog,
      todayTotal: todayLog ? totalForLog(todayLog) : 0,
      categoryTotals: categoryTotals.map((c) => ({
        ...c,
        share: grandTotal > 0 ? (c.value / grandTotal) * 100 : 0,
        relativeShare: (c.value / maxVal) * 100,
      })),
      workingCount: working.length,
    };
  }, [logs, categories, faxByDay, indexableByDay]);

  const isEmpty = !isLoading && logs.length === 0;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 sm:py-6 relative z-[1] [overscroll-behavior-y:contain]">
        <div className="w-full space-y-6 sm:space-y-8">

          {/* ── Admin Team-Wide Category Totals (Categories 1–10) ── */}
          {isAdmin && (
            <section>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                  <h2 className="font-heading text-sm font-semibold text-foreground">
                    Team Totals by Category
                  </h2>
                  <span className="text-[11px] text-muted-foreground font-medium">
                    {periodRange.subtitle}
                  </span>
                  <span className="hidden sm:block flex-1 h-px bg-border/50" />
                </div>
                {!isAdminSummariesLoading && (adminFilter.mode !== "all" || adminTeamStats.grandTotal > 0) && (
                  <span className="text-[11px] font-mono font-semibold tabular-nums px-2.5 py-1 rounded-lg bg-card border border-border/70 text-foreground shrink-0">
                    {adminTeamStats.grandTotal.toLocaleString()} Docs total completed
                  </span>
                )}
              </div>

              {/* ── Period Filter Toolbar (All Time / Date / Week / Month / Year / Custom) ── */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="overflow-x-auto no-scrollbar max-w-full">
                  <div
                    role="tablist"
                    aria-label="Filter team totals by period"
                    className="inline-flex h-9 items-center gap-0.5 rounded-xl border border-border/70 bg-background/90 dark:bg-black/35 p-1 shadow-2xs"
                  >
                    {ADMIN_FILTER_TABS.map((tab) => {
                      const active = adminFilter.mode === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setAdminFilter((prev) => ({ ...prev, mode: tab.id }))}
                          className={cn(
                            "h-full shrink-0 rounded-lg px-2.5 text-xs transition-colors select-none cursor-pointer inline-flex items-center",
                            active
                              ? "bg-card dark:bg-white/[0.09] text-foreground font-semibold border border-border/80 dark:border-white/12 shadow-2xs"
                              : "text-muted-foreground hover:text-foreground font-medium border border-transparent",
                          )}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 ml-auto">
                {adminFilter.mode === "day" && (
                  <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-border/70 bg-background/90 dark:bg-black/35 px-1.5 shadow-2xs">
                    <button
                      type="button"
                      aria-label="Previous day"
                      onClick={() =>
                        setAdminFilter((s) => ({ ...s, day: shiftIsoDate(s.day, -1) }))
                      }
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
                    >
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <CalendarDays className="size-3.5 text-primary shrink-0 ml-0.5" />
                    <input
                      type="date"
                      aria-label="Filter date"
                      value={adminFilter.day}
                      max={todayIso}
                      onChange={(e) => {
                        if (e.target.value) {
                          setAdminFilter((s) => ({ ...s, day: e.target.value }));
                        }
                      }}
                      className="bg-transparent border-0 text-foreground text-xs font-mono tabular-nums focus:outline-none cursor-pointer w-[114px]"
                    />
                    <button
                      type="button"
                      aria-label="Next day"
                      disabled={adminFilter.day >= todayIso}
                      onClick={() =>
                        setAdminFilter((s) => ({ ...s, day: shiftIsoDate(s.day, 1) }))
                      }
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronRight className="size-3.5" />
                    </button>
                    {adminFilter.day !== todayIso && (
                      <button
                        type="button"
                        onClick={() => setAdminFilter((s) => ({ ...s, day: todayIso }))}
                        className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-primary/10 text-primary hover:bg-primary/15 cursor-pointer"
                      >
                        Today
                      </button>
                    )}
                  </div>
                )}

                {adminFilter.mode === "week" && (
                  <div className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/70 bg-background/90 dark:bg-black/35 px-1.5 shadow-2xs">
                    <button
                      type="button"
                      aria-label="Previous week"
                      onClick={() =>
                        setAdminFilter((s) => ({ ...s, weekOffset: s.weekOffset - 1 }))
                      }
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
                    >
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <CalendarDays className="size-3.5 text-primary shrink-0" />
                    <span className="text-xs font-mono tabular-nums text-foreground px-1">
                      {periodRange.weekLabel}
                    </span>
                    <button
                      type="button"
                      aria-label="Next week"
                      disabled={adminFilter.weekOffset >= 0}
                      onClick={() =>
                        setAdminFilter((s) => ({ ...s, weekOffset: s.weekOffset + 1 }))
                      }
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronRight className="size-3.5" />
                    </button>
                    {adminFilter.weekOffset !== 0 && (
                      <button
                        type="button"
                        onClick={() => setAdminFilter((s) => ({ ...s, weekOffset: 0 }))}
                        className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-primary/10 text-primary hover:bg-primary/15 cursor-pointer"
                      >
                        This Week
                      </button>
                    )}
                  </div>
                )}

                {adminFilter.mode === "month" && (
                  <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-border/70 bg-background/90 dark:bg-black/35 px-1.5 shadow-2xs">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() =>
                        setAdminFilter((s) => {
                          const prevMonth = s.monthIndex === 0 ? 11 : s.monthIndex - 1;
                          const prevYear = s.monthIndex === 0 ? s.monthYear - 1 : s.monthYear;
                          return { ...s, monthIndex: prevMonth, monthYear: prevYear };
                        })
                      }
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
                    >
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <select
                      aria-label="Select month"
                      value={adminFilter.monthIndex}
                      onChange={(e) =>
                        setAdminFilter((s) => ({ ...s, monthIndex: Number(e.target.value) }))
                      }
                      className="bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer px-1"
                    >
                      {MONTH_NAMES.map((name, idx) => (
                        <option key={name} value={idx} className="bg-popover text-popover-foreground">
                          {name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Select year for month"
                      value={adminFilter.monthYear}
                      onChange={(e) =>
                        setAdminFilter((s) => ({ ...s, monthYear: Number(e.target.value) }))
                      }
                      className="bg-transparent text-xs font-mono tabular-nums text-foreground focus:outline-none cursor-pointer px-1"
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y} className="bg-popover text-popover-foreground">
                          {y}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label="Next month"
                      disabled={
                        adminFilter.monthYear > todayYear ||
                        (adminFilter.monthYear === todayYear && adminFilter.monthIndex >= todayMonth)
                      }
                      onClick={() =>
                        setAdminFilter((s) => {
                          const nextMonth = s.monthIndex === 11 ? 0 : s.monthIndex + 1;
                          const nextYear = s.monthIndex === 11 ? s.monthYear + 1 : s.monthYear;
                          return { ...s, monthIndex: nextMonth, monthYear: nextYear };
                        })
                      }
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                )}

                {adminFilter.mode === "year" && (
                  <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-border/70 bg-background/90 dark:bg-black/35 px-1.5 shadow-2xs">
                    <button
                      type="button"
                      aria-label="Previous year"
                      onClick={() => setAdminFilter((s) => ({ ...s, year: s.year - 1 }))}
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
                    >
                      <ChevronLeft className="size-3.5" />
                    </button>
                    <select
                      aria-label="Select year"
                      value={adminFilter.year}
                      onChange={(e) =>
                        setAdminFilter((s) => ({ ...s, year: Number(e.target.value) }))
                      }
                      className="bg-transparent text-xs font-mono font-semibold tabular-nums text-foreground focus:outline-none cursor-pointer px-2"
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y} className="bg-popover text-popover-foreground">
                          {y}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      aria-label="Next year"
                      disabled={adminFilter.year >= todayYear}
                      onClick={() => setAdminFilter((s) => ({ ...s, year: s.year + 1 }))}
                      className="size-6 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    >
                      <ChevronRight className="size-3.5" />
                    </button>
                  </div>
                )}

                {adminFilter.mode === "range" && (
                  <div className="inline-flex h-9 items-center gap-2 rounded-xl border border-border/70 bg-background/90 dark:bg-black/35 px-3 shadow-2xs">
                    <CalendarDays className="size-3.5 text-primary shrink-0" />
                    <div className="flex items-center gap-1.5 text-xs font-mono">
                      <span className="text-muted-foreground/65 hidden sm:inline text-[11px]">From</span>
                      <input
                        type="date"
                        aria-label="Range start date"
                        value={adminFilter.rangeStart}
                        max={todayIso}
                        onChange={(e) => {
                          if (e.target.value) {
                            setAdminFilter((s) => ({ ...s, rangeStart: e.target.value }));
                          }
                        }}
                        className="bg-transparent border-0 text-foreground text-xs font-mono tabular-nums focus:outline-none cursor-pointer w-[112px]"
                      />
                      <span className="text-muted-foreground/40">→</span>
                      <span className="text-muted-foreground/65 hidden sm:inline text-[11px]">To</span>
                      <input
                        type="date"
                        aria-label="Range end date"
                        value={adminFilter.rangeEnd}
                        max={todayIso}
                        onChange={(e) => {
                          if (e.target.value) {
                            setAdminFilter((s) => ({ ...s, rangeEnd: e.target.value }));
                          }
                        }}
                        className="bg-transparent border-0 text-foreground text-xs font-mono tabular-nums focus:outline-none cursor-pointer w-[112px]"
                      />
                    </div>
                  </div>
                )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportAdminTotalsPdf}
                    disabled={
                      isAdminSummariesLoading ||
                      (isProfilesLoading && teamProfiles.length === 0) ||
                      adminTeamStats.items.length === 0 ||
                      isExportingPdf
                    }
                    className="h-9 px-3.5 rounded-xl font-medium border-border/70 bg-background/90 dark:bg-black/35 hover:bg-muted/60 shrink-0 text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Download className="size-3.5 text-muted-foreground" />
                    <span>{isExportingPdf ? "Exporting…" : "Export PDF"}</span>
                  </Button>
                </div>
              </div>

              {isAdminSummariesLoading || (isProfilesLoading && teamProfiles.length === 0) ? (
                <Shimmer loading>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                    {CONSOLE_TEMPLATE_CARDS.slice(0, 5).map((c) => (
                      <div
                        key={c.key}
                        className="rounded-2xl border border-border/65 bg-card/80 p-4 space-y-3"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium">{c.label}</span>
                        </div>
                        <div>
                          <div className="flex items-baseline gap-1.5">
                            <span className="text-2xl font-bold font-mono">{c.value.toLocaleString()}</span>
                            <span className="text-xs font-semibold text-muted-foreground">Docs</span>
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-1">completed by team</div>
                        </div>
                        <div className="pt-2.5 border-t border-border/50 text-[11px]">
                          <div>Most by Team member</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Shimmer>
              ) : adminTeamStats.items.length === 0 ? (
                <div className="py-8 text-center text-xs text-muted-foreground border border-border/50 rounded-2xl bg-card">
                  {adminFilter.mode === "all"
                    ? "No team work recorded in these categories yet."
                    : "No team work recorded in these categories for this period."}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
                  {adminTeamStats.items.map((c) => {
                    const color = colorForKey(c.key);
                    return (
                      <div
                        key={c.key}
                        className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border/65 bg-card/80 p-4 shadow-2xs transition-colors duration-150 hover:border-border"
                      >
                        <DocumentDoodle color={color} />

                        <div className="relative z-10">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="size-2 rounded-full shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <p
                              className="text-xs font-semibold text-foreground/90 truncate tracking-tight"
                              title={c.label}
                            >
                              {c.label}
                            </p>
                          </div>

                          <div className="mt-3">
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight text-foreground leading-none">
                                {c.total.toLocaleString()}
                              </span>
                              <span className="text-xs font-semibold text-muted-foreground">
                                Docs
                              </span>
                            </div>
                            <p className="mt-1.5 text-[11px] text-muted-foreground leading-none">
                              completed by team
                            </p>
                          </div>
                        </div>

                        {c.topContributorName && (
                          <p
                            className="relative z-10 mt-3 pt-2.5 border-t border-border/50 text-[11px] text-muted-foreground truncate"
                            title={`Most completed by ${c.topContributorName} (${c.topContributorCount.toLocaleString()})`}
                          >
                            Most by{" "}
                            <span className="font-medium text-foreground/90">
                              {c.topContributorName}
                            </span>{" "}
                            <span className="font-mono tabular-nums">
                              ({c.topContributorCount.toLocaleString()})
                            </span>
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ── Category breakdown ── */}
          <section>
            <FigHeader title="Cumulative by Category" />
            {isLoading ? (
              <Shimmer loading>
                <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(168px,1fr))] sm:[grid-template-columns:repeat(auto-fill,minmax(188px,1fr))]">
                  {CONSOLE_TEMPLATE_CARDS.map((c) => (
                    <CategoryStatCard
                      key={c.key}
                      label={c.label}
                      value={c.value}
                      color={colorForKey(c.key)}
                      share={c.share}
                      sparkline={c.sparkline}
                      todayCount={c.todayCount}
                    />
                  ))}
                </div>
              </Shimmer>
            ) : stats.categoryTotals.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground border border-border/50 rounded-2xl bg-card">
                No category contributions recorded yet.
              </div>
            ) : (
              <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(168px,1fr))] sm:[grid-template-columns:repeat(auto-fill,minmax(188px,1fr))]">
                {[...stats.categoryTotals]
                  .sort((a, b) => b.value - a.value)
                  .map((c) => (
                    <CategoryStatCard
                      key={c.key}
                      label={c.label}
                      value={c.value}
                      color={colorForKey(c.key)}
                      share={c.share}
                      sparkline={c.sparkline}
                      todayCount={c.todayCount}
                    />
                  ))}
              </div>
            )}
          </section>

          {/* ── Team Category Contributor Attribution ── */}
          {!isEmpty && (
            <section>
              <FigHeader title="Team Work Breakdown" sub="See who worked on each category and how much each person completed" />
              <Shimmer loading={isLoading}>
                <CategoryContributionMatrix
                  categories={
                    isLoading
                      ? CONSOLE_TEMPLATE_CARDS.map((c, idx) => ({
                          key: c.key,
                          label: c.label,
                          short: c.label.slice(0, 6).toUpperCase(),
                          position: idx,
                        }))
                      : visibleCategories
                  }
                  teamSummaries={teamSummaries}
                  logs={teamSummaries.length === 0 ? logs : undefined}
                  profiles={effectiveProfiles}
                  currentUserId={user?.id}
                />
              </Shimmer>
            </section>
          )}

          {/* ── Charts ── */}
          <section>
            <FigHeader title="Trends & Breakdown" />
            {isLoading ? (
              <Shimmer loading>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  {["DAILY VOLUME", "CATEGORY MIX", "WEEKDAY PACE", "CUMULATIVE GROWTH"].map((tag, i) => (
                    <Panel key={tag} tag={tag} className={i === 0 || i === 3 ? "lg:col-span-2" : ""}>
                      <div className="h-[208px] flex flex-col justify-between">
                        <div className="flex items-center justify-between text-xs">
                          <span>14-day working window</span>
                          <span>Avg 68 docs / shift</span>
                        </div>
                        <div className="grid grid-cols-7 items-end gap-2 h-36 pt-4">
                          {[52, 78, 64, 92, 70, 86, 95].map((h, barIdx) => (
                            <div
                              key={barIdx}
                              className="w-full rounded-t-md"
                              style={{ height: `${h}%` }}
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span>Mon</span>
                          <span>Wed</span>
                          <span>Fri</span>
                        </div>
                      </div>
                    </Panel>
                  ))}
                </div>
              </Shimmer>
            ) : isEmpty ? (
              <Panel tag="CHART">
                <EmptyState
                  icon={LineChart}
                  title="No Trends Yet"
                  hint="Charts appear once you have logged days."
                />
              </Panel>
            ) : (
              <Suspense fallback={null}><Charts logs={logs} categories={visibleCategories.filter((c) => stats.categoryTotals.some((t) => t.key === c.key))} /></Suspense>
            )}
          </section>

        </div>
      </main>
    </div>
  );
};

export default Console;

