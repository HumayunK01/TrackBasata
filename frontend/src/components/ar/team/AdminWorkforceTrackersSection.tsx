import React from "react";
import {
  FileCheck2,
  Clock,
  CheckCircle2,
  Search,
  X,
  ArrowUpDown,
  List as TableIcon,
  LayoutGrid,
  Users,
  ShieldAlert,
  Flame,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Shimmer } from "@/components/ui/shimmer";
import { EmptyState } from "@/components/ar/industrial";
import { TeamMemberCard, type TeamMemberItem } from "./TeamMemberCard";
import { TeamTableView } from "./TeamTableView";
import { cn } from "@/lib/utils";
import type { DailyLog } from "@/types/log";
import {
  OPERATIONAL_FLOWS,
  type AdminIntelligenceResult,
} from "@/hooks/useAdminTeamIntelligence";

interface AdminWorkforceTrackersSectionProps {
  intel: AdminIntelligenceResult;
  isLoading: boolean;
  today: string;
  currentUserId?: string;
  memberCards: TeamMemberItem[];
  filteredMembers: TeamMemberItem[];
  recentLogsByUser: Map<string, DailyLog[]>;
  rankMap: Map<string, number>;
  topDocsMax: number;
  searchMember: string;
  onSearchMemberChange: (v: string) => void;
  onClearSearch: () => void;
  roleFilter: "all" | "admin" | "user";
  onRoleFilterChange: (r: "all" | "admin" | "user") => void;
  statusFilter: "all" | "active-today" | "inactive-today" | "disabled";
  onStatusFilterChange: (s: "all" | "active-today" | "inactive-today" | "disabled") => void;
  sortBy: "name" | "docs" | "avg" | "days";
  onSortByChange: (s: "name" | "docs" | "avg" | "days") => void;
  viewMode: "grid" | "table";
  onViewModeChange: (v: "grid" | "table") => void;
  onResetFilters: () => void;
  onSelectMember: (id: string) => void;
  onToggleRole: (targetUserId: string, currentRole: "admin" | "user") => void;
  onToggleDisabled: (targetUserId: string, name: string, shouldDisable: boolean) => void;
  onDeleteRequest: (targetUserId: string, name: string) => void;
  isRolePending?: boolean;
  isDisabledPending?: boolean;
}

export const AdminWorkforceTrackersSection = React.memo(function AdminWorkforceTrackersSection({
  intel,
  isLoading,
  today,
  currentUserId,
  memberCards,
  filteredMembers,
  recentLogsByUser,
  rankMap,
  topDocsMax,
  searchMember,
  onSearchMemberChange,
  onClearSearch,
  roleFilter,
  onRoleFilterChange,
  statusFilter,
  onStatusFilterChange,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  onResetFilters,
  onSelectMember,
  onToggleRole,
  onToggleDisabled,
  onDeleteRequest,
  isRolePending,
  isDisabledPending,
}: AdminWorkforceTrackersSectionProps) {
  const { pipelines, memberMatrix } = intel;
  const hasActiveFilters =
    Boolean(searchMember) || roleFilter !== "all" || statusFilter !== "all" || sortBy !== "name";

  return (
    <div className="space-y-6">
      {/* ── 1. Secondary Operational Pipelines: Faxed Back, Trackers, Overtime ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        {/* Card A: Faxed Back Intelligence */}
        <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between space-y-3.5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/45">
              <div className="flex items-center gap-2">
                <FileCheck2 className="size-4 text-rose-500 shrink-0" />
                <h2 className="text-sm font-bold tracking-tight text-foreground">
                  Faxed Back Intelligence
                </h2>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-md bg-rose-500/12 text-rose-600 dark:text-rose-400">
                {pipelines.faxedBack.total.toLocaleString()} packets
              </span>
            </div>

            {pipelines.faxedBack.byStatus.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                {pipelines.faxedBack.byStatus.map((st) => (
                  <span
                    key={st.status}
                    className="px-2 py-0.5 rounded-md bg-muted/65 border border-border/50 text-foreground tabular-nums"
                  >
                    {st.status}: <strong>{st.count}</strong> ({st.sharePct}%)
                  </span>
                ))}
              </div>
            )}

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-muted-foreground">
                Top Faxback Reasons
              </h3>
              {pipelines.faxedBack.topReasons.length === 0 ? (
                <p className="text-xs text-muted-foreground py-3">
                  No faxed-back documents in selected timeframe.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {pipelines.faxedBack.topReasons.slice(0, 4).map((r) => (
                    <div
                      key={r.reason}
                      className="flex items-center justify-between gap-2 text-xs py-1 border-b border-border/35 last:border-0"
                    >
                      <span className="text-foreground/90 truncate">{r.reason}</span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums text-muted-foreground shrink-0">
                        {r.count} ({r.sharePct}%)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Card B: Shared ROI & Indexable Tracker Queues */}
        <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between space-y-3.5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/45">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-emerald-500 shrink-0" />
                <h2 className="text-sm font-bold tracking-tight text-foreground">
                  ROI &amp; Indexable Trackers
                </h2>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-md bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                {(pipelines.faxTracker.total + pipelines.indexableTracker.total).toLocaleString()} tracked
              </span>
            </div>

            <div className="space-y-2.5">
              {/* ROI Fax Tracker */}
              <div className="p-3 rounded-xl border border-border/50 bg-background/40 dark:bg-black/15 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">ROI Fax Tracker</span>
                  <span className="font-mono text-[11px] font-bold text-emerald-500 tabular-nums">
                    {pipelines.faxTracker.resolutionRatePct}% resolved
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums pt-0.5">
                  <div>
                    <span className="text-muted-foreground block text-[10px]">Sent</span>
                    <strong className="text-emerald-500">{pipelines.faxTracker.resolved}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px]">Waiting</span>
                    <strong className="text-amber-500">{pipelines.faxTracker.waiting}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px]">Failed</span>
                    <strong className="text-rose-500">{pipelines.faxTracker.failed}</strong>
                  </div>
                </div>
              </div>

              {/* Indexable Tracker */}
              <div className="p-3 rounded-xl border border-border/50 bg-background/40 dark:bg-black/15 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">Indexable Tracker</span>
                  <span className="font-mono text-[11px] font-bold text-blue-500 tabular-nums">
                    {pipelines.indexableTracker.resolutionRatePct}% resolved
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums pt-0.5">
                  <div>
                    <span className="text-muted-foreground block text-[10px]">Sent</span>
                    <strong className="text-emerald-500">{pipelines.indexableTracker.resolved}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px]">Waiting</span>
                    <strong className="text-amber-500">{pipelines.indexableTracker.waiting}</strong>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[10px]">Failed</span>
                    <strong className="text-rose-500">{pipelines.indexableTracker.failed}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Card C: Overtime Productivity */}
        <section className="bg-card border border-border/65 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col justify-between space-y-3.5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border/45">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-amber-500 shrink-0" />
                <h2 className="text-sm font-bold tracking-tight text-foreground">
                  Team Overtime Output
                </h2>
              </div>
              <span className="font-mono text-xs font-bold tabular-nums px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-600 dark:text-amber-400">
                {pipelines.overtime.totalHours} hrs
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
              <div className="p-2.5 rounded-xl bg-background/40 dark:bg-black/15 border border-border/50">
                <span className="text-[10px] text-muted-foreground block font-sans">Sessions</span>
                <strong className="text-sm text-foreground">{pipelines.overtime.totalSessions}</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-background/40 dark:bg-black/15 border border-border/50">
                <span className="text-[10px] text-muted-foreground block font-sans">OT Docs</span>
                <strong className="text-sm text-foreground">
                  {pipelines.overtime.totalDocs.toLocaleString()}
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-background/40 dark:bg-black/15 border border-border/50">
                <span className="text-[10px] text-muted-foreground block font-sans">Docs/Hr</span>
                <strong className="text-sm text-emerald-500">{pipelines.overtime.docsPerHour}</strong>
              </div>
            </div>

            {pipelines.overtime.byMember.length > 0 ? (
              <div className="space-y-1 pt-1">
                {pipelines.overtime.byMember.slice(0, 3).map((m) => (
                  <div
                    key={m.userId}
                    className="flex items-center justify-between text-xs py-1 border-b border-border/35 last:border-0"
                  >
                    <span className="font-medium text-foreground truncate">{m.name}</span>
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                      {Math.round((m.minutes / 60) * 10) / 10}h ·{" "}
                      <strong className="text-foreground">{m.docs.toLocaleString()}</strong> docs
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground py-2">
                No overtime sessions logged in this period.
              </p>
            )}
          </div>
        </section>
      </div>

      {/* ── 2. Associate × Flow Specialization Matrix ── */}
      {memberMatrix.length > 0 && (
        <section className="bg-card border border-border/65 rounded-2xl shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-border/50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-foreground">
                Associate Specialization &amp; Goal Matrix
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Per-associate volume across all 5 operational flows, daily goal attainment, streak, and primary specialty.
              </p>
            </div>
            <span className="text-xs font-mono text-muted-foreground">
              Click any associate to open their full 5-tab panel
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-muted/45 border-b border-border/60 font-mono text-[11px] text-muted-foreground text-left">
                  <th className="sticky left-0 z-10 bg-muted/95 px-4 py-2.5 font-semibold text-foreground">
                    Associate
                  </th>
                  <th className="px-3 py-2.5 font-semibold text-right">Total</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Share</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Avg/Day</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Goal %</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Streak</th>
                  {OPERATIONAL_FLOWS.map((f) => (
                    <th key={f.id} className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1.5">
                        <span className="size-2 rounded-full" style={{ backgroundColor: f.color }} />
                        {f.shortLabel}
                      </span>
                    </th>
                  ))}
                  <th className="px-3.5 py-2.5 font-semibold text-left whitespace-nowrap">
                    #1 Specialty Doc
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 font-mono tabular-nums">
                {memberMatrix.map((m) => (
                  <tr
                    key={m.id}
                    onClick={() => onSelectMember(m.id)}
                    className="hover:bg-muted/30 transition-colors cursor-pointer"
                  >
                    <td className="sticky left-0 z-10 bg-card/95 px-4 py-2.5 font-sans">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "size-2 rounded-full shrink-0",
                            m.isDisabled
                              ? "bg-destructive"
                              : m.activeToday
                                ? "bg-emerald-500"
                                : "bg-muted-foreground/35",
                          )}
                        />
                        <span className="font-semibold text-foreground whitespace-nowrap">
                          {m.name}
                        </span>
                        {m.role === "admin" && (
                          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-primary/10 text-primary">
                            Admin
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-foreground">
                      {m.totalDocs.toLocaleString()}
                    </td>
                    <td className="px-3 py-2.5 text-right text-muted-foreground">
                      {m.sharePct}%
                    </td>
                    <td className="px-3 py-2.5 text-right text-foreground">{m.avgPerDay}</td>
                    <td className="px-3 py-2.5 text-right">
                      {m.goalAttainmentPct !== null ? (
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded text-[11px] font-semibold",
                            m.goalAttainmentPct >= 100
                              ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                              : m.goalAttainmentPct >= 80
                                ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                                : "bg-muted text-muted-foreground",
                          )}
                        >
                          {m.goalAttainmentPct}%
                        </span>
                      ) : (
                        <span className="text-muted-foreground/45">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {m.currentStreak > 0 ? (
                        <span className="inline-flex items-center justify-end gap-0.5 text-amber-500 font-semibold">
                          <Flame className="size-3" />
                          {m.currentStreak}d
                        </span>
                      ) : (
                        <span className="text-muted-foreground/45">0d</span>
                      )}
                    </td>
                    {OPERATIONAL_FLOWS.map((f) => {
                      const val = m.byFlow[f.id] ?? 0;
                      return (
                        <td
                          key={f.id}
                          className={cn(
                            "px-3 py-2.5 text-right",
                            val > 0 ? "text-foreground/90" : "text-muted-foreground/35",
                          )}
                        >
                          {val > 0 ? val.toLocaleString() : "—"}
                        </td>
                      );
                    })}
                    <td className="px-3.5 py-2.5 text-left font-sans whitespace-nowrap">
                      {m.topDocument ? (
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <span
                            className="size-2 rounded-full shrink-0"
                            style={{ backgroundColor: m.topDocument.color }}
                          />
                          <span className="font-medium text-foreground">
                            {m.topDocument.label}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            ({m.topDocument.count.toLocaleString()})
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ── 3. Team Roster Directory & Account Controls ── */}
      <section className="space-y-3.5">
        <div className="bg-card border border-border/65 rounded-2xl p-3 sm:p-4 shadow-2xs space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative w-full lg:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
              <Input
                className="pl-9 pr-8 h-9 text-xs w-full bg-background border-border/60 focus-visible:border-primary/50 shadow-xs"
                placeholder="Search associate by name or role…"
                value={searchMember}
                onChange={(e) => onSearchMemberChange(e.target.value)}
              />
              {searchMember && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Role Filter */}
              <div className="flex items-center p-0.5 rounded-lg bg-muted/60 border border-border/50 text-xs">
                {(["all", "admin", "user"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onRoleFilterChange(r)}
                    className={cn(
                      "px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer",
                      roleFilter === r
                        ? "bg-card text-foreground shadow-2xs font-semibold"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {r === "all" ? "All Roles" : r === "admin" ? "Admins" : "Members"}
                  </button>
                ))}
              </div>

              {/* Status Filter */}
              <select
                aria-label="Filter members by activity status"
                value={statusFilter}
                onChange={(e) =>
                  onStatusFilterChange(
                    e.target.value as "all" | "active-today" | "inactive-today" | "disabled",
                  )
                }
                className="h-8 px-2.5 text-xs bg-muted/40 border border-border/50 rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 cursor-pointer"
              >
                <option value="all">All Status</option>
                <option value="active-today">Active Today</option>
                <option value="inactive-today">No Logs Today</option>
                <option value="disabled">Disabled</option>
              </select>

              {/* Sort Order */}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ArrowUpDown className="size-3.5" />
                <select
                  aria-label="Sort team members"
                  value={sortBy}
                  onChange={(e) =>
                    onSortByChange(e.target.value as "name" | "docs" | "avg" | "days")
                  }
                  className="h-8 px-2.5 text-xs bg-muted/40 border border-border/50 rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40 cursor-pointer"
                >
                  <option value="name">Name (A–Z)</option>
                  <option value="docs">Most Documents</option>
                  <option value="avg">Highest Daily Avg</option>
                  <option value="days">Most Days Worked</option>
                </select>
              </div>

              {/* Grid vs Table Switcher */}
              <div className="flex items-center p-0.5 rounded-lg bg-muted/60 border border-border/50 text-xs">
                <button
                  type="button"
                  onClick={() => onViewModeChange("grid")}
                  title="Cards view"
                  className={cn(
                    "size-7 rounded-md grid place-items-center transition-all cursor-pointer",
                    viewMode === "grid"
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <LayoutGrid className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onViewModeChange("table")}
                  title="Dense table view"
                  className={cn(
                    "size-7 rounded-md grid place-items-center transition-all cursor-pointer",
                    viewMode === "table"
                      ? "bg-card text-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <TableIcon className="size-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-2xs text-muted-foreground pt-1 border-t border-border/40 font-mono">
            <span>
              Showing {filteredMembers.length} of {memberCards.length} associates (lifetime management roster)
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="text-primary hover:underline cursor-pointer"
              >
                Reset all filters
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <Shimmer loading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="h-44 rounded-2xl bg-card border border-border/60 p-4" />
              ))}
            </div>
          </Shimmer>
        ) : memberCards.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No Team Members Found"
            hint="Invite team members to begin tracking."
          />
        ) : filteredMembers.length === 0 ? (
          <div className="bg-card border border-border/60 rounded-xl p-8 text-center space-y-3">
            <ShieldAlert className="size-6 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium text-foreground">No members match your active filters</p>
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : viewMode === "table" ? (
          <TeamTableView
            members={filteredMembers}
            logsByUser={recentLogsByUser}
            currentUserId={currentUserId}
            today={today}
            topDocsMax={topDocsMax}
            onSelectMember={onSelectMember}
            onToggleRole={onToggleRole}
            onToggleDisabled={onToggleDisabled}
            onDeleteRequest={onDeleteRequest}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMembers.map((m) => {
              const memberTodayLog = (recentLogsByUser.get(m.id) ?? []).find(
                (l) => l.log_date === today,
              );
              const rank = rankMap.get(m.id);
              const relativePercent = Math.round((m.totalDocs / topDocsMax) * 100);

              return (
                <TeamMemberCard
                  key={m.id}
                  member={m}
                  isMe={m.id === currentUserId}
                  todayEntry={memberTodayLog}
                  rank={rank}
                  relativePercent={relativePercent}
                  onSelect={() => onSelectMember(m.id)}
                  onToggleRole={onToggleRole}
                  onDeleteRequest={onDeleteRequest}
                  onToggleDisabled={onToggleDisabled}
                  isRolePending={isRolePending}
                  isDisabledPending={isDisabledPending}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
});
