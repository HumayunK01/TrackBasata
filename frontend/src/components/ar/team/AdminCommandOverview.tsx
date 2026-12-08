import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  FileText,
  TrendingUp,
  TrendingDown,
  Users,
  Calendar,
  Flame,
  Clock,
  Layers,
  ArrowUpRight,
  Activity,
  Award,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatShortDate } from "@/types/log";
import {
  OPERATIONAL_FLOWS,
  type AdminIntelligenceResult,
} from "@/hooks/useAdminTeamIntelligence";

interface AdminCommandOverviewProps {
  intel: AdminIntelligenceResult;
  onSelectMonth: (monthKey: string) => void;
  onJumpSection: (section: "monthly" | "documents" | "peaks" | "workforce") => void;
  onSelectMember: (userId: string) => void;
}

export const AdminCommandOverview = React.memo(function AdminCommandOverview({
  intel,
  onSelectMonth,
  onJumpSection,
  onSelectMember,
}: AdminCommandOverviewProps) {
  const [chartMode, setChartMode] = useState<"stacked-flows" | "total">("stacked-flows");
  const { kpis, allMonthsLedger, flows, documents, peakDays, memberMatrix } = intel;

  // Chronological oldest -> newest for chart (up to last 12 months)
  const monthlyChartData = useMemo(() => {
    return [...allMonthsLedger]
      .slice(0, 12)
      .reverse()
      .map((m) => ({
        monthKey: m.monthKey,
        label: m.shortLabel,
        fullLabel: m.fullLabel,
        totalDocs: m.totalDocs,
        momDeltaPct: m.momDeltaPct,
        workingDays: m.workingDays,
        clinicDailyAvg: m.clinicDailyAvg,
        activeAssociates: m.activeAssociates,
        topDoc: m.topDocument?.label ?? "—",
        intake: m.byFlow.intake,
        indexing: m.byFlow.indexing,
        diagnostics: m.byFlow.diagnostics,
        roi: m.byFlow.roi,
        outbound: m.byFlow.outbound,
      }));
  }, [allMonthsLedger]);

  const activeTodayMembers = useMemo(
    () => memberMatrix.filter((m) => m.activeToday).sort((a, b) => b.todayDocs - a.todayDocs),
    [memberMatrix],
  );

  const maxDocTotal = Math.max(1, documents[0]?.totalDocs ?? 1);

  return (
    <div className="space-y-5">
      {/* ── 1. Six-Metric Executive Telemetry Strip ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {/* Card 1: Total Received / Processed */}
        <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground">Total Documents</h3>
            <span className="size-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 grid place-items-center shrink-0">
              <FileText className="size-3.5" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
                {kpis.totalDocs.toLocaleString()}
              </span>
              {kpis.periodDeltaPct !== null && (
                <span
                  className={cn(
                    "inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded-md",
                    kpis.periodDeltaPct >= 0
                      ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                      : "bg-rose-500/12 text-rose-600 dark:text-rose-400",
                  )}
                >
                  {kpis.periodDeltaPct >= 0 ? (
                    <TrendingUp className="size-3" />
                  ) : (
                    <TrendingDown className="size-3" />
                  )}
                  {kpis.periodDeltaPct >= 0 ? `+${kpis.periodDeltaPct}%` : `${kpis.periodDeltaPct}%`}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 font-mono tabular-nums">
              {kpis.totalDocumentTypesActive} doc types · {kpis.uniqueWorkingDates} clinic days
            </p>
          </div>
        </div>

        {/* Card 2: Clinic Daily Throughput */}
        <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground">Clinic Daily Pace</h3>
            <span className="size-7 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-500 grid place-items-center shrink-0">
              <Activity className="size-3.5" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
                {kpis.clinicDailyAvg.toLocaleString()}
              </span>
              <span className="text-xs text-muted-foreground">docs/day</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 font-mono tabular-nums">
              {kpis.memberShiftAvg.toLocaleString()} avg/shift · {kpis.totalMemberShifts} shifts
            </p>
          </div>
        </div>

        {/* Card 3: Live Shift Today */}
        <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground">Today&apos;s Live Intake</h3>
            <span className="size-7 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-500 grid place-items-center shrink-0">
              <Users className="size-3.5" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
                {kpis.todayDocs.toLocaleString()}
              </span>
              <span className="text-xs text-muted-foreground">today</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 font-mono tabular-nums flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>
                {kpis.activeTodayCount}/{kpis.activeRosterCount} active today
              </span>
            </p>
          </div>
        </div>

        {/* Card 4: Busiest Weekday */}
        <button
          type="button"
          onClick={() => onJumpSection("peaks")}
          className="text-left bg-card border border-border/65 hover:border-violet-500/45 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground group-hover:text-foreground transition-colors">
              Heaviest Weekday
            </h3>
            <span className="size-7 rounded-lg bg-violet-500/10 border border-violet-500/20 text-violet-500 grid place-items-center shrink-0">
              <Calendar className="size-3.5" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold tracking-tight text-foreground">
                {kpis.peakWeekday?.full ?? "—"}
              </span>
              {kpis.peakWeekday && kpis.peakWeekday.diffVsOverallPct > 0 && (
                <span className="text-[11px] font-mono font-semibold tabular-nums text-violet-500">
                  +{kpis.peakWeekday.diffVsOverallPct}%
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 font-mono tabular-nums truncate">
              {kpis.peakWeekday
                ? `${kpis.peakWeekday.avgPerClinicDay.toLocaleString()} avg/day · ${kpis.peakWeekday.sharePct}% share`
                : "No weekday logs"}
            </p>
          </div>
        </button>

        {/* Card 5: Peak Single Date */}
        <button
          type="button"
          onClick={() => onJumpSection("peaks")}
          className="text-left bg-card border border-border/65 hover:border-amber-500/45 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground group-hover:text-foreground transition-colors">
              Peak Volume Date
            </h3>
            <span className="size-7 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-500 grid place-items-center shrink-0">
              <Flame className="size-3.5" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
                {kpis.peakDay ? kpis.peakDay.totalDocs.toLocaleString() : "—"}
              </span>
              {kpis.peakDay && (
                <span className="text-xs text-muted-foreground font-mono">
                  ({kpis.peakDay.weekdayShort})
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 font-mono tabular-nums truncate">
              {kpis.peakDay
                ? `${formatShortDate(kpis.peakDay.date)} · ${kpis.peakDay.topDocLabel ?? ""}`
                : "No peak recorded"}
            </p>
          </div>
        </button>

        {/* Card 6: Faxbacks, Trackers & OT */}
        <button
          type="button"
          onClick={() => onJumpSection("workforce")}
          className="text-left bg-card border border-border/65 hover:border-rose-500/45 rounded-2xl p-4 shadow-2xs flex flex-col justify-between gap-3 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-muted-foreground group-hover:text-foreground transition-colors">
              Trackers &amp; Overtime
            </h3>
            <span className="size-7 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 grid place-items-center shrink-0">
              <Clock className="size-3.5" />
            </span>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums tracking-tight text-foreground">
                {kpis.totalFaxedBack.toLocaleString()}
              </span>
              <span className="text-xs text-muted-foreground">faxed back</span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1 font-mono tabular-nums truncate">
              {kpis.totalOtHours}h OT ({kpis.totalOtDocs.toLocaleString()} docs) ·{" "}
              {kpis.faxTrackerResolved + kpis.indexableTrackerResolved} resolved
            </p>
          </div>
        </button>
      </div>

      {/* ── 2. Month-by-Month Intake & Flow Trajectory ── */}
      <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/45">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground">
                Month-by-Month Document Volume
              </h2>
              <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 tabular-nums">
                {monthlyChartData.length} {monthlyChartData.length === 1 ? "month" : "months"}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any month bar to filter the entire dashboard to that month, or open the full Monthly Ledger.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/60 border border-border/50 text-xs">
              <button
                type="button"
                onClick={() => setChartMode("stacked-flows")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                  chartMode === "stacked-flows"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Stacked by Flow
              </button>
              <button
                type="button"
                onClick={() => setChartMode("total")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                  chartMode === "total"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Total Volume
              </button>
            </div>

            <button
              type="button"
              onClick={() => onJumpSection("monthly")}
              className="h-8 px-2.5 rounded-lg border border-border/65 bg-background/60 hover:bg-muted/60 text-xs font-medium text-foreground inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>Full Matrix</span>
              <ArrowUpRight className="size-3.5 text-muted-foreground" />
            </button>
          </div>
        </div>

        {monthlyChartData.length === 0 ? (
          <div className="h-56 grid place-items-center text-xs text-muted-foreground">
            No monthly document records logged yet.
          </div>
        ) : (
          <>
            <div className="h-64 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyChartData}
                  margin={{ top: 10, right: 10, left: -8, bottom: 4 }}
                  onClick={(state) => {
                    const mk = state?.activePayload?.[0]?.payload?.monthKey;
                    if (mk) onSelectMonth(mk);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" strokeOpacity={0.4} vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
                  />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--muted) / 0.35)" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-popover border border-border/80 rounded-xl p-3 shadow-xl text-xs space-y-2 min-w-[230px]">
                          <div className="flex items-center justify-between gap-3 border-b border-border/50 pb-1.5">
                            <span className="font-bold text-foreground">{d.fullLabel}</span>
                            {d.momDeltaPct !== null && (
                              <span
                                className={cn(
                                  "font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded tabular-nums",
                                  d.momDeltaPct >= 0
                                    ? "bg-emerald-500/15 text-emerald-500"
                                    : "bg-rose-500/15 text-rose-500",
                                )}
                              >
                                {d.momDeltaPct >= 0 ? `+${d.momDeltaPct}%` : `${d.momDeltaPct}%`} MoM
                              </span>
                            )}
                          </div>
                          <div className="space-y-1 font-mono text-[11px]">
                            <div className="flex justify-between gap-4">
                              <span className="text-muted-foreground">Total Received:</span>
                              <strong className="text-foreground tabular-nums">
                                {d.totalDocs.toLocaleString()} docs
                              </strong>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-muted-foreground">Clinic Daily Avg:</span>
                              <strong className="text-foreground tabular-nums">
                                {d.clinicDailyAvg.toLocaleString()}/day ({d.workingDays}d)
                              </strong>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-muted-foreground">Top Document:</span>
                              <strong className="text-emerald-500 truncate max-w-[130px]">{d.topDoc}</strong>
                            </div>
                          </div>
                          {chartMode === "stacked-flows" && (
                            <div className="pt-1.5 border-t border-border/40 space-y-1">
                              {OPERATIONAL_FLOWS.map((f) => {
                                const val = d[f.id] ?? 0;
                                if (!val) return null;
                                return (
                                  <div key={f.id} className="flex items-center justify-between text-[11px] font-mono">
                                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                      <span className="size-2 rounded-full" style={{ backgroundColor: f.color }} />
                                      {f.shortLabel}
                                    </span>
                                    <span className="font-semibold text-foreground tabular-nums">
                                      {val.toLocaleString()}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          <p className="text-[10px] text-primary font-medium pt-0.5">
                            Click bar to filter by {d.fullLabel}
                          </p>
                        </div>
                      );
                    }}
                  />
                  {chartMode === "stacked-flows" ? (
                    OPERATIONAL_FLOWS.map((f, idx) => (
                      <Bar
                        key={f.id}
                        dataKey={f.id}
                        stackId="flows"
                        fill={f.color}
                        radius={idx === OPERATIONAL_FLOWS.length - 1 ? [5, 5, 0, 0] : [0, 0, 0, 0]}
                        maxBarSize={52}
                        className="cursor-pointer"
                      />
                    ))
                  ) : (
                    <Bar
                      dataKey="totalDocs"
                      fill="#10b981"
                      radius={[6, 6, 2, 2]}
                      maxBarSize={52}
                      className="cursor-pointer"
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>

            {chartMode === "stacked-flows" && (
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 pt-1 text-xs">
                {OPERATIONAL_FLOWS.map((f) => (
                  <div key={f.id} className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <span className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: f.color }} />
                    <span>{f.shortLabel}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* ── 3. Two-Column Deep Operational Breakdown: Flows vs Top Documents ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left (5 cols): Operational Flows Pipeline */}
        <section className="lg:col-span-5 bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/45">
              <div className="flex items-center gap-2">
                <Layers className="size-4 text-primary shrink-0" />
                <h2 className="text-sm font-bold tracking-tight text-foreground">
                  Volume by Operational Flow
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onJumpSection("documents")}
                className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-0.5 cursor-pointer"
              >
                <span>Inspect flows</span>
                <ArrowUpRight className="size-3" />
              </button>
            </div>

            {/* Proportional 100% Bar */}
            {kpis.totalDocs > 0 && (
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted/50 gap-0.5">
                {flows
                  .filter((f) => f.totalDocs > 0)
                  .map((f) => (
                    <div
                      key={f.id}
                      style={{ width: `${Math.max(2, f.sharePct)}%`, backgroundColor: f.color }}
                      title={`${f.label}: ${f.totalDocs.toLocaleString()} (${f.sharePct}%)`}
                      className="h-full first:rounded-l-full last:rounded-r-full"
                    />
                  ))}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              {flows.map((flow) => (
                <div
                  key={flow.id}
                  className="p-3 rounded-xl border border-border/55 bg-background/40 dark:bg-black/15 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="size-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: flow.color }}
                      />
                      <span className="text-xs font-semibold text-foreground truncate">
                        {flow.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-xs tabular-nums">
                      <strong className="text-foreground">{flow.totalDocs.toLocaleString()}</strong>
                      <span className="text-[11px] text-muted-foreground">({flow.sharePct}%)</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground font-mono">
                    <span>{flow.avgPerClinicDay.toLocaleString()} avg/day</span>
                    {flow.peakWeekday ? (
                      <span className="px-1.5 py-0.5 rounded bg-muted/70 text-foreground/90 tabular-nums">
                        Peaks <strong>{flow.peakWeekday.short}</strong> ({flow.peakWeekday.avgPerDay}/d)
                      </span>
                    ) : (
                      <span>No logs in range</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right (7 cols): Top Documents + Peak Surge Days + Live Today Shift */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Top Document Types Ranked */}
          <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3.5 flex-1">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/45">
              <div>
                <h2 className="text-sm font-bold tracking-tight text-foreground">
                  Which Documents We Received &amp; How Much
                </h2>
                <p className="text-2xs text-muted-foreground mt-0.5">
                  Ranked volume, share, daily average, and busiest weekday per document category
                </p>
              </div>
              <button
                type="button"
                onClick={() => onJumpSection("documents")}
                className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-0.5 shrink-0 cursor-pointer"
              >
                <span>All {documents.length} types</span>
                <ArrowUpRight className="size-3" />
              </button>
            </div>

            {documents.length === 0 ? (
              <p className="text-xs text-muted-foreground py-8 text-center">
                No document volume recorded in this timeframe.
              </p>
            ) : (
              <div className="space-y-2">
                {documents.slice(0, 7).map((doc, idx) => {
                  const barPct = Math.max(4, Math.round((doc.totalDocs / maxDocTotal) * 100));
                  return (
                    <div
                      key={doc.key}
                      className="p-2.5 rounded-xl border border-border/50 bg-background/35 dark:bg-black/15 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] font-mono font-bold text-muted-foreground w-4 tabular-nums">
                            {idx + 1}.
                          </span>
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: doc.color }}
                          />
                          <span className="text-xs font-semibold text-foreground truncate">
                            {doc.label}
                          </span>
                          <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground shrink-0">
                            {doc.flowLabel.split(" ")[0]}
                          </span>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 font-mono text-xs tabular-nums">
                          {doc.peakWeekday && (
                            <span className="hidden md:inline-block text-[10px] px-1.5 py-0.5 rounded bg-muted/65 text-muted-foreground">
                              Peak <strong className="text-foreground">{doc.peakWeekday.short}</strong>
                            </span>
                          )}
                          <span className="text-[11px] text-muted-foreground">
                            {doc.avgPerClinicDay}/d
                          </span>
                          <strong className="text-foreground font-bold">
                            {doc.totalDocs.toLocaleString()}
                          </strong>
                          <span className="text-[11px] text-muted-foreground w-11 text-right">
                            {doc.sharePct}%
                          </span>
                        </div>
                      </div>

                      <div className="h-1.5 w-full rounded-full bg-muted/50 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${barPct}%`, backgroundColor: doc.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Compact Bottom Strip: Top Surge Dates & Today's Active Associates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Highest Volume Dates */}
            <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Flame className="size-3.5 text-amber-500" />
                  Busiest Clinic Dates
                </h3>
                <button
                  type="button"
                  onClick={() => onJumpSection("peaks")}
                  className="text-[11px] text-primary hover:underline cursor-pointer"
                >
                  Heatmap
                </button>
              </div>
              {peakDays.length === 0 ? (
                <p className="text-2xs text-muted-foreground py-3">No working shifts in range.</p>
              ) : (
                <div className="space-y-1.5">
                  {peakDays.slice(0, 4).map((d, i) => (
                    <div
                      key={d.date}
                      className="flex items-center justify-between gap-2 text-xs py-1 border-b border-border/35 last:border-0"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono text-[10px] font-bold text-amber-500 w-4 tabular-nums">
                          #{i + 1}
                        </span>
                        <span className="font-medium text-foreground truncate">
                          {formatShortDate(d.date)}
                        </span>
                        <span className="text-[10px] font-mono text-muted-foreground">
                          ({d.weekdayShort})
                        </span>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-foreground shrink-0">
                        {d.totalDocs.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Today's Active Shift Leaderboard */}
            <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Award className="size-3.5 text-emerald-500" />
                  Active Today ({activeTodayMembers.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onJumpSection("workforce")}
                  className="text-[11px] text-primary hover:underline cursor-pointer"
                >
                  Roster
                </button>
              </div>
              {activeTodayMembers.length === 0 ? (
                <p className="text-2xs text-muted-foreground py-3">
                  No associates have logged documents today yet.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {activeTodayMembers.slice(0, 4).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMember(m.id)}
                      className="w-full flex items-center justify-between gap-2 text-xs py-1 border-b border-border/35 last:border-0 hover:text-primary transition-colors cursor-pointer text-left"
                    >
                      <span className="font-medium truncate">{m.name}</span>
                      <span className="font-mono font-bold tabular-nums text-emerald-500 shrink-0">
                        +{m.todayDocs.toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
