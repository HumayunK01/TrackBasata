import { lazy, Suspense, useMemo } from "react";
import { LineChart } from "@/components/ui/icons";
import { Shimmer } from "@/components/ui/shimmer";
import { useDailyLogs } from "@/hooks/useDailyLogs";
import { useCategories } from "@/hooks/useCategories";
import { useTeamProfiles, useTeamProductivitySummary } from "@/hooks/useTeamData";
import { useAuth } from "@/hooks/useAuth";
import { useProfile } from "@/hooks/useProfile";
import { useFaxResolvedByDay, FAX_CATEGORY_KEY, FAX_CATEGORY_LABEL } from "@/hooks/useFaxTracker";
import { useIndexableResolvedByDay, INDEXABLE_CATEGORY_KEY, INDEXABLE_CATEGORY_LABEL } from "@/hooks/useIndexableTracker";
import { isoDate, totalForLog } from "@/types/log";
import { colorForKey } from "@/lib/cat-colors";
import { FigHeader, Panel, CategoryStatCard, EmptyState } from "@/components/ar/industrial";
import { CategoryContributionMatrix, isConsoleExcludedCategory } from "@/components/ar/dashboard/CategoryContributionMatrix";

const Charts = lazy(() => import("@/components/ar/Charts").then((m) => ({ default: m.Charts })));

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
  const { data: profile } = useProfile();
  const { data: logs = [], isLoading } = useDailyLogs();
  const { data: categories = [] } = useCategories();
  const { data: teamProfiles = [] } = useTeamProfiles();
  const { data: teamSummaries = [] } = useTeamProductivitySummary();
  const { data: faxByDay = {} } = useFaxResolvedByDay();
  const { data: indexableByDay = {} } = useIndexableResolvedByDay();

  const effectiveProfiles = useMemo(() => {
    if (teamProfiles.length > 0) return teamProfiles;
    if (profile) return [profile];
    return [];
  }, [teamProfiles, profile]);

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

