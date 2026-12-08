import React, { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import {
  Layers,
  FileText,
  TrendingUp,
  TrendingDown,
  Download,
  Users,
  Calendar,
  Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatShortDate } from "@/types/log";
import {
  OPERATIONAL_FLOWS,
  type AdminIntelligenceResult,
  type DocumentIntel,
  type FlowId,
} from "@/hooks/useAdminTeamIntelligence";

interface AdminDocumentsFlowsSectionProps {
  intel: AdminIntelligenceResult;
  onSelectMember: (userId: string) => void;
}

function InlineSparkline({ data, color }: { data: number[]; color: string }) {
  if (!data || data.length < 2) {
    return <span className="text-[10px] font-mono text-muted-foreground/50">—</span>;
  }
  const width = 72;
  const height = 22;
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const span = max - min || 1;

  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / span) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} className="inline-block overflow-visible" aria-hidden>
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

function exportDocsCSV(docs: DocumentIntel[]) {
  const headers = [
    "Rank",
    "Document Category",
    "Operational Flow",
    "Total Received",
    "Share %",
    "Period Change %",
    "Avg / Clinic Day",
    "Active Days",
    "Peak Weekday",
    "Peak Weekday Avg",
    "Single-Day Record Date",
    "Single-Day Record Docs",
    "Top Contributor",
    "Top Contributor Docs",
  ];
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = docs.map((d, idx) =>
    [
      idx + 1,
      d.label,
      d.flowLabel,
      d.totalDocs,
      `${d.sharePct}%`,
      d.deltaPct !== null ? `${d.deltaPct}%` : "—",
      d.avgPerClinicDay,
      d.activeDaysCount,
      d.peakWeekday?.full ?? "—",
      d.peakWeekday?.avgPerDay ?? 0,
      d.peakDate ?? "—",
      d.peakDateCount || 0,
      d.contributors[0]?.name ?? "—",
      d.contributors[0]?.count ?? 0,
    ]
      .map(esc)
      .join(","),
  );
  const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "trackbasata-documents-and-flows.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export const AdminDocumentsFlowsSection = React.memo(function AdminDocumentsFlowsSection({
  intel,
  onSelectMember,
}: AdminDocumentsFlowsSectionProps) {
  const { flows, documents, kpis } = intel;
  const [flowFilter, setFlowFilter] = useState<FlowId | "all">("all");
  const [selectedDocKey, setSelectedDocKey] = useState<string>("");

  const visibleDocs = useMemo(() => {
    if (flowFilter === "all") return documents;
    return documents.filter((d) => d.flowId === flowFilter);
  }, [documents, flowFilter]);

  const focusedDoc: DocumentIntel | null = useMemo(() => {
    if (visibleDocs.length === 0) return null;
    return visibleDocs.find((d) => d.key === selectedDocKey) ?? visibleDocs[0];
  }, [visibleDocs, selectedDocKey]);

  return (
    <div className="space-y-5">
      {/* ── 1. Five Operational Flow Pipeline Cards ── */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground flex items-center gap-2">
              <Layers className="size-4 text-primary" />
              <span>Operational Flow Pipelines</span>
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any operational flow card to filter its underlying document categories below.
            </p>
          </div>
          {flowFilter !== "all" && (
            <button
              type="button"
              onClick={() => setFlowFilter("all")}
              className="h-8 px-2.5 rounded-lg bg-primary/10 text-primary border border-primary/25 text-xs font-semibold cursor-pointer"
            >
              Show All Flows ({kpis.totalDocs.toLocaleString()} docs)
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {flows.map((flow) => {
            const isSelected = flowFilter === flow.id;
            return (
              <button
                key={flow.id}
                type="button"
                onClick={() => setFlowFilter(isSelected ? "all" : flow.id)}
                className={cn(
                  "text-left bg-card rounded-2xl p-4 border transition-all shadow-2xs flex flex-col justify-between gap-3 cursor-pointer",
                  isSelected
                    ? "border-primary ring-1 ring-primary/35"
                    : "border-border/65 hover:border-border",
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-foreground truncate">
                      <span
                        className="size-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: flow.color }}
                      />
                      <span className="truncate">{flow.shortLabel}</span>
                    </span>
                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-muted/65 text-muted-foreground tabular-nums shrink-0">
                      {flow.sharePct}%
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2 leading-snug">
                    {flow.description}
                  </p>
                </div>

                <div className="space-y-2 pt-1 border-t border-border/40">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl font-bold font-mono tabular-nums text-foreground">
                      {flow.totalDocs.toLocaleString()}
                    </span>
                    {flow.deltaPct !== null && (
                      <span
                        className={cn(
                          "inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold tabular-nums",
                          flow.deltaPct >= 0 ? "text-emerald-500" : "text-rose-500",
                        )}
                      >
                        {flow.deltaPct >= 0 ? (
                          <TrendingUp className="size-3" />
                        ) : (
                          <TrendingDown className="size-3" />
                        )}
                        {flow.deltaPct >= 0 ? `+${flow.deltaPct}%` : `${flow.deltaPct}%`}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-muted-foreground tabular-nums">
                    <span>{flow.avgPerClinicDay}/day</span>
                    <span>
                      {flow.peakWeekday ? `Peak: ${flow.peakWeekday.short}` : "0 shifts"}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ── 2. Complete Document Category Ledger + Focused Inspector ── */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left 8 cols: Full Ranked Document Table */}
        <section className="xl:col-span-8 bg-card border border-border/65 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground flex items-center gap-2">
                <FileText className="size-4 text-emerald-500" />
                <span>All Received &amp; Processed Document Categories</span>
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Click any document row to inspect its weekday distribution and team contributor share.
              </p>
            </div>

            <button
              type="button"
              onClick={() => exportDocsCSV(visibleDocs)}
              disabled={visibleDocs.length === 0}
              className="self-start sm:self-auto h-8 px-3 rounded-lg border border-border/65 bg-background/70 hover:bg-muted/60 text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="size-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          {/* Filter Pills */}
          <div className="px-4 py-2.5 bg-muted/25 border-b border-border/45 flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setFlowFilter("all")}
              className={cn(
                "px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer",
                flowFilter === "all"
                  ? "bg-card text-foreground border border-border/75 shadow-2xs font-semibold"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              All ({documents.length})
            </button>
            {OPERATIONAL_FLOWS.map((f) => {
              const cnt = documents.filter((d) => d.flowId === f.id).length;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFlowFilter(flowFilter === f.id ? "all" : f.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-lg font-medium transition-colors inline-flex items-center gap-1.5 cursor-pointer",
                    flowFilter === f.id
                      ? "bg-card text-foreground border border-border/75 shadow-2xs font-semibold"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: f.color }} />
                  <span>{f.shortLabel}</span>
                  <span className="text-[10px] font-mono text-muted-foreground">({cnt})</span>
                </button>
              );
            })}
          </div>

          {visibleDocs.length === 0 ? (
            <div className="p-10 text-center text-xs text-muted-foreground">
              No documents recorded for this selection.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/40 border-b border-border/55 text-left font-mono text-[11px] text-muted-foreground">
                    <th className="px-3.5 py-2.5 font-semibold">#</th>
                    <th className="px-3 py-2.5 font-semibold">Document Type</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Volume</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Share</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Avg/Day</th>
                    <th className="px-3 py-2.5 font-semibold text-left">Peak Weekday</th>
                    <th className="px-3 py-2.5 font-semibold text-left">Record Day</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40 font-mono tabular-nums">
                  {visibleDocs.map((doc, idx) => {
                    const isFocused = focusedDoc?.key === doc.key;
                    return (
                      <tr
                        key={doc.key}
                        onClick={() => setSelectedDocKey(doc.key)}
                        className={cn(
                          "cursor-pointer transition-colors",
                          isFocused
                            ? "bg-primary/[0.08]"
                            : "hover:bg-muted/30",
                        )}
                      >
                        <td className="px-3.5 py-2.5 text-muted-foreground">{idx + 1}</td>
                        <td className="px-3 py-2.5 font-sans">
                          <div className="flex items-center gap-2">
                            <span
                              className="size-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: doc.color }}
                            />
                            <div>
                              <div className="font-semibold text-foreground">{doc.label}</div>
                              <div className="text-[10px] text-muted-foreground">
                                {doc.flowLabel}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-foreground">
                          <div>{doc.totalDocs.toLocaleString()}</div>
                          {doc.deltaPct !== null && (
                            <span
                              className={cn(
                                "text-[10px] font-semibold",
                                doc.deltaPct >= 0 ? "text-emerald-500" : "text-rose-500",
                              )}
                            >
                              {doc.deltaPct >= 0 ? `+${doc.deltaPct}%` : `${doc.deltaPct}%`}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right text-muted-foreground">
                          {doc.sharePct}%
                        </td>
                        <td className="px-3 py-2.5 text-right text-foreground">
                          {doc.avgPerClinicDay}
                        </td>
                        <td className="px-3 py-2.5 text-left whitespace-nowrap">
                          {doc.peakWeekday ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-muted/65 text-foreground text-[11px]">
                              <strong>{doc.peakWeekday.short}</strong>
                              <span className="text-muted-foreground">
                                ({doc.peakWeekday.avgPerDay}/d)
                              </span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-left whitespace-nowrap text-[11px]">
                          {doc.peakDate ? (
                            <span>
                              <strong className="text-foreground">
                                {formatShortDate(doc.peakDate)}
                              </strong>{" "}
                              <span className="text-muted-foreground">
                                ({doc.peakDateCount.toLocaleString()})
                              </span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <InlineSparkline data={doc.sparkline14} color={doc.color} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Right 4 cols: Selected Document Deep-Dive Inspector */}
        {focusedDoc && (
          <aside className="xl:col-span-4 bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4 xl:sticky xl:top-24">
            <div className="flex items-start justify-between gap-2 pb-3 border-b border-border/45">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="size-3 rounded-full shrink-0"
                    style={{ backgroundColor: focusedDoc.color }}
                  />
                  <h3 className="text-sm font-bold text-foreground truncate">
                    {focusedDoc.label}
                  </h3>
                </div>
                <p className="text-2xs text-muted-foreground">{focusedDoc.flowLabel}</p>
              </div>
              <div className="text-right font-mono tabular-nums shrink-0">
                <div className="text-lg font-bold text-foreground">
                  {focusedDoc.totalDocs.toLocaleString()}
                </div>
                <div className="text-[10px] text-muted-foreground">
                  {focusedDoc.sharePct}% of total
                </div>
              </div>
            </div>

            {/* Key Document Highlights */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-background/50 dark:bg-black/20 border border-border/50 space-y-0.5">
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Calendar className="size-3 text-violet-500" /> Busiest Day
                </span>
                <div className="font-bold text-foreground">
                  {focusedDoc.peakWeekday ? focusedDoc.peakWeekday.full : "—"}
                </div>
                {focusedDoc.peakWeekday && (
                  <div className="text-[10px] font-mono text-muted-foreground tabular-nums">
                    {focusedDoc.peakWeekday.avgPerDay}/day avg
                  </div>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-background/50 dark:bg-black/20 border border-border/50 space-y-0.5">
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Flame className="size-3 text-amber-500" /> Single-Day Max
                </span>
                <div className="font-bold font-mono tabular-nums text-foreground">
                  {focusedDoc.peakDateCount.toLocaleString()} docs
                </div>
                <div className="text-[10px] font-mono text-muted-foreground">
                  {focusedDoc.peakDate ? formatShortDate(focusedDoc.peakDate) : "—"}
                </div>
              </div>
            </div>

            {/* Weekday Mini Bar Chart for Focused Document */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-foreground">
                Weekday Pace ({focusedDoc.short})
              </h4>
              <div className="h-36 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={focusedDoc.byWeekday.filter(
                      (w) => (w.dayIndex >= 1 && w.dayIndex <= 5) || w.total > 0,
                    )}
                    margin={{ top: 6, right: 4, left: -18, bottom: 0 }}
                  >
                    <XAxis
                      dataKey="short"
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={10}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--muted) / 0.35)" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const w = payload[0].payload;
                        return (
                          <div className="bg-popover border border-border/80 rounded-lg px-2.5 py-2 shadow-lg text-[11px] font-mono space-y-0.5">
                            <p className="font-sans font-bold text-foreground">{w.full}</p>
                            <p className="text-foreground">Avg: {w.avgPerDay}/day</p>
                            <p className="text-muted-foreground">
                              Total: {w.total.toLocaleString()} ({w.sharePct}%)
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="avgPerDay" radius={[4, 4, 0, 0]} maxBarSize={32}>
                      {focusedDoc.byWeekday
                        .filter((w) => (w.dayIndex >= 1 && w.dayIndex <= 5) || w.total > 0)
                        .map((entry) => (
                          <Cell
                            key={entry.dayIndex}
                            fill={
                              focusedDoc.peakWeekday?.dayIndex === entry.dayIndex
                                ? focusedDoc.color
                                : "hsl(var(--muted-foreground) / 0.45)"
                            }
                          />
                        ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Team Contributors for Focused Document */}
            <div className="space-y-2 pt-2 border-t border-border/45">
              <div className="flex items-center justify-between text-xs">
                <h4 className="font-semibold text-foreground flex items-center gap-1.5">
                  <Users className="size-3.5 text-primary" />
                  <span>Who Handled This Document</span>
                </h4>
                <span className="text-[11px] font-mono text-muted-foreground tabular-nums">
                  {focusedDoc.contributors.length} associates
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {focusedDoc.contributors.map((c) => (
                  <button
                    key={c.userId}
                    type="button"
                    onClick={() => onSelectMember(c.userId)}
                    className="w-full text-left p-2 rounded-lg border border-border/45 bg-background/35 hover:border-primary/40 transition-colors space-y-1 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-foreground truncate">{c.name}</span>
                      <span className="font-mono text-[11px] tabular-nums shrink-0">
                        <strong className="text-foreground">{c.count.toLocaleString()}</strong>{" "}
                        <span className="text-muted-foreground">({c.sharePct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted/50 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(3, c.sharePct)}%`,
                          backgroundColor: focusedDoc.color,
                        }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
});
