import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin, type Profile } from "@/hooks/useProfile";
import type { Category } from "@/hooks/useCategories";
import { colorForKey } from "@/lib/cat-colors";
import { computeStreaks } from "@/lib/log-utils";
import { addDaysISO, diffDaysISO, isoDate, type DailyLog } from "@/types/log";
import { isResolved } from "./useTracker";

// ── Operational Flow Taxonomy ────────────────────────────────────────────────

export type FlowId = "intake" | "indexing" | "diagnostics" | "roi" | "outbound";

export interface FlowDefinition {
  id: FlowId;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  keys: string[];
}

export const OPERATIONAL_FLOWS: FlowDefinition[] = [
  {
    id: "intake",
    label: "Inbox & Patient Triage",
    shortLabel: "Inbox Triage",
    description: "Incoming faxes triaged to Indexing or registered as new patient charts",
    color: "#10b981", // emerald-500
    keys: ["moved_to_indexing", "moved_to_inbox", "patient_chart_created"],
  },
  {
    id: "indexing",
    label: "Indexing & Clinical Filing",
    shortLabel: "Indexing & EHR",
    description: "Clinical documents indexed, verified, and filed into NextGen EHR",
    color: "#3b82f6", // blue-500
    keys: ["worked_on_indexing", "worked_on_clinical_document", "worked_on_ng"],
  },
  {
    id: "diagnostics",
    label: "Cardiac Diagnostics",
    shortLabel: "EKG & Cath",
    description: "Single/split EKGs, Email EKGs, and Cath Lab procedure records",
    color: "#8b5cf6", // violet-500
    keys: ["ekg", "email_ekg", "cath_lab"],
  },
  {
    id: "roi",
    label: "Medical Records & ROI",
    shortLabel: "ROI & Sharecare",
    description: "Release of Information packets and Sharecare processing",
    color: "#f59e0b", // amber-500
    keys: ["roi", "faxed_to_sharecare_for_processing"],
  },
  {
    id: "outbound",
    label: "Faxback, Outbox & Exceptions",
    shortLabel: "Faxback & Outbox",
    description: "Clinic faxbacks, outbound queue items, and failed filing recovery",
    color: "#f43f5e", // rose-500
    keys: ["fax_back", "worked_on_outbox", "worked_on_filing_failed"],
  },
];

const KEY_TO_FLOW = new Map<string, FlowId>();
for (const flow of OPERATIONAL_FLOWS) {
  for (const k of flow.keys) {
    KEY_TO_FLOW.set(k, flow.id);
  }
}

export function resolveFlowForKey(key: string, label?: string): FlowId {
  const direct = KEY_TO_FLOW.get(key);
  if (direct) return direct;
  const hay = `${key} ${label ?? ""}`.toLowerCase();
  if (hay.includes("ekg") || hay.includes("cath") || hay.includes("echo") || hay.includes("holter")) {
    return "diagnostics";
  }
  if (hay.includes("roi") || hay.includes("sharecare") || hay.includes("record")) {
    return "roi";
  }
  if (hay.includes("fax") || hay.includes("outbox") || hay.includes("fail") || hay.includes("reject")) {
    return "outbound";
  }
  if (hay.includes("moved") || hay.includes("inbox") || hay.includes("chart") || hay.includes("referral")) {
    return "intake";
  }
  return "indexing";
}

function isJunkKey(key: string, label?: string): boolean {
  const norm = (s?: string) => (s ?? "").toLowerCase().replace(/[\s_-]+/g, "");
  return norm(key) === "banchod" || norm(label) === "banchod";
}

export function humanizeKey(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\bNg\b/g, "NG")
    .replace(/\bRoi\b/g, "ROI")
    .replace(/\bEkg\b/g, "EKG");
}

// ── Raw Admin Dataset Types ──────────────────────────────────────────────────

export interface AdminFaxedBackRow {
  id: string;
  file_name: string;
  patient_name: string;
  worked_on: string;
  status: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

export interface AdminOvertimeRow {
  id: string;
  ot_date: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  account_name: string;
  doc_count: number;
  created_by: string;
}

export interface AdminTrackerRow {
  id: string;
  account_id: string;
  step1: "Failed" | "Successfully Sent" | "Waiting" | "Pending";
  step2: "Failed" | "Successfully Sent" | "Waiting" | "Pending" | null;
  step3: "Failed" | "Successfully Sent" | "Waiting" | "Pending" | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface AdminFaxAccount {
  id: string;
  name: string;
}

export interface AdminRawDataset {
  logs: DailyLog[];
  faxedBack: AdminFaxedBackRow[];
  overtime: AdminOvertimeRow[];
  faxTracker: AdminTrackerRow[];
  indexableTracker: AdminTrackerRow[];
  faxAccounts: AdminFaxAccount[];
}

// ── Computed Intelligence Types ──────────────────────────────────────────────

export interface WeekdayCell {
  dayIndex: number; // 1=Mon..5=Fri, 6=Sat, 0=Sun
  short: string;
  full: string;
  total: number;
  clinicDays: number;
  avgPerDay: number;
  sharePct: number;
}

export interface PeakWeekdayInfo {
  dayIndex: number;
  short: string;
  full: string;
  avgPerDay: number;
  total: number;
  surgePct: number; // % above overall daily average for this doc/flow
}

export interface ContributorShare {
  userId: string;
  name: string;
  initials: string;
  role: string;
  count: number;
  sharePct: number;
}

export interface DocumentIntel {
  key: string;
  label: string;
  short: string;
  color: string;
  flowId: FlowId;
  flowLabel: string;
  flowColor: string;
  totalDocs: number;
  sharePct: number;
  prevDocs: number;
  deltaPct: number | null;
  activeDaysCount: number;
  avgPerClinicDay: number;
  peakDate: string | null;
  peakDateCount: number;
  byWeekday: WeekdayCell[];
  peakWeekday: PeakWeekdayInfo | null;
  sparkline14: number[];
  contributors: ContributorShare[];
}

export interface FlowIntel {
  id: FlowId;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  totalDocs: number;
  sharePct: number;
  prevDocs: number;
  deltaPct: number | null;
  avgPerClinicDay: number;
  peakDate: string | null;
  peakDateCount: number;
  byWeekday: WeekdayCell[];
  peakWeekday: PeakWeekdayInfo | null;
  documents: DocumentIntel[];
}

export interface MonthlyBucket {
  monthKey: string; // YYYY-MM
  shortLabel: string; // e.g. Nov '26
  fullLabel: string; // e.g. November 2026
  totalDocs: number;
  momDeltaPct: number | null;
  workingDays: number; // unique clinic working dates
  memberShifts: number;
  activeAssociates: number;
  clinicDailyAvg: number;
  associateShiftAvg: number;
  peakDate: string | null;
  peakDateDocs: number;
  byDocument: Record<string, number>;
  byFlow: Record<FlowId, number>;
  faxedBackCount: number;
  otMinutes: number;
  otDocs: number;
  topDocument: { key: string; label: string; count: number; sharePct: number } | null;
}

export interface DailyPoint {
  date: string;
  dayIndex: number;
  weekdayShort: string;
  weekdayFull: string;
  totalDocs: number;
  activeMembers: number;
  avgPerMember: number;
  byFlow: Record<FlowId, number>;
  byDocument: Record<string, number>;
  topDocKey: string | null;
  topDocLabel: string | null;
  topDocCount: number;
  topFlowId: FlowId | null;
  topFlowLabel: string | null;
}

export interface ClinicWeekdayBucket {
  dayIndex: number;
  short: string;
  full: string;
  clinicDays: number;
  memberShifts: number;
  totalDocs: number;
  avgPerClinicDay: number;
  avgPerShift: number;
  peakSingleDay: number;
  peakDate: string | null;
  sharePct: number;
  diffVsOverallPct: number;
  byFlow: Record<FlowId, number>;
  byDocument: Record<string, number>;
  topDocument: { label: string; count: number } | null;
  topFlow: { label: string; count: number; color: string } | null;
}

export interface MemberIntel {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  initials: string;
  role: "admin" | "user";
  isDisabled: boolean;
  dailyGoal: number;
  totalDocs: number;
  sharePct: number;
  daysWorked: number;
  offDays: number;
  avgPerDay: number;
  goalAttainmentPct: number | null;
  todayDocs: number;
  activeToday: boolean;
  currentStreak: number;
  bestStreak: number;
  byDocument: Record<string, number>;
  byFlow: Record<FlowId, number>;
  topDocument: { key: string; label: string; count: number; color: string } | null;
  faxedBackCount: number;
  otMinutes: number;
  otDocs: number;
}

export interface TrackerPipelineSummary {
  total: number;
  resolved: number;
  waiting: number;
  failed: number;
  resolutionRatePct: number;
  byAccount: { accountId: string; accountName: string; total: number; resolved: number; waiting: number; failed: number }[];
}

export interface FaxedBackIntel {
  total: number;
  byStatus: { status: string; count: number; sharePct: number }[];
  topReasons: { reason: string; count: number; sharePct: number }[];
  byWeekday: { short: string; count: number }[];
  byMember: { userId: string; name: string; count: number }[];
}

export interface OvertimeIntel {
  totalSessions: number;
  totalMinutes: number;
  totalHours: number;
  totalDocs: number;
  docsPerHour: number;
  byMember: { userId: string; name: string; sessions: number; minutes: number; docs: number }[];
}

export interface AdminIntelligenceResult {
  availableMonths: { monthKey: string; shortLabel: string; fullLabel: string; totalDocs: number; workingDays: number }[];
  earliestDate: string | null;
  latestDate: string | null;
  kpis: {
    totalDocs: number;
    prevPeriodDocs: number;
    periodDeltaPct: number | null;
    uniqueWorkingDates: number;
    totalMemberShifts: number;
    offAndLeaveShifts: number;
    clinicDailyAvg: number;
    memberShiftAvg: number;
    todayDocs: number;
    activeTodayCount: number;
    activeRosterCount: number;
    disabledRosterCount: number;
    peakDay: DailyPoint | null;
    peakWeekday: ClinicWeekdayBucket | null;
    totalDocumentTypesActive: number;
    totalFaxedBack: number;
    totalOtHours: number;
    totalOtDocs: number;
    faxTrackerResolved: number;
    indexableTrackerResolved: number;
  };
  /** All-time month-by-month ledger (never truncated by single-month selection unless custom range) */
  allMonthsLedger: MonthlyBucket[];
  /** Filtered month-by-month series matching active date range */
  filteredMonthsLedger: MonthlyBucket[];
  documents: DocumentIntel[];
  flows: FlowIntel[];
  weekdays: ClinicWeekdayBucket[];
  dailySeries: DailyPoint[];
  /** Last 90 days (or full filtered span) for calendar heatmap */
  calendarDays: DailyPoint[];
  peakDays: DailyPoint[];
  lightestDays: DailyPoint[];
  memberMatrix: MemberIntel[];
  pipelines: {
    faxedBack: FaxedBackIntel;
    faxTracker: TrackerPipelineSummary;
    indexableTracker: TrackerPipelineSummary;
    overtime: OvertimeIntel;
  };
}

// ── Weekday Constants & Helpers ──────────────────────────────────────────────

export const WEEKDAY_ORDER: { dayIndex: number; short: string; full: string }[] = [
  { dayIndex: 1, short: "Mon", full: "Monday" },
  { dayIndex: 2, short: "Tue", full: "Tuesday" },
  { dayIndex: 3, short: "Wed", full: "Wednesday" },
  { dayIndex: 4, short: "Thu", full: "Thursday" },
  { dayIndex: 5, short: "Fri", full: "Friday" },
  { dayIndex: 6, short: "Sat", full: "Saturday" },
  { dayIndex: 0, short: "Sun", full: "Sunday" },
];

export function getDayOfWeekUTC(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return 1;
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();
}

export function formatMonthLabels(monthKey: string): { shortLabel: string; fullLabel: string } {
  const [y, m] = monthKey.split("-").map(Number);
  if (!y || !m) return { shortLabel: monthKey, fullLabel: monthKey };
  const dt = new Date(Date.UTC(y, m - 1, 15, 12, 0, 0));
  return {
    shortLabel: dt.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }),
    fullLabel: dt.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }),
  };
}

function emptyFlowRecord(): Record<FlowId, number> {
  return { intake: 0, indexing: 0, diagnostics: 0, roi: 0, outbound: 0 };
}

function classifyFaxbackReason(raw: string | null | undefined): string {
  const s = (raw ?? "").trim();
  if (!s) return "Unspecified / No Note";
  const low = s.toLowerCase();
  if (low.includes("no patient found") || low.includes("update your system")) {
    return "No patient found in system";
  }
  if (low.includes("not recently seen") || low.includes("last encounter")) {
    return "Not recently seen (old encounter)";
  }
  if (low.includes("not seen by phoenix heart")) {
    return "Patient not seen by Phoenix Heart";
  }
  if (low.includes("medical records not available")) {
    return "Medical records not available";
  }
  if (low.includes("incomplete") || low.includes("refax") || low.includes("missing page")) {
    return "Incomplete document — refax requested";
  }
  if (low.includes("valarie")) {
    return "Valarie Faxback Needed (Miscategorized)";
  }
  if (low.includes("illegible") || low.includes("blurry") || low.includes("blank")) {
    return "Illegible / blank pages";
  }
  return s.length > 48 ? `${s.slice(0, 45)}…` : s;
}

function summarizeTracker(
  rows: AdminTrackerRow[],
  accountsMap: Map<string, string>,
  startDate?: string | null,
  endDate?: string | null,
): TrackerPipelineSummary {
  const filtered = rows.filter((r) => {
    if (!startDate && !endDate) return true;
    const d = (r.updated_at || r.created_at || "").slice(0, 10);
    if (!d) return true;
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  });

  let resolved = 0;
  let waiting = 0;
  let failed = 0;
  const byAcc = new Map<string, { total: number; resolved: number; waiting: number; failed: number }>();

  for (const r of filtered) {
    const acc = byAcc.get(r.account_id) ?? { total: 0, resolved: 0, waiting: 0, failed: 0 };
    acc.total += 1;

    if (isResolved(r)) {
      resolved += 1;
      acc.resolved += 1;
    } else if (r.step3 === "Failed" || (r.step1 === "Failed" && r.step2 === "Failed" && !r.step3)) {
      failed += 1;
      acc.failed += 1;
    } else {
      waiting += 1;
      acc.waiting += 1;
    }
    byAcc.set(r.account_id, acc);
  }

  const total = filtered.length;
  return {
    total,
    resolved,
    waiting,
    failed,
    resolutionRatePct: total > 0 ? Math.round((resolved / total) * 1000) / 10 : 0,
    byAccount: Array.from(byAcc.entries())
      .map(([accountId, stats]) => ({
        accountId,
        accountName: accountsMap.get(accountId) ?? "Shared Account",
        ...stats,
      }))
      .sort((a, b) => b.total - a.total),
  };
}

// ── Pure Aggregation Engine ──────────────────────────────────────────────────

export function computeAdminIntelligence(params: {
  dataset: AdminRawDataset;
  categories: Category[];
  profiles: Profile[];
  startDate?: string | null;
  endDate?: string | null;
  today?: string;
}): AdminIntelligenceResult {
  const {
    dataset,
    categories,
    profiles,
    startDate = null,
    endDate = null,
    today = isoDate(),
  } = params;

  const { logs, faxedBack, overtime, faxTracker, indexableTracker, faxAccounts } = dataset;

  const catMetaMap = new Map<string, Category>(categories.map((c) => [c.key, c]));
  const profileMap = new Map<string, Profile>(profiles.map((p) => [p.id, p]));
  const accountsMap = new Map<string, string>(faxAccounts.map((a) => [a.id, a.name]));

  const getCategoryInfo = (key: string) => {
    const meta = catMetaMap.get(key);
    const label = meta?.label || humanizeKey(key);
    const short = meta?.short || label.slice(0, 8).toUpperCase();
    const flowId = resolveFlowForKey(key, label);
    const flowDef = OPERATIONAL_FLOWS.find((f) => f.id === flowId)!;
    return {
      key,
      label,
      short,
      color: colorForKey(key),
      flowId,
      flowLabel: flowDef.label,
      flowColor: flowDef.color,
    };
  };

  // 1. Discover earliest/latest dates & all-time monthly ledger
  let earliestDate: string | null = null;
  let latestDate: string | null = null;

  for (const l of logs) {
    if (!earliestDate || l.log_date < earliestDate) earliestDate = l.log_date;
    if (!latestDate || l.log_date > latestDate) latestDate = l.log_date;
  }

  const buildMonthlyBuckets = (
    sourceLogs: DailyLog[],
    sourceFaxed: AdminFaxedBackRow[],
    sourceOt: AdminOvertimeRow[],
  ): MonthlyBucket[] => {
    const map = new Map<
      string,
      {
        totalDocs: number;
        workingDates: Set<string>;
        memberShifts: number;
        associates: Set<string>;
        byDateDocs: Map<string, number>;
        byDocument: Record<string, number>;
        byFlow: Record<FlowId, number>;
        faxedBackCount: number;
        otMinutes: number;
        otDocs: number;
      }
    >();

    const ensure = (mk: string) => {
      let b = map.get(mk);
      if (!b) {
        b = {
          totalDocs: 0,
          workingDates: new Set(),
          memberShifts: 0,
          associates: new Set(),
          byDateDocs: new Map(),
          byDocument: {},
          byFlow: emptyFlowRecord(),
          faxedBackCount: 0,
          otMinutes: 0,
          otDocs: 0,
        };
        map.set(mk, b);
      }
      return b;
    };

    for (const log of sourceLogs) {
      if (log.is_off_day) continue;
      const mk = log.log_date.slice(0, 7);
      if (mk.length !== 7) continue;
      const bucket = ensure(mk);

      let logSum = 0;
      const counts = (log.counts ?? {}) as Record<string, number>;
      for (const [k, rawVal] of Object.entries(counts)) {
        const val = Number(rawVal);
        if (!Number.isFinite(val) || val <= 0 || isJunkKey(k, catMetaMap.get(k)?.label)) continue;
        logSum += val;
        bucket.byDocument[k] = (bucket.byDocument[k] ?? 0) + val;
        const fid = resolveFlowForKey(k, catMetaMap.get(k)?.label);
        bucket.byFlow[fid] += val;
      }

      if (logSum > 0) {
        bucket.totalDocs += logSum;
        bucket.workingDates.add(log.log_date);
        bucket.memberShifts += 1;
        bucket.associates.add(log.user_id);
        bucket.byDateDocs.set(log.log_date, (bucket.byDateDocs.get(log.log_date) ?? 0) + logSum);
      }
    }

    for (const fb of sourceFaxed) {
      const mk = (fb.worked_on || fb.created_at || "").slice(0, 7);
      if (mk.length === 7 && map.has(mk)) {
        ensure(mk).faxedBackCount += 1;
      } else if (mk.length === 7) {
        ensure(mk).faxedBackCount += 1;
      }
    }

    for (const ot of sourceOt) {
      const mk = (ot.ot_date || "").slice(0, 7);
      if (mk.length === 7) {
        const b = ensure(mk);
        b.otMinutes += Number(ot.duration_minutes ?? 0);
        b.otDocs += Number(ot.doc_count ?? 0);
      }
    }

    const sortedKeysAsc = Array.from(map.keys()).sort();
    const ascBuckets: MonthlyBucket[] = sortedKeysAsc.map((mk, idx) => {
      const b = map.get(mk)!;
      const { shortLabel, fullLabel } = formatMonthLabels(mk);
      const prevKey = idx > 0 ? sortedKeysAsc[idx - 1] : null;
      const prevDocs = prevKey ? map.get(prevKey)!.totalDocs : 0;
      const momDeltaPct =
        prevKey && prevDocs > 0 ? Math.round(((b.totalDocs - prevDocs) / prevDocs) * 1000) / 10 : null;

      let peakDate: string | null = null;
      let peakDateDocs = 0;
      for (const [dt, cnt] of b.byDateDocs.entries()) {
        if (cnt > peakDateDocs) {
          peakDateDocs = cnt;
          peakDate = dt;
        }
      }

      let topDocEntry: { key: string; label: string; count: number; sharePct: number } | null = null;
      for (const [k, cnt] of Object.entries(b.byDocument)) {
        if (!topDocEntry || cnt > topDocEntry.count) {
          const info = getCategoryInfo(k);
          topDocEntry = {
            key: k,
            label: info.label,
            count: cnt,
            sharePct: b.totalDocs > 0 ? Math.round((cnt / b.totalDocs) * 1000) / 10 : 0,
          };
        }
      }

      const workingDays = b.workingDates.size;
      return {
        monthKey: mk,
        shortLabel,
        fullLabel,
        totalDocs: b.totalDocs,
        momDeltaPct,
        workingDays,
        memberShifts: b.memberShifts,
        activeAssociates: b.associates.size,
        clinicDailyAvg: workingDays > 0 ? Math.round(b.totalDocs / workingDays) : 0,
        associateShiftAvg: b.memberShifts > 0 ? Math.round(b.totalDocs / b.memberShifts) : 0,
        peakDate,
        peakDateDocs,
        byDocument: b.byDocument,
        byFlow: b.byFlow,
        faxedBackCount: b.faxedBackCount,
        otMinutes: b.otMinutes,
        otDocs: b.otDocs,
        topDocument: topDocEntry,
      };
    });

    return ascBuckets;
  };

  const allMonthsAsc = buildMonthlyBuckets(logs, faxedBack, overtime);
  const availableMonths = [...allMonthsAsc]
    .reverse()
    .filter((m) => m.totalDocs > 0 || m.faxedBackCount > 0 || m.otMinutes > 0)
    .map((m) => ({
      monthKey: m.monthKey,
      shortLabel: m.shortLabel,
      fullLabel: m.fullLabel,
      totalDocs: m.totalDocs,
      workingDays: m.workingDays,
    }));

  // 2. Filter logs, faxedBack, and overtime to active [startDate, endDate]
  const inRange = (d: string) => {
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  };

  const filteredLogs = logs.filter((l) => inRange(l.log_date));
  const filteredFaxedBack = faxedBack.filter((fb) => inRange((fb.worked_on || fb.created_at || "").slice(0, 10)));
  const filteredOvertime = overtime.filter((ot) => inRange(ot.ot_date));

  // Previous comparison window (equal length immediately prior when startDate & endDate exist)
  let prevStart: string | null = null;
  let prevEnd: string | null = null;
  if (startDate && endDate && startDate <= endDate) {
    const spanDays = diffDaysISO(startDate, endDate) + 1;
    prevEnd = addDaysISO(startDate, -1);
    prevStart = addDaysISO(startDate, -spanDays);
  }
  const prevLogs =
    prevStart && prevEnd
      ? logs.filter((l) => !l.is_off_day && l.log_date >= prevStart! && l.log_date <= prevEnd!)
      : [];

  const prevDocTotals: Record<string, number> = {};
  const prevFlowTotals = emptyFlowRecord();
  let prevPeriodDocs = 0;
  for (const l of prevLogs) {
    for (const [k, rawV] of Object.entries((l.counts ?? {}) as Record<string, number>)) {
      const v = Number(rawV);
      if (!Number.isFinite(v) || v <= 0 || isJunkKey(k, catMetaMap.get(k)?.label)) continue;
      prevPeriodDocs += v;
      prevDocTotals[k] = (prevDocTotals[k] ?? 0) + v;
      prevFlowTotals[resolveFlowForKey(k, catMetaMap.get(k)?.label)] += v;
    }
  }

  const filteredMonthsLedger = buildMonthlyBuckets(filteredLogs, filteredFaxedBack, filteredOvertime);

  // 3. Single-pass aggregation over filteredLogs
  let totalDocs = 0;
  let totalMemberShifts = 0;
  let offAndLeaveShifts = 0;

  const clinicWorkingDates = new Set<string>();
  const clinicDatesByDow = new Map<number, Set<string>>();
  for (const w of WEEKDAY_ORDER) clinicDatesByDow.set(w.dayIndex, new Set());

  const dateAgg = new Map<
    string,
    {
      totalDocs: number;
      users: Set<string>;
      byFlow: Record<FlowId, number>;
      byDocument: Record<string, number>;
    }
  >();

  const docAgg = new Map<
    string,
    {
      total: number;
      dates: Map<string, number>;
      byDow: Map<number, number>;
      byUser: Map<string, number>;
    }
  >();

  // Seed all canonical categories so zero-volume categories are still known if needed
  for (const c of categories) {
    if (!isJunkKey(c.key, c.label)) {
      docAgg.set(c.key, {
        total: 0,
        dates: new Map(),
        byDow: new Map(),
        byUser: new Map(),
      });
    }
  }

  const userRangeAgg = new Map<
    string,
    {
      totalDocs: number;
      daysWorked: number;
      offDays: number;
      byDoc: Record<string, number>;
      byFlow: Record<FlowId, number>;
    }
  >();

  for (const log of filteredLogs) {
    let uAgg = userRangeAgg.get(log.user_id);
    if (!uAgg) {
      uAgg = { totalDocs: 0, daysWorked: 0, offDays: 0, byDoc: {}, byFlow: emptyFlowRecord() };
      userRangeAgg.set(log.user_id, uAgg);
    }

    if (log.is_off_day) {
      offAndLeaveShifts += 1;
      uAgg.offDays += 1;
      continue;
    }

    const dow = getDayOfWeekUTC(log.log_date);
    let logTotal = 0;
    const counts = (log.counts ?? {}) as Record<string, number>;

    let dEntry = dateAgg.get(log.log_date);
    if (!dEntry) {
      dEntry = { totalDocs: 0, users: new Set(), byFlow: emptyFlowRecord(), byDocument: {} };
      dateAgg.set(log.log_date, dEntry);
    }

    for (const [k, rawVal] of Object.entries(counts)) {
      const val = Number(rawVal);
      if (!Number.isFinite(val) || val <= 0 || isJunkKey(k, catMetaMap.get(k)?.label)) continue;

      logTotal += val;
      const fid = resolveFlowForKey(k, catMetaMap.get(k)?.label);

      dEntry.byDocument[k] = (dEntry.byDocument[k] ?? 0) + val;
      dEntry.byFlow[fid] += val;

      uAgg.byDoc[k] = (uAgg.byDoc[k] ?? 0) + val;
      uAgg.byFlow[fid] += val;

      let da = docAgg.get(k);
      if (!da) {
        da = { total: 0, dates: new Map(), byDow: new Map(), byUser: new Map() };
        docAgg.set(k, da);
      }
      da.total += val;
      da.dates.set(log.log_date, (da.dates.get(log.log_date) ?? 0) + val);
      da.byDow.set(dow, (da.byDow.get(dow) ?? 0) + val);
      da.byUser.set(log.user_id, (da.byUser.get(log.user_id) ?? 0) + val);
    }

    if (logTotal > 0) {
      totalDocs += logTotal;
      totalMemberShifts += 1;
      uAgg.daysWorked += 1;
      uAgg.totalDocs += logTotal;

      clinicWorkingDates.add(log.log_date);
      clinicDatesByDow.get(dow)?.add(log.log_date);
      dEntry.totalDocs += logTotal;
      dEntry.users.add(log.user_id);
    }
  }

  // Also compute today's live metrics from full `logs` (always real-time for today regardless of historical filter!)
  let todayDocs = 0;
  const activeTodayUsers = new Set<string>();
  const todayDocsByUser = new Map<string, number>();
  const allLogsByUser = new Map<string, DailyLog[]>();

  for (const log of logs) {
    const arr = allLogsByUser.get(log.user_id);
    if (arr) arr.push(log);
    else allLogsByUser.set(log.user_id, [log]);

    if (log.log_date === today && !log.is_off_day) {
      let sum = 0;
      for (const [k, rawV] of Object.entries((log.counts ?? {}) as Record<string, number>)) {
        const v = Number(rawV);
        if (Number.isFinite(v) && v > 0 && !isJunkKey(k, catMetaMap.get(k)?.label)) sum += v;
      }
      if (sum > 0) {
        todayDocs += sum;
        activeTodayUsers.add(log.user_id);
        todayDocsByUser.set(log.user_id, (todayDocsByUser.get(log.user_id) ?? 0) + sum);
      }
    }
  }

  const uniqueWorkingDates = clinicWorkingDates.size;
  const sortedActiveDatesAsc = Array.from(clinicWorkingDates).sort();
  const recent14Dates = sortedActiveDatesAsc.slice(-14);

  // 4. Build Daily Series & Peak/Lightest Days
  const dailySeries: DailyPoint[] = sortedActiveDatesAsc.map((dt) => {
    const entry = dateAgg.get(dt)!;
    const dow = getDayOfWeekUTC(dt);
    const wdMeta = WEEKDAY_ORDER.find((w) => w.dayIndex === dow) ?? WEEKDAY_ORDER[0];

    let topDocKey: string | null = null;
    let topDocLabel: string | null = null;
    let topDocCount = 0;
    for (const [k, cnt] of Object.entries(entry.byDocument)) {
      if (cnt > topDocCount) {
        topDocCount = cnt;
        topDocKey = k;
        topDocLabel = getCategoryInfo(k).label;
      }
    }

    let topFlowId: FlowId | null = null;
    let topFlowLabel: string | null = null;
    let topFlowCount = 0;
    for (const f of OPERATIONAL_FLOWS) {
      const cnt = entry.byFlow[f.id];
      if (cnt > topFlowCount) {
        topFlowCount = cnt;
        topFlowId = f.id;
        topFlowLabel = f.shortLabel;
      }
    }

    const activeMembers = entry.users.size;
    return {
      date: dt,
      dayIndex: dow,
      weekdayShort: wdMeta.short,
      weekdayFull: wdMeta.full,
      totalDocs: entry.totalDocs,
      activeMembers,
      avgPerMember: activeMembers > 0 ? Math.round(entry.totalDocs / activeMembers) : 0,
      byFlow: entry.byFlow,
      byDocument: entry.byDocument,
      topDocKey,
      topDocLabel,
      topDocCount,
      topFlowId,
      topFlowLabel,
    };
  });

  const peakDays = [...dailySeries].sort((a, b) => b.totalDocs - a.totalDocs).slice(0, 10);
  const lightestDays = [...dailySeries]
    .filter((d) => d.dayIndex >= 1 && d.dayIndex <= 5 && d.totalDocs > 0)
    .sort((a, b) => a.totalDocs - b.totalDocs)
    .slice(0, 8);

  // 5. Build Document Intelligence
  const documents: DocumentIntel[] = Array.from(docAgg.entries())
    .filter(([_, stats]) => stats.total > 0)
    .map(([key, stats]) => {
      const info = getCategoryInfo(key);
      const prev = prevDocTotals[key] ?? 0;
      const deltaPct =
        prevStart && prev > 0 ? Math.round(((stats.total - prev) / prev) * 1000) / 10 : null;

      let peakDate: string | null = null;
      let peakDateCount = 0;
      for (const [dt, cnt] of stats.dates.entries()) {
        if (cnt > peakDateCount) {
          peakDateCount = cnt;
          peakDate = dt;
        }
      }

      const avgPerClinicDay =
        uniqueWorkingDates > 0 ? Math.round((stats.total / uniqueWorkingDates) * 10) / 10 : 0;

      const byWeekday: WeekdayCell[] = WEEKDAY_ORDER.map((wd) => {
        const tot = stats.byDow.get(wd.dayIndex) ?? 0;
        const cDays = clinicDatesByDow.get(wd.dayIndex)?.size ?? 0;
        const avg = cDays > 0 ? Math.round((tot / cDays) * 10) / 10 : 0;
        return {
          dayIndex: wd.dayIndex,
          short: wd.short,
          full: wd.full,
          total: tot,
          clinicDays: cDays,
          avgPerDay: avg,
          sharePct: stats.total > 0 ? Math.round((tot / stats.total) * 1000) / 10 : 0,
        };
      });

      const activeWd = byWeekday.filter((w) => w.total > 0 && w.clinicDays > 0);
      let peakWeekday: PeakWeekdayInfo | null = null;
      if (activeWd.length > 0) {
        const best = activeWd.reduce((a, b) =>
          b.avgPerDay > a.avgPerDay || (b.avgPerDay === a.avgPerDay && b.total > a.total) ? b : a,
        );
        const surgePct =
          avgPerClinicDay > 0
            ? Math.round(((best.avgPerDay - avgPerClinicDay) / avgPerClinicDay) * 100)
            : 0;
        peakWeekday = {
          dayIndex: best.dayIndex,
          short: best.short,
          full: best.full,
          avgPerDay: best.avgPerDay,
          total: best.total,
          surgePct,
        };
      }

      const contributors: ContributorShare[] = Array.from(stats.byUser.entries())
        .filter(([_, cnt]) => cnt > 0)
        .map(([uid, cnt]) => {
          const p = profileMap.get(uid);
          const name = p ? `${p.first_name || ""} ${p.last_name || ""}`.trim() || "Associate" : "Associate";
          const initials = p
            ? ((p.first_name?.[0] || "") + (p.last_name?.[0] || "")).toUpperCase() || "?"
            : "?";
          return {
            userId: uid,
            name,
            initials,
            role: p?.role ?? "user",
            count: cnt,
            sharePct: stats.total > 0 ? Math.round((cnt / stats.total) * 1000) / 10 : 0,
          };
        })
        .sort((a, b) => b.count - a.count);

      return {
        ...info,
        totalDocs: stats.total,
        sharePct: totalDocs > 0 ? Math.round((stats.total / totalDocs) * 1000) / 10 : 0,
        prevDocs: prev,
        deltaPct,
        activeDaysCount: stats.dates.size,
        avgPerClinicDay,
        peakDate,
        peakDateCount,
        byWeekday,
        peakWeekday,
        sparkline14: recent14Dates.map((dt) => stats.dates.get(dt) ?? 0),
        contributors,
      };
    })
    .sort((a, b) => b.totalDocs - a.totalDocs);

  // 6. Build Operational Flows Intelligence
  const flows: FlowIntel[] = OPERATIONAL_FLOWS.map((fDef) => {
    const flowDocs = documents.filter((d) => d.flowId === fDef.id);
    const fTotal = flowDocs.reduce((s, d) => s + d.totalDocs, 0);
    const prev = prevFlowTotals[fDef.id] ?? 0;
    const deltaPct = prevStart && prev > 0 ? Math.round(((fTotal - prev) / prev) * 1000) / 10 : null;

    let peakDate: string | null = null;
    let peakDateCount = 0;
    for (const dp of dailySeries) {
      const cnt = dp.byFlow[fDef.id];
      if (cnt > peakDateCount) {
        peakDateCount = cnt;
        peakDate = dp.date;
      }
    }

    const avgPerClinicDay =
      uniqueWorkingDates > 0 ? Math.round((fTotal / uniqueWorkingDates) * 10) / 10 : 0;

    const byWeekday: WeekdayCell[] = WEEKDAY_ORDER.map((wd) => {
      const tot = flowDocs.reduce((s, d) => {
        const cell = d.byWeekday.find((w) => w.dayIndex === wd.dayIndex);
        return s + (cell?.total ?? 0);
      }, 0);
      const cDays = clinicDatesByDow.get(wd.dayIndex)?.size ?? 0;
      const avg = cDays > 0 ? Math.round((tot / cDays) * 10) / 10 : 0;
      return {
        dayIndex: wd.dayIndex,
        short: wd.short,
        full: wd.full,
        total: tot,
        clinicDays: cDays,
        avgPerDay: avg,
        sharePct: fTotal > 0 ? Math.round((tot / fTotal) * 1000) / 10 : 0,
      };
    });

    const activeWd = byWeekday.filter((w) => w.total > 0 && w.clinicDays > 0);
    let peakWeekday: PeakWeekdayInfo | null = null;
    if (activeWd.length > 0) {
      const best = activeWd.reduce((a, b) =>
        b.avgPerDay > a.avgPerDay || (b.avgPerDay === a.avgPerDay && b.total > a.total) ? b : a,
      );
      const surgePct =
        avgPerClinicDay > 0
          ? Math.round(((best.avgPerDay - avgPerClinicDay) / avgPerClinicDay) * 100)
          : 0;
      peakWeekday = {
        dayIndex: best.dayIndex,
        short: best.short,
        full: best.full,
        avgPerDay: best.avgPerDay,
        total: best.total,
        surgePct,
      };
    }

    return {
      id: fDef.id,
      label: fDef.label,
      shortLabel: fDef.shortLabel,
      description: fDef.description,
      color: fDef.color,
      totalDocs: fTotal,
      sharePct: totalDocs > 0 ? Math.round((fTotal / totalDocs) * 1000) / 10 : 0,
      prevDocs: prev,
      deltaPct,
      avgPerClinicDay,
      peakDate,
      peakDateCount,
      byWeekday,
      peakWeekday,
      documents: flowDocs,
    };
  }).sort((a, b) => b.totalDocs - a.totalDocs);

  // 7. Build Clinic Weekday Rhythm
  const clinicDailyAvg = uniqueWorkingDates > 0 ? Math.round(totalDocs / uniqueWorkingDates) : 0;
  const memberShiftAvg = totalMemberShifts > 0 ? Math.round(totalDocs / totalMemberShifts) : 0;

  const weekdays: ClinicWeekdayBucket[] = WEEKDAY_ORDER.map((wd) => {
    const dayPoints = dailySeries.filter((dp) => dp.dayIndex === wd.dayIndex);
    const cDays = dayPoints.length;
    const mShifts = dayPoints.reduce((s, dp) => s + dp.activeMembers, 0);
    const tot = dayPoints.reduce((s, dp) => s + dp.totalDocs, 0);
    const avgPerClinicDayWd = cDays > 0 ? Math.round(tot / cDays) : 0;
    const avgPerShiftWd = mShifts > 0 ? Math.round(tot / mShifts) : 0;

    let peakSingleDay = 0;
    let peakDate: string | null = null;
    const byFlow = emptyFlowRecord();
    const byDocument: Record<string, number> = {};

    for (const dp of dayPoints) {
      if (dp.totalDocs > peakSingleDay) {
        peakSingleDay = dp.totalDocs;
        peakDate = dp.date;
      }
      for (const f of OPERATIONAL_FLOWS) byFlow[f.id] += dp.byFlow[f.id];
      for (const [k, cnt] of Object.entries(dp.byDocument)) {
        byDocument[k] = (byDocument[k] ?? 0) + cnt;
      }
    }

    let topDocument: { label: string; count: number } | null = null;
    for (const [k, cnt] of Object.entries(byDocument)) {
      if (!topDocument || cnt > topDocument.count) {
        topDocument = { label: getCategoryInfo(k).label, count: cnt };
      }
    }

    let topFlow: { label: string; count: number; color: string } | null = null;
    for (const f of OPERATIONAL_FLOWS) {
      const cnt = byFlow[f.id];
      if (cnt > 0 && (!topFlow || cnt > topFlow.count)) {
        topFlow = { label: f.shortLabel, count: cnt, color: f.color };
      }
    }

    const diffVsOverallPct =
      cDays > 0 && clinicDailyAvg > 0
        ? Math.round(((avgPerClinicDayWd - clinicDailyAvg) / clinicDailyAvg) * 100)
        : 0;

    return {
      dayIndex: wd.dayIndex,
      short: wd.short,
      full: wd.full,
      clinicDays: cDays,
      memberShifts: mShifts,
      totalDocs: tot,
      avgPerClinicDay: avgPerClinicDayWd,
      avgPerShift: avgPerShiftWd,
      peakSingleDay,
      peakDate,
      sharePct: totalDocs > 0 ? Math.round((tot / totalDocs) * 1000) / 10 : 0,
      diffVsOverallPct,
      byFlow,
      byDocument,
      topDocument,
      topFlow,
    };
  });

  const activeClinicWeekdays = weekdays.filter((w) => w.clinicDays > 0);
  const peakWeekday =
    activeClinicWeekdays.length > 0
      ? activeClinicWeekdays.reduce((best, w) =>
          w.avgPerClinicDay > best.avgPerClinicDay ||
          (w.avgPerClinicDay === best.avgPerClinicDay && w.totalDocs > best.totalDocs)
            ? w
            : best,
        )
      : null;

  // 8. Secondary Pipelines: Faxed Back, Overtime, Trackers
  const fbByUser = new Map<string, number>();
  const fbByStatus = new Map<string, number>();
  const fbByReason = new Map<string, number>();
  const fbByDow = new Map<number, number>();

  for (const fb of filteredFaxedBack) {
    fbByUser.set(fb.created_by, (fbByUser.get(fb.created_by) ?? 0) + 1);
    const st = fb.status || "Pending";
    fbByStatus.set(st, (fbByStatus.get(st) ?? 0) + 1);
    const reason = classifyFaxbackReason(fb.notes);
    fbByReason.set(reason, (fbByReason.get(reason) ?? 0) + 1);
    const dStr = (fb.worked_on || fb.created_at || "").slice(0, 10);
    if (dStr.length === 10) {
      const dow = getDayOfWeekUTC(dStr);
      fbByDow.set(dow, (fbByDow.get(dow) ?? 0) + 1);
    }
  }

  const otByUser = new Map<string, { sessions: number; minutes: number; docs: number }>();
  let totalOtMinutes = 0;
  let totalOtDocs = 0;
  for (const ot of filteredOvertime) {
    const mins = Number(ot.duration_minutes ?? 0);
    const dcs = Number(ot.doc_count ?? 0);
    totalOtMinutes += mins;
    totalOtDocs += dcs;
    const prev = otByUser.get(ot.created_by) ?? { sessions: 0, minutes: 0, docs: 0 };
    prev.sessions += 1;
    prev.minutes += mins;
    prev.docs += dcs;
    otByUser.set(ot.created_by, prev);
  }

  const faxTrackerSummary = summarizeTracker(faxTracker, accountsMap, startDate, endDate);
  const indexableTrackerSummary = summarizeTracker(indexableTracker, accountsMap, startDate, endDate);

  // 9. Build Member Specialization Matrix
  const memberMatrix: MemberIntel[] = profiles
    .map((p) => {
      const uAgg = userRangeAgg.get(p.id);
      const mTotal = uAgg?.totalDocs ?? 0;
      const mDays = uAgg?.daysWorked ?? 0;
      const mOff = uAgg?.offDays ?? 0;
      const mAvg = mDays > 0 ? Math.round(mTotal / mDays) : 0;
      const goal = Number(p.daily_goal ?? 0);
      const goalAttainmentPct = goal > 0 && mDays > 0 ? Math.round((mAvg / goal) * 100) : null;

      let topDoc: { key: string; label: string; count: number; color: string } | null = null;
      for (const [k, cnt] of Object.entries(uAgg?.byDoc ?? {})) {
        if (!topDoc || cnt > topDoc.count) {
          const info = getCategoryInfo(k);
          topDoc = { key: k, label: info.label, count: cnt, color: info.color };
        }
      }

      const userAllLogs = allLogsByUser.get(p.id) ?? [];
      const streaks = computeStreaks(userAllLogs);
      const name = `${p.first_name || ""} ${p.last_name || ""}`.trim() || "Associate";
      const initials = ((p.first_name?.[0] || "") + (p.last_name?.[0] || "")).toUpperCase() || "?";
      const ot = otByUser.get(p.id);

      return {
        id: p.id,
        name,
        firstName: p.first_name || "",
        lastName: p.last_name || "",
        initials,
        role: p.role,
        isDisabled: Boolean(p.is_disabled),
        dailyGoal: goal,
        totalDocs: mTotal,
        sharePct: totalDocs > 0 ? Math.round((mTotal / totalDocs) * 1000) / 10 : 0,
        daysWorked: mDays,
        offDays: mOff,
        avgPerDay: mAvg,
        goalAttainmentPct,
        todayDocs: todayDocsByUser.get(p.id) ?? 0,
        activeToday: activeTodayUsers.has(p.id),
        currentStreak: streaks.current,
        bestStreak: streaks.best,
        byDocument: uAgg?.byDoc ?? {},
        byFlow: uAgg?.byFlow ?? emptyFlowRecord(),
        topDocument: topDoc,
        faxedBackCount: fbByUser.get(p.id) ?? 0,
        otMinutes: ot?.minutes ?? 0,
        otDocs: ot?.docs ?? 0,
      };
    })
    .sort((a, b) => b.totalDocs - a.totalDocs || a.name.localeCompare(b.name));

  const totalOtHours = Math.round((totalOtMinutes / 60) * 10) / 10;
  const fbTotal = filteredFaxedBack.length;

  return {
    availableMonths,
    earliestDate,
    latestDate,
    kpis: {
      totalDocs,
      prevPeriodDocs,
      periodDeltaPct:
        prevStart && prevPeriodDocs > 0
          ? Math.round(((totalDocs - prevPeriodDocs) / prevPeriodDocs) * 1000) / 10
          : null,
      uniqueWorkingDates,
      totalMemberShifts,
      offAndLeaveShifts,
      clinicDailyAvg,
      memberShiftAvg,
      todayDocs,
      activeTodayCount: activeTodayUsers.size,
      activeRosterCount: profiles.filter((p) => !p.is_disabled).length,
      disabledRosterCount: profiles.filter((p) => p.is_disabled).length,
      peakDay: peakDays[0] ?? null,
      peakWeekday,
      totalDocumentTypesActive: documents.length,
      totalFaxedBack: fbTotal,
      totalOtHours,
      totalOtDocs,
      faxTrackerResolved: faxTrackerSummary.resolved,
      indexableTrackerResolved: indexableTrackerSummary.resolved,
    },
    allMonthsLedger: [...allMonthsAsc].reverse(),
    filteredMonthsLedger: [...filteredMonthsLedger].reverse(),
    documents,
    flows,
    weekdays,
    dailySeries,
    calendarDays: dailySeries.slice(-120),
    peakDays,
    lightestDays,
    memberMatrix,
    pipelines: {
      faxedBack: {
        total: fbTotal,
        byStatus: Array.from(fbByStatus.entries())
          .map(([status, count]) => ({
            status,
            count,
            sharePct: fbTotal > 0 ? Math.round((count / fbTotal) * 1000) / 10 : 0,
          }))
          .sort((a, b) => b.count - a.count),
        topReasons: Array.from(fbByReason.entries())
          .map(([reason, count]) => ({
            reason,
            count,
            sharePct: fbTotal > 0 ? Math.round((count / fbTotal) * 1000) / 10 : 0,
          }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 6),
        byWeekday: WEEKDAY_ORDER.slice(0, 6).map((w) => ({
          short: w.short,
          count: fbByDow.get(w.dayIndex) ?? 0,
        })),
        byMember: Array.from(fbByUser.entries())
          .map(([uid, count]) => {
            const p = profileMap.get(uid);
            return {
              userId: uid,
              name: p ? `${p.first_name || ""} ${p.last_name || ""}`.trim() || "Associate" : "Associate",
              count,
            };
          })
          .sort((a, b) => b.count - a.count),
      },
      faxTracker: faxTrackerSummary,
      indexableTracker: indexableTrackerSummary,
      overtime: {
        totalSessions: filteredOvertime.length,
        totalMinutes: totalOtMinutes,
        totalHours: totalOtHours,
        totalDocs: totalOtDocs,
        docsPerHour: totalOtMinutes > 0 ? Math.round((totalOtDocs / (totalOtMinutes / 60)) * 10) / 10 : 0,
        byMember: Array.from(otByUser.entries())
          .map(([uid, st]) => {
            const p = profileMap.get(uid);
            return {
              userId: uid,
              name: p ? `${p.first_name || ""} ${p.last_name || ""}`.trim() || "Associate" : "Associate",
              ...st,
            };
          })
          .sort((a, b) => b.docs - a.docs || b.minutes - a.minutes),
      },
    },
  };
}

// ── Paginated Admin Fetcher (Bypasses PostgREST 1000-Row Ceiling Safely) ─────

async function fetchAllPaged<T>(
  table: string,
  columns: string,
  orderCol: string,
  maxPages = 15,
): Promise<T[]> {
  const PAGE_SIZE = 1000;
  const all: T[] = [];
  for (let page = 0; page < maxPages; page++) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from(table as any)
      .select(columns)
      .order(orderCol, { ascending: false })
      .range(from, to);

    if (error) throw error;
    const rows = (data ?? []) as unknown as T[];
    all.push(...rows);
    if (rows.length < PAGE_SIZE) break;
  }
  return all;
}

async function fetchAdminDailyLogs(): Promise<DailyLog[]> {
  try {
    const rows = await fetchAllPaged<DailyLog>(
      "daily_logs",
      "id, user_id, log_date, counts, is_off_day, notes, created_at, updated_at",
      "log_date",
      20,
    );
    if (rows.length > 0) {
      return rows.map((r) => ({
        ...r,
        counts: (r.counts ?? {}) as Record<string, number>,
      }));
    }
  } catch {
    // Fallback to SECURITY DEFINER RPC if table policy is absent in a local dev instance
  }

  const { data, error } = await supabase.rpc("get_team_daily_logs", { limit_count: 5000 });
  if (error) throw error;
  return ((data ?? []) as DailyLog[]).map((r) => ({
    ...r,
    counts: (r.counts ?? {}) as Record<string, number>,
  }));
}

export function useAdminRawDataset() {
  const isAdmin = useIsAdmin();
  return useQuery<AdminRawDataset>({
    queryKey: ["admin_team_raw_dataset"],
    enabled: isAdmin,
    staleTime: 30_000,
    queryFn: async () => {
      const [logsRes, fbRes, otRes, faxRes, idxRes, accRes] = await Promise.allSettled([
        fetchAdminDailyLogs(),
        fetchAllPaged<AdminFaxedBackRow>(
          "faxed_back_docs",
          "id, file_name, patient_name, worked_on, status, notes, created_by, created_at",
          "created_at",
          6,
        ),
        fetchAllPaged<AdminOvertimeRow>(
          "overtime_logs",
          "id, ot_date, start_time, end_time, duration_minutes, account_name, doc_count, created_by",
          "ot_date",
          5,
        ),
        fetchAllPaged<AdminTrackerRow>(
          "fax_tracker",
          "id, account_id, step1, step2, step3, created_by, created_at, updated_at",
          "created_at",
          5,
        ),
        fetchAllPaged<AdminTrackerRow>(
          "indexable_tracker",
          "id, account_id, step1, step2, step3, created_by, created_at, updated_at",
          "created_at",
          5,
        ),
        supabase.from("fax_accounts").select("id, name").limit(200),
      ]);

      return {
        logs: logsRes.status === "fulfilled" ? logsRes.value : [],
        faxedBack: fbRes.status === "fulfilled" ? fbRes.value : [],
        overtime: otRes.status === "fulfilled" ? otRes.value : [],
        faxTracker: faxRes.status === "fulfilled" ? faxRes.value : [],
        indexableTracker: idxRes.status === "fulfilled" ? idxRes.value : [],
        faxAccounts:
          accRes.status === "fulfilled" && Array.isArray(accRes.value.data)
            ? (accRes.value.data as AdminFaxAccount[])
            : [],
      };
    },
  });
}
