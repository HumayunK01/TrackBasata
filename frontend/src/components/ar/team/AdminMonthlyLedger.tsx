import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Calendar,
  TrendingUp,
  TrendingDown,
  Download,
  Award,
  Layers,
  FileText,
  Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatShortDate } from "@/types/log";
import {
  OPERATIONAL_FLOWS,
  type AdminIntelligenceResult,
  type MonthlyBucket,
} from "@/hooks/useAdminTeamIntelligence";

interface AdminMonthlyLedgerProps {
  intel: AdminIntelligenceResult;
  activeMonthKey: string | null;
  onSelectMonth: (monthKey: string | null) => void;
}

function downloadCSVString(content: string, filename: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminMonthlyLedger = React.memo(function AdminMonthlyLedger({
  intel,
  activeMonthKey,
  onSelectMonth,
}: AdminMonthlyLedgerProps) {
  const [matrixMode, setMatrixMode] = useState<"documents" | "flows">("documents");
  const { allMonthsLedger, documents } = intel;

  // All distinct document columns ordered by all-time total volume
  const docColumns = useMemo(() => {
    const totals = new Map<string, number>();
    for (const m of allMonthsLedger) {
      for (const [k, cnt] of Object.entries(m.byDocument)) {
        totals.set(k, (totals.get(k) ?? 0) + cnt);
      }
    }

    const docMap = new Map(documents.map((d) => [d.key, d]));
    return Array.from(totals.entries())
      .filter(([_, tot]) => tot > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([key, allTimeTotal]) => {
        const meta = docMap.get(key);
        return {
          key,
          label: meta?.label ?? key.replace(/_/g, " "),
          short: meta?.short ?? key.slice(0, 8).toUpperCase(),
          color: meta?.color ?? "#10b981",
          allTimeTotal,
        };
      });
  }, [allMonthsLedger, documents]);

  const bestMonth = useMemo<MonthlyBucket | null>(() => {
    if (allMonthsLedger.length === 0) return null;
    return allMonthsLedger.reduce((best, m) => (m.totalDocs > best.totalDocs ? m : best));
  }, [allMonthsLedger]);

  const avgMonthlyVolume = useMemo(() => {
    const active = allMonthsLedger.filter((m) => m.totalDocs > 0);
    if (active.length === 0) return 0;
    return Math.round(active.reduce((s, m) => s + m.totalDocs, 0) / active.length);
  }, [allMonthsLedger]);

  const latestMonth = allMonthsLedger[0] ?? null;

  const chartSeriesAsc = useMemo(
    () =>
      [...allMonthsLedger].reverse().map((m) => ({
        monthKey: m.monthKey,
        label: m.shortLabel,
        fullLabel: m.fullLabel,
        totalDocs: m.totalDocs,
        clinicDailyAvg: m.clinicDailyAvg,
        workingDays: m.workingDays,
        momDeltaPct: m.momDeltaPct,
        faxedBackCount: m.faxedBackCount,
        otDocs: m.otDocs,
      })),
    [allMonthsLedger],
  );

  // Max per column for subtle peak-month cell highlighting
  const colPeakMap = useMemo(() => {
    const map = new Map<string, number>();
    if (matrixMode === "documents") {
      for (const col of docColumns) {
        map.set(
          col.key,
          Math.max(1, ...allMonthsLedger.map((m) => m.byDocument[col.key] ?? 0)),
        );
      }
    } else {
      for (const f of OPERATIONAL_FLOWS) {
        map.set(f.id, Math.max(1, ...allMonthsLedger.map((m) => m.byFlow[f.id] ?? 0)));
      }
    }
    return map;
  }, [allMonthsLedger, docColumns, matrixMode]);

  const handleExportMonthlyCSV = () => {
    const dynamicCols =
      matrixMode === "documents"
        ? docColumns.map((c) => c.label)
        : OPERATIONAL_FLOWS.map((f) => f.label);

    const headers = [
      "Month",
      "Total Documents",
      "MoM Change %",
      "Clinic Working Days",
      "Clinic Avg / Day",
      "Active Associates",
      "Peak Date",
      "Peak Date Docs",
      "Faxed Back",
      "OT Docs",
      ...dynamicCols,
    ];

    const escapeCsv = (v: unknown) => {
      const s = v == null ? "" : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const rows = allMonthsLedger.map((m) => {
      const vals =
        matrixMode === "documents"
          ? docColumns.map((c) => m.byDocument[c.key] ?? 0)
          : OPERATIONAL_FLOWS.map((f) => m.byFlow[f.id] ?? 0);

      return [
        m.fullLabel,
        m.totalDocs,
        m.momDeltaPct !== null ? `${m.momDeltaPct}%` : "—",
        m.workingDays,
        m.clinicDailyAvg,
        m.activeAssociates,
        m.peakDate ?? "",
        m.peakDateDocs || "",
        m.faxedBackCount,
        m.otDocs,
        ...vals,
      ]
        .map(escapeCsv)
        .join(",");
    });

    downloadCSVString(
      [headers.map(escapeCsv).join(","), ...rows].join("\n"),
      `trackbasata-monthly-${matrixMode}-ledger.csv`,
    );
  };

  const grandTotals = useMemo(() => {
    const totDocs = allMonthsLedger.reduce((s, m) => s + m.totalDocs, 0);
    const totDays = allMonthsLedger.reduce((s, m) => s + m.workingDays, 0);
    const totFb = allMonthsLedger.reduce((s, m) => s + m.faxedBackCount, 0);
    const totOt = allMonthsLedger.reduce((s, m) => s + m.otDocs, 0);
    const byFlow = { intake: 0, indexing: 0, diagnostics: 0, roi: 0, outbound: 0 };
    for (const m of allMonthsLedger) {
      for (const f of OPERATIONAL_FLOWS) byFlow[f.id] += m.byFlow[f.id] ?? 0;
    }
    return {
      totDocs,
      totDays,
      avgDay: totDays > 0 ? Math.round(totDocs / totDays) : 0,
      totFb,
      totOt,
      byFlow,
    };
  }, [allMonthsLedger]);

  return (
    <div className="space-y-5">
      {/* ── 1. Monthly Summary Strip ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-muted-foreground">Months Tracked</h3>
            <Calendar className="size-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
            {allMonthsLedger.length}
          </div>
          <p className="text-2xs text-muted-foreground font-mono tabular-nums">
            {grandTotals.totDocs.toLocaleString()} cumulative documents
          </p>
        </div>

        <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-muted-foreground">Latest Month Volume</h3>
            {latestMonth?.momDeltaPct !== null && latestMonth?.momDeltaPct !== undefined && latestMonth.momDeltaPct < 0 ? (
              <TrendingDown className="size-4 text-rose-500" />
            ) : (
              <TrendingUp className="size-4 text-blue-500" />
            )}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-foreground">
              {latestMonth ? latestMonth.totalDocs.toLocaleString() : "—"}
            </span>
            {latestMonth?.momDeltaPct !== null && latestMonth?.momDeltaPct !== undefined && (
              <span
                className={cn(
                  "text-xs font-mono font-semibold tabular-nums",
                  latestMonth.momDeltaPct >= 0 ? "text-emerald-500" : "text-rose-500",
                )}
              >
                {latestMonth.momDeltaPct >= 0
                  ? `+${latestMonth.momDeltaPct}%`
                  : `${latestMonth.momDeltaPct}%`}
              </span>
            )}
          </div>
          <p className="text-2xs text-muted-foreground font-mono">
            {latestMonth ? `${latestMonth.fullLabel} · ${latestMonth.workingDays} active days` : "No data"}
          </p>
        </div>

        <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-muted-foreground">Average per Month</h3>
            <Layers className="size-4 text-violet-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
            {avgMonthlyVolume.toLocaleString()}
          </div>
          <p className="text-2xs text-muted-foreground font-mono tabular-nums">
            {grandTotals.avgDay.toLocaleString()} docs/clinic day overall
          </p>
        </div>

        <div className="bg-card border border-border/65 rounded-2xl p-4 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-muted-foreground">Highest Month Record</h3>
            <Award className="size-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-foreground">
            {bestMonth ? bestMonth.totalDocs.toLocaleString() : "—"}
          </div>
          <p className="text-2xs text-muted-foreground font-mono">
            {bestMonth ? `${bestMonth.fullLabel} (${bestMonth.clinicDailyAvg}/day)` : "No data"}
          </p>
        </div>
      </div>

      {/* ── 2. Monthly Volume + Daily Pace Composed Chart ── */}
      {chartSeriesAsc.length > 0 && (
        <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-border/45">
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground">
                Monthly Volume vs. Daily Intake Pace
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Emerald bars show monthly document totals; amber line tracks average daily intake speed.
              </p>
            </div>
            {activeMonthKey && (
              <button
                type="button"
                onClick={() => onSelectMonth(null)}
                className="self-start sm:self-auto h-8 px-2.5 rounded-lg bg-primary/10 text-primary border border-primary/25 text-xs font-semibold cursor-pointer"
              >
                Showing {activeMonthKey} · Show All Months
              </button>
            )}
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartSeriesAsc}
                margin={{ top: 12, right: 12, left: -8, bottom: 4 }}
                onClick={(st) => {
                  const mk = st?.activePayload?.[0]?.payload?.monthKey;
                  if (mk) onSelectMonth(activeMonthKey === mk ? null : mk);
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
                  yAxisId="left"
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#f59e0b"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.35)" }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-popover border border-border/80 rounded-xl p-3 shadow-xl text-xs space-y-1.5 font-mono">
                        <p className="font-sans font-bold text-foreground">{d.fullLabel}</p>
                        <p className="flex justify-between gap-4">
                          <span className="text-muted-foreground">Monthly Total:</span>
                          <strong className="text-emerald-500 tabular-nums">
                            {d.totalDocs.toLocaleString()} docs
                          </strong>
                        </p>
                        <p className="flex justify-between gap-4">
                          <span className="text-muted-foreground">Avg / Clinic Day:</span>
                          <strong className="text-amber-500 tabular-nums">
                            {d.clinicDailyAvg.toLocaleString()} / day
                          </strong>
                        </p>
                        <p className="flex justify-between gap-4">
                          <span className="text-muted-foreground">Working Days:</span>
                          <strong className="text-foreground tabular-nums">{d.workingDays}</strong>
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="totalDocs"
                  fill="#10b981"
                  radius={[6, 6, 2, 2]}
                  maxBarSize={48}
                  className="cursor-pointer"
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="clinicDailyAvg"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#f59e0b" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* ── 3. Complete Month × Document / Flow Cross-Tab Matrix ── */}
      <section className="bg-card border border-border/65 rounded-2xl shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground">
              Month-Wise Document &amp; Flow Ledger
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Exact monthly receipts across every {matrixMode === "documents" ? "document category" : "operational flow"}, MoM growth, peak day, faxbacks, and overtime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 rounded-lg bg-muted/60 border border-border/50 text-xs">
              <button
                type="button"
                onClick={() => setMatrixMode("documents")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5",
                  matrixMode === "documents"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <FileText className="size-3.5" />
                <span>By Document ({docColumns.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMatrixMode("flows")}
                className={cn(
                  "px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5",
                  matrixMode === "flows"
                    ? "bg-card text-foreground shadow-2xs font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Layers className="size-3.5" />
                <span>By Flow (5)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportMonthlyCSV}
              disabled={allMonthsLedger.length === 0}
              className="h-8 px-3 rounded-lg border border-border/65 bg-background/70 hover:bg-muted/60 text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="size-3.5" />
              <span>Export Matrix CSV</span>
            </button>
          </div>
        </div>

        {allMonthsLedger.length === 0 ? (
          <div className="p-10 text-center text-xs text-muted-foreground">
            No monthly logs available yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-muted/45 border-b border-border/60 text-left font-mono text-[11px] text-muted-foreground">
                  <th className="sticky left-0 z-10 bg-muted/95 backdrop-blur-sm px-4 py-2.5 font-semibold text-foreground whitespace-nowrap">
                    Month
                  </th>
                  <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Total Docs</th>
                  <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">MoM</th>
                  <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Days</th>
                  <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Avg/Day</th>
                  <th className="px-3 py-2.5 font-semibold text-left whitespace-nowrap">Peak Day</th>
                  {matrixMode === "documents"
                    ? docColumns.map((col) => (
                        <th
                          key={col.key}
                          title={col.label}
                          className="px-3 py-2.5 font-semibold text-right whitespace-nowrap"
                        >
                          <span className="inline-flex items-center justify-end gap-1.5">
                            <span
                              className="size-2 rounded-full shrink-0"
                              style={{ backgroundColor: col.color }}
                            />
                            <span className="max-w-[115px] truncate">{col.label}</span>
                          </span>
                        </th>
                      ))
                    : OPERATIONAL_FLOWS.map((f) => (
                        <th key={f.id} className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                          <span className="inline-flex items-center justify-end gap-1.5">
                            <span
                              className="size-2 rounded-full shrink-0"
                              style={{ backgroundColor: f.color }}
                            />
                            <span>{f.shortLabel}</span>
                          </span>
                        </th>
                      ))}
                  <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">Faxbacks</th>
                  <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">OT Docs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-mono tabular-nums">
                {allMonthsLedger.map((m) => {
                  const isSelected = activeMonthKey === m.monthKey;
                  return (
                    <tr
                      key={m.monthKey}
                      className={cn(
                        "hover:bg-muted/30 transition-colors",
                        isSelected && "bg-primary/[0.06]",
                      )}
                    >
                      <td className="sticky left-0 z-10 bg-card/95 backdrop-blur-sm px-4 py-2.5 font-sans font-semibold text-foreground whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectMonth(isSelected ? null : m.monthKey)}
                          title="Filter entire dashboard to this month"
                          className="inline-flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer"
                        >
                          <span>{m.fullLabel}</span>
                          <Filter
                            className={cn(
                              "size-3",
                              isSelected ? "text-primary" : "text-muted-foreground/50",
                            )}
                          />
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-foreground">
                        {m.totalDocs.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {m.momDeltaPct === null ? (
                          <span className="text-muted-foreground/50">—</span>
                        ) : (
                          <span
                            className={cn(
                              "text-[11px] font-semibold px-1.5 py-0.5 rounded",
                              m.momDeltaPct >= 0
                                ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                                : "bg-rose-500/12 text-rose-600 dark:text-rose-400",
                            )}
                          >
                            {m.momDeltaPct >= 0 ? `+${m.momDeltaPct}%` : `${m.momDeltaPct}%`}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right text-muted-foreground">
                        {m.workingDays}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-foreground">
                        {m.clinicDailyAvg.toLocaleString()}
                      </td>
                      <td className="px-3 py-2.5 text-left whitespace-nowrap text-[11px]">
                        {m.peakDate ? (
                          <span>
                            <strong className="text-foreground">{formatShortDate(m.peakDate)}</strong>{" "}
                            <span className="text-muted-foreground">
                              ({m.peakDateDocs.toLocaleString()})
                            </span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </td>
                      {matrixMode === "documents"
                        ? docColumns.map((col) => {
                            const val = m.byDocument[col.key] ?? 0;
                            const isColPeak =
                              val > 0 &&
                              allMonthsLedger.length > 1 &&
                              val === colPeakMap.get(col.key);
                            return (
                              <td
                                key={col.key}
                                className={cn(
                                  "px-3 py-2.5 text-right",
                                  val === 0
                                    ? "text-muted-foreground/35"
                                    : isColPeak
                                      ? "font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/[0.06]"
                                      : "text-foreground/90",
                                )}
                              >
                                {val > 0 ? val.toLocaleString() : "—"}
                              </td>
                            );
                          })
                        : OPERATIONAL_FLOWS.map((f) => {
                            const val = m.byFlow[f.id] ?? 0;
                            const isColPeak =
                              val > 0 &&
                              allMonthsLedger.length > 1 &&
                              val === colPeakMap.get(f.id);
                            return (
                              <td
                                key={f.id}
                                className={cn(
                                  "px-3 py-2.5 text-right",
                                  val === 0
                                    ? "text-muted-foreground/35"
                                    : isColPeak
                                      ? "font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/[0.06]"
                                      : "text-foreground/90",
                                )}
                              >
                                {val > 0 ? val.toLocaleString() : "—"}
                              </td>
                            );
                          })}
                      <td className="px-3 py-2.5 text-right text-muted-foreground">
                        {m.faxedBackCount > 0 ? m.faxedBackCount.toLocaleString() : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right text-muted-foreground">
                        {m.otDocs > 0 ? m.otDocs.toLocaleString() : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-muted/55 border-t-2 border-border/70 font-mono tabular-nums font-bold text-foreground">
                  <td className="sticky left-0 z-10 bg-muted/95 px-4 py-2.5 font-sans">
                    Cumulative Total
                  </td>
                  <td className="px-3 py-2.5 text-right">{grandTotals.totDocs.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right text-muted-foreground">—</td>
                  <td className="px-3 py-2.5 text-right">{grandTotals.totDays.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right">{grandTotals.avgDay.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-left text-muted-foreground">—</td>
                  {matrixMode === "documents"
                    ? docColumns.map((col) => (
                        <td key={col.key} className="px-3 py-2.5 text-right">
                          {col.allTimeTotal.toLocaleString()}
                        </td>
                      ))
                    : OPERATIONAL_FLOWS.map((f) => (
                        <td key={f.id} className="px-3 py-2.5 text-right">
                          {grandTotals.byFlow[f.id].toLocaleString()}
                        </td>
                      ))}
                  <td className="px-3 py-2.5 text-right">{grandTotals.totFb.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right">{grandTotals.totOt.toLocaleString()}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
});
