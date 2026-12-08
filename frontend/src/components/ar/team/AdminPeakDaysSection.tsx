import React, { useMemo, useState } from "react";
import {
  Calendar,
  Flame,
  Layers,
  FileText,
  Award,
  TrendingDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatShortDate } from "@/types/log";
import {
  OPERATIONAL_FLOWS,
  type AdminIntelligenceResult,
  type FlowId,
} from "@/hooks/useAdminTeamIntelligence";

interface AdminPeakDaysSectionProps {
  intel: AdminIntelligenceResult;
}

export const AdminPeakDaysSection = React.memo(function AdminPeakDaysSection({
  intel,
}: AdminPeakDaysSectionProps) {
  const { weekdays, flows, documents, calendarDays, peakDays, lightestDays, kpis } = intel;

  const [heatmapDimension, setHeatmapDimension] = useState<"documents" | "flows">("documents");
  const [heatmapMetric, setHeatmapMetric] = useState<"avg" | "total">("avg");
  const [calendarScope, setCalendarScope] = useState<string>("all"); // "all" | "flow:..." | "doc:..."

  // Show Mon–Fri always; include Sat/Sun if any activity occurred on weekends
  const visibleWeekdays = useMemo(
    () => weekdays.filter((w) => (w.dayIndex >= 1 && w.dayIndex <= 5) || w.clinicDays > 0),
    [weekdays],
  );

  const maxClinicWeekdayAvg = useMemo(
    () => Math.max(1, ...visibleWeekdays.map((w) => w.avgPerClinicDay)),
    [visibleWeekdays],
  );

  // Compute scoped value for each calendar day
  const scopedCalendar = useMemo(() => {
    const pts = calendarDays.map((d) => {
      let val = d.totalDocs;
      if (calendarScope.startsWith("flow:")) {
        const fid = calendarScope.slice(5) as FlowId;
        val = d.byFlow[fid] ?? 0;
      } else if (calendarScope.startsWith("doc:")) {
        const dk = calendarScope.slice(4);
        val = d.byDocument[dk] ?? 0;
      }
      return { ...d, scopedValue: val };
    });
    const maxVal = Math.max(1, ...pts.map((p) => p.scopedValue));
    return { pts, maxVal };
  }, [calendarDays, calendarScope]);

  return (
    <div className="space-y-5">
      {/* ── 1. Clinic-Wide Weekday Output & Top Driver Cards ── */}
      <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/45">
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground flex items-center gap-2">
              <Calendar className="size-4 text-violet-500" />
              <span>Which Days of the Week Receive &amp; Process the Most</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Clinic-wide daily pace, surge vs. baseline ({kpis.clinicDailyAvg.toLocaleString()}/day), and #1 dominant flow &amp; document per weekday.
            </p>
          </div>

          {kpis.peakWeekday && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              <Award className="size-3.5" />
              <span>
                Busiest: {kpis.peakWeekday.full} ({kpis.peakWeekday.avgPerClinicDay.toLocaleString()}/day)
              </span>
            </span>
          )}
        </div>

        <div
          className={cn(
            "grid grid-cols-1 sm:grid-cols-2 gap-3",
            visibleWeekdays.length === 5 && "lg:grid-cols-5",
            visibleWeekdays.length === 6 && "lg:grid-cols-6",
            visibleWeekdays.length >= 7 && "lg:grid-cols-7",
          )}
        >
          {visibleWeekdays.map((wd) => {
            const isPeak = kpis.peakWeekday?.dayIndex === wd.dayIndex && wd.clinicDays > 0;
            const barWidth =
              wd.clinicDays > 0
                ? Math.max(8, Math.round((wd.avgPerClinicDay / maxClinicWeekdayAvg) * 100))
                : 0;

            return (
              <div
                key={wd.dayIndex}
                className={cn(
                  "rounded-xl border p-3.5 flex flex-col justify-between gap-3",
                  isPeak
                    ? "border-emerald-500/45 bg-emerald-500/[0.04]"
                    : "border-border/55 bg-background/40 dark:bg-black/15",
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={cn(
                        "text-xs font-bold",
                        isPeak ? "text-emerald-600 dark:text-emerald-400" : "text-foreground",
                      )}
                    >
                      {wd.full}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/65 text-muted-foreground tabular-nums">
                      {wd.clinicDays}d
                    </span>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-xl font-bold font-mono tabular-nums text-foreground">
                        {wd.clinicDays > 0 ? wd.avgPerClinicDay.toLocaleString() : "—"}
                      </span>
                      {wd.clinicDays > 0 && (
                        <span
                          className={cn(
                            "text-[10px] font-mono font-semibold tabular-nums",
                            wd.diffVsOverallPct > 0
                              ? "text-emerald-500"
                              : wd.diffVsOverallPct < 0
                                ? "text-muted-foreground"
                                : "text-muted-foreground/70",
                          )}
                        >
                          {wd.diffVsOverallPct > 0
                            ? `+${wd.diffVsOverallPct}%`
                            : wd.diffVsOverallPct < 0
                              ? `${wd.diffVsOverallPct}%`
                              : "avg"}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-mono text-muted-foreground tabular-nums mt-0.5">
                      avg/day · {wd.totalDocs.toLocaleString()} total ({wd.sharePct}%)
                    </p>
                  </div>

                  <div className="h-1.5 w-full rounded-full bg-muted/50 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        isPeak ? "bg-emerald-500" : "bg-primary/70",
                      )}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-border/40 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-muted-foreground text-[10px]">Top Doc:</span>
                    <span className="font-medium text-foreground truncate max-w-[110px]">
                      {wd.topDocument?.label ?? "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-muted-foreground text-[10px]">Top Flow:</span>
                    <span className="font-medium text-foreground truncate max-w-[110px]">
                      {wd.topFlow?.label ?? "—"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── 2. Document-Wise & Flow-Wise Weekday Heatmap Matrix ── */}
      <section className="bg-card border border-border/65 rounded-2xl shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground">
              Document-Wise &amp; Flow-Wise Weekday Heatmap
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Row-normalized intensity reveals the exact weekday each {heatmapDimension === "documents" ? "document type" : "operational flow"} surges most.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Dimension Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/60 border border-border/50 text-xs">
              <button
                type="button"
                onClick={() => setHeatmapDimension("documents")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5",
                  heatmapDimension === "documents"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <FileText className="size-3.5" />
                <span>Document-Wise</span>
              </button>
              <button
                type="button"
                onClick={() => setHeatmapDimension("flows")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5",
                  heatmapDimension === "flows"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Layers className="size-3.5" />
                <span>Flow-Wise</span>
              </button>
            </div>

            {/* Metric Toggle */}
            <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/60 border border-border/50 text-xs">
              <button
                type="button"
                onClick={() => setHeatmapMetric("avg")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                  heatmapMetric === "avg"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Avg / Day
              </button>
              <button
                type="button"
                onClick={() => setHeatmapMetric("total")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer",
                  heatmapMetric === "total"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Total Docs
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-muted/45 border-b border-border/60 font-mono text-[11px] text-muted-foreground">
                <th className="sticky left-0 z-10 bg-muted/95 px-4 py-2.5 text-left font-semibold text-foreground">
                  {heatmapDimension === "documents" ? "Document Category" : "Operational Flow"}
                </th>
                {visibleWeekdays.map((wd) => (
                  <th key={wd.dayIndex} className="px-3 py-2.5 text-center font-semibold">
                    {wd.short}
                  </th>
                ))}
                <th className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap">
                  Busiest Day
                </th>
                <th className="px-4 py-2.5 text-right font-semibold whitespace-nowrap">
                  Total Volume
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40 font-mono tabular-nums">
              {(heatmapDimension === "documents" ? documents : flows).map((item) => {
                const rowKey = "key" in item ? item.key : item.id;
                const cells = visibleWeekdays.map((wd) => {
                  const found = item.byWeekday.find((c) => c.dayIndex === wd.dayIndex);
                  return {
                    dayIndex: wd.dayIndex,
                    short: wd.short,
                    val:
                      heatmapMetric === "avg"
                        ? (found?.avgPerDay ?? 0)
                        : (found?.total ?? 0),
                    total: found?.total ?? 0,
                    avg: found?.avgPerDay ?? 0,
                  };
                });
                const rowMax = Math.max(1, ...cells.map((c) => c.val));

                return (
                  <tr key={rowKey} className="hover:bg-muted/20 transition-colors">
                    <td className="sticky left-0 z-10 bg-card/95 px-4 py-2.5 font-sans">
                      <div className="flex items-center gap-2">
                        <span
                          className="size-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="font-semibold text-foreground whitespace-nowrap">
                          {item.label}
                        </span>
                      </div>
                    </td>

                    {cells.map((c) => {
                      const intensity = c.val > 0 ? c.val / rowMax : 0;
                      const isPeakCell =
                        c.val > 0 && item.peakWeekday?.dayIndex === c.dayIndex;

                      return (
                        <td key={c.dayIndex} className="p-1.5 text-center">
                          <div
                            title={`${item.label} on ${c.short}: ${c.avg}/day avg · ${c.total.toLocaleString()} total`}
                            className={cn(
                              "rounded-lg py-1.5 px-2 transition-colors",
                              c.val === 0
                                ? "text-muted-foreground/35"
                                : isPeakCell
                                  ? "font-bold text-foreground ring-1 ring-emerald-500/50"
                                  : "text-foreground/90 font-medium",
                            )}
                            style={
                              c.val > 0
                                ? {
                                    backgroundColor: `rgba(16, 185, 129, ${(0.08 + intensity * 0.28).toFixed(2)})`,
                                  }
                                : undefined
                            }
                          >
                            {c.val > 0 ? c.val.toLocaleString() : "—"}
                          </div>
                        </td>
                      );
                    })}

                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      {item.peakWeekday ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
                          <span>{item.peakWeekday.full}</span>
                          {item.peakWeekday.surgePct > 0 && (
                            <span>(+{item.peakWeekday.surgePct}%)</span>
                          )}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="px-4 py-2.5 text-right font-bold text-foreground">
                      {item.totalDocs.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── 3. Daily Calendar Intensity Strip + Top Peak & Lightest Dates ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 7 cols: Scoped Daily Intensity Calendar Grid */}
        <section className="lg:col-span-7 bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-border/45">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-foreground">
                Day-by-Day Intake Intensity Grid
              </h2>
              <p className="text-2xs text-muted-foreground mt-0.5">
                Filter by any flow or document category to spot exact daily spikes across the calendar.
              </p>
            </div>

            <select
              aria-label="Filter calendar intensity by flow or document"
              value={calendarScope}
              onChange={(e) => setCalendarScope(e.target.value)}
              className="h-8 px-2.5 rounded-lg bg-background border border-border/65 text-xs text-foreground cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary/40"
            >
              <option value="all">All Documents Combined</option>
              <optgroup label="Operational Flows">
                {OPERATIONAL_FLOWS.map((f) => (
                  <option key={f.id} value={`flow:${f.id}`}>
                    Flow: {f.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Document Categories">
                {documents.map((d) => (
                  <option key={d.key} value={`doc:${d.key}`}>
                    Doc: {d.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {scopedCalendar.pts.length === 0 ? (
            <p className="text-xs text-muted-foreground py-8 text-center">
              No active shifts recorded in this date window.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-1.5">
                {scopedCalendar.pts.map((pt) => {
                  const ratio = pt.scopedValue / scopedCalendar.maxVal;
                  return (
                    <div
                      key={pt.date}
                      title={`${formatShortDate(pt.date)} (${pt.weekdayShort}) — ${pt.scopedValue.toLocaleString()} docs · ${pt.activeMembers} associates`}
                      className="rounded-lg border border-border/45 p-1.5 text-center font-mono transition-transform hover:scale-105 select-none"
                      style={{
                        backgroundColor:
                          pt.scopedValue > 0
                            ? `rgba(16, 185, 129, ${(0.08 + ratio * 0.42).toFixed(2)})`
                            : "transparent",
                      }}
                    >
                      <div className="text-[9px] text-muted-foreground leading-tight">
                        {formatShortDate(pt.date)}
                      </div>
                      <div className="text-xs font-bold tabular-nums text-foreground mt-0.5">
                        {pt.scopedValue.toLocaleString()}
                      </div>
                      <div className="text-[9px] text-muted-foreground/80 leading-tight">
                        {pt.weekdayShort}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground pt-1">
                <span>Showing {scopedCalendar.pts.length} active clinic dates</span>
                <div className="inline-flex items-center gap-1.5">
                  <span>Lighter</span>
                  {[0.12, 0.24, 0.36, 0.5].map((alpha) => (
                    <span
                      key={alpha}
                      className="size-3 rounded-sm border border-border/40"
                      style={{ backgroundColor: `rgba(16, 185, 129, ${alpha})` }}
                    />
                  ))}
                  <span>Peak Surge</span>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right 5 cols: Peak Surge Dates + Lightest Weekday Shifts */}
        <div className="lg:col-span-5 space-y-4">
          <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <h2 className="text-sm font-bold tracking-tight text-foreground flex items-center gap-2">
              <Flame className="size-4 text-amber-500" />
              <span>Top 8 Highest-Volume Dates</span>
            </h2>

            {peakDays.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4">No peak dates available.</p>
            ) : (
              <div className="divide-y divide-border/40">
                {peakDays.slice(0, 8).map((d, idx) => (
                  <div
                    key={d.date}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-amber-500 w-5 tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-foreground">
                          {formatShortDate(d.date)}, {d.date.slice(0, 4)}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted/65 text-muted-foreground">
                          {d.weekdayShort}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground pl-6 truncate">
                        {d.activeMembers} associates · Top: {d.topDocLabel ?? "—"} (
                        {d.topDocCount.toLocaleString()})
                      </p>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="font-bold text-foreground">
                        {d.totalDocs.toLocaleString()}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {d.avgPerMember}/person
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {lightestDays.length > 0 && (
            <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-2.5">
              <h3 className="text-xs font-bold tracking-tight text-foreground flex items-center gap-1.5">
                <TrendingDown className="size-3.5 text-sky-500" />
                <span>Lightest Weekday Shifts</span>
              </h3>
              <div className="divide-y divide-border/35">
                {lightestDays.slice(0, 4).map((d) => (
                  <div
                    key={d.date}
                    className="py-1.5 flex items-center justify-between gap-2 text-xs font-mono tabular-nums"
                  >
                    <span className="font-sans text-foreground">
                      {formatShortDate(d.date)}{" "}
                      <span className="text-muted-foreground text-[11px]">({d.weekdayShort})</span>
                    </span>
                    <span className="text-muted-foreground">
                      <strong className="text-foreground">{d.totalDocs.toLocaleString()}</strong> docs ·{" "}
                      {d.activeMembers} active
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
});
