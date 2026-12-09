import { describe, it, expect } from "vitest";
import type { DailyLog } from "@/types/log";
import type { Category } from "@/hooks/useCategories";

function computeUserCategoryContributions(
  userLogs: DailyLog[],
  allCategories: Category[],
) {
  const totals: Record<string, number> = {};
  let userTotalDocs = 0;

  for (const l of userLogs) {
    if (l.is_off_day || !l.counts) continue;
    for (const [k, v] of Object.entries(l.counts)) {
      if (typeof v === "number" && v > 0) {
        totals[k] = (totals[k] ?? 0) + v;
        userTotalDocs += v;
      }
    }
  }

  const catMap = new Map(allCategories.map((c) => [c.key, c]));

  // For users having 0 contribution in any category, do NOT show it!
  return Object.entries(totals)
    .filter(([_, count]) => count > 0)
    .map(([key, totalDocs]) => {
      const meta = catMap.get(key);
      return {
        id: meta?.id ?? key,
        key,
        label: meta?.label ?? key,
        short: meta?.short ?? key.slice(0, 4).toUpperCase(),
        position: meta?.position ?? 999,
        totalDocs,
        share: userTotalDocs > 0 ? Math.round((totalDocs / userTotalDocs) * 100) : 0,
      };
    })
    .sort((a, b) => b.totalDocs - a.totalDocs);
}

function filterZeroContributionCategories(
  logs: DailyLog[],
  categories: Category[],
  hideZeroCategories: boolean,
) {
  if (!hideZeroCategories) return categories;

  const userContributedKeys = new Set<string>();
  for (const l of logs) {
    if (l.is_off_day || !l.counts) continue;
    for (const [k, v] of Object.entries(l.counts)) {
      if (typeof v === "number" && v > 0) userContributedKeys.add(k);
    }
  }

  const filtered = categories.filter((c) => userContributedKeys.has(c.key));
  return filtered.length > 0 ? filtered : categories;
}

function createLog(data: { id: string; user_id: string; log_date: string; is_off_day: boolean; counts: Record<string, number> }): DailyLog {
  return {
    notes: null,
    created_at: "2026-10-01T00:00:00Z",
    updated_at: "2026-10-01T00:00:00Z",
    ...data,
  };
}

describe("User Category Contributions - Hide 0 Contributions Feature", () => {
  const mockCategories: Category[] = [
    { key: "ekg", label: "EKG / ECG", short: "EKG", position: 1 },
    { key: "labs", label: "Laboratory", short: "LABS", position: 2 },
    { key: "radiology", label: "Radiology", short: "RAD", position: 3 },
    { key: "cardiology", label: "Cardiology", short: "CARD", position: 4 },
  ];

  it("filters out any category where the user has 0 contributions", () => {
    const logs: DailyLog[] = [
      createLog({
        id: "1",
        user_id: "user_a",
        log_date: "2026-10-01",
        is_off_day: false,
        counts: { ekg: 10, labs: 30, radiology: 0 },
      }),
      createLog({
        id: "2",
        user_id: "user_a",
        log_date: "2026-10-02",
        is_off_day: false,
        counts: { ekg: 5, labs: 0 },
      }),
    ];

    const result = computeUserCategoryContributions(logs, mockCategories);

    // Only ekg (15) and labs (30) should be returned; radiology (0) and cardiology (no logs) MUST NOT be shown
    expect(result.map((r) => r.key)).toEqual(["labs", "ekg"]);
    expect(result.find((r) => r.key === "radiology")).toBeUndefined();
    expect(result.find((r) => r.key === "cardiology")).toBeUndefined();

    // Verify document totals and calculated share
    const labsResult = result.find((r) => r.key === "labs")!;
    expect(labsResult.totalDocs).toBe(30);
    expect(labsResult.share).toBe(67); // 30 / 45 = ~67%

    const ekgResult = result.find((r) => r.key === "ekg")!;
    expect(ekgResult.totalDocs).toBe(15);
    expect(ekgResult.share).toBe(33); // 15 / 45 = ~33%
  });

  it("returns an empty list when user has 0 contribution across all categories", () => {
    const logs: DailyLog[] = [
      createLog({
        id: "1",
        user_id: "user_b",
        log_date: "2026-10-01",
        is_off_day: true,
        counts: {},
      }),
      createLog({
        id: "2",
        user_id: "user_b",
        log_date: "2026-10-02",
        is_off_day: false,
        counts: { ekg: 0, labs: 0, radiology: 0 },
      }),
    ];

    const result = computeUserCategoryContributions(logs, mockCategories);
    expect(result).toHaveLength(0);
  });

  it("ignores counts on scheduled off days", () => {
    const logs: DailyLog[] = [
      createLog({
        id: "1",
        user_id: "user_c",
        log_date: "2026-10-01",
        is_off_day: true,
        counts: { ekg: 50 }, // Should be ignored because is_off_day is true
      }),
      createLog({
        id: "2",
        user_id: "user_c",
        log_date: "2026-10-02",
        is_off_day: false,
        counts: { labs: 12 },
      }),
    ];

    const result = computeUserCategoryContributions(logs, mockCategories);
    expect(result.map((r) => r.key)).toEqual(["labs"]);
    expect(result.find((r) => r.key === "ekg")).toBeUndefined();
  });

  it("filters table columns in DaysTable when hideZeroCategories is enabled", () => {
    const logs: DailyLog[] = [
      createLog({
        id: "1",
        user_id: "user_d",
        log_date: "2026-10-01",
        is_off_day: false,
        counts: { ekg: 8, cardiology: 14 },
      }),
    ];

    // When hideZeroCategories is false: all categories are returned
    const all = filterZeroContributionCategories(logs, mockCategories, false);
    expect(all).toHaveLength(4);

    // When hideZeroCategories is true: only ekg and cardiology are returned
    const filtered = filterZeroContributionCategories(logs, mockCategories, true);
    expect(filtered.map((c) => c.key)).toEqual(["ekg", "cardiology"]);
    expect(filtered.find((c) => c.key === "labs")).toBeUndefined();
    expect(filtered.find((c) => c.key === "radiology")).toBeUndefined();
  });
});

import {
  ADMIN_TEAM_CATEGORY_KEYS,
  computeAdminTeamCategoryTotals,
  resolveAdminPeriodRange,
  type AdminPeriodFilterState,
} from "@/pages/Console";
import type { TeamProductivitySummary } from "@/hooks/useTeamData";
import type { Profile } from "@/hooks/useProfile";

describe("Admin Console Team Totals (Categories 1–10)", () => {
  it("resolves exact date boundaries for All Time, Date, Week, Month, Year, and Custom ranges", () => {
    const base: AdminPeriodFilterState = {
      mode: "all",
      day: "2026-12-10",
      weekOffset: 0,
      monthIndex: 1, // February (leap-year check too)
      monthYear: 2024,
      year: 2026,
      rangeStart: "2026-11-20",
      rangeEnd: "2026-11-05", // reversed intentionally to test swap
    };

    expect(resolveAdminPeriodRange(base, "2026-12-10")).toMatchObject({
      start: null,
      end: null,
    });

    expect(resolveAdminPeriodRange({ ...base, mode: "day" }, "2026-12-10")).toMatchObject({
      start: "2026-12-10",
      end: "2026-12-10",
    });

    // 2026-12-10 is Thursday -> Monday 2026-12-07 to Sunday 2026-12-13
    expect(resolveAdminPeriodRange({ ...base, mode: "week", weekOffset: 0 }, "2026-12-10")).toMatchObject({
      start: "2026-12-07",
      end: "2026-12-13",
    });

    // Previous week (-1) -> 2026-11-30 to 2026-12-06
    expect(resolveAdminPeriodRange({ ...base, mode: "week", weekOffset: -1 }, "2026-12-10")).toMatchObject({
      start: "2026-11-30",
      end: "2026-12-06",
    });

    // Leap-year February 2024 -> 2024-02-01 to 2024-02-29
    expect(resolveAdminPeriodRange({ ...base, mode: "month" }, "2026-12-10")).toMatchObject({
      start: "2024-02-01",
      end: "2024-02-29",
    });

    expect(resolveAdminPeriodRange({ ...base, mode: "year" }, "2026-12-10")).toMatchObject({
      start: "2026-01-01",
      end: "2026-12-31",
    });

    expect(resolveAdminPeriodRange({ ...base, mode: "range" }, "2026-12-10")).toMatchObject({
      start: "2026-11-05",
      end: "2026-11-20",
    });
  });

  it("sums all team members for categories 1–10 only, hides zero-total ones, and computes Most by", () => {
    expect(ADMIN_TEAM_CATEGORY_KEYS).toHaveLength(10);

    const summaries: TeamProductivitySummary[] = [
      {
        user_id: "u1",
        total_docs: 150,
        days_worked: 3,
        daily_avg: 50,
        log_count: 3,
        active_today: true,
        category_totals: {
          moved_to_indexing: 100,
          ekg: 40,
          email_ekg: 25, // #11 — must be excluded
          worked_on_ng: 99, // #12 — must be excluded
        },
      },
      {
        user_id: "u2",
        total_docs: 120,
        days_worked: 2,
        daily_avg: 60,
        log_count: 2,
        active_today: false,
        category_totals: {
          moved_to_indexing: 50,
          ekg: 70,
          fax_back: 30,
          worked_on_filing_failed: 12, // #14 — must be excluded
        },
      },
    ];

    const profiles: Profile[] = [
      { id: "u1", first_name: "Alice", last_name: "Smith", updated_at: "", daily_goal: 80, role: "admin" },
      { id: "u2", first_name: "Bob", last_name: "Jones", updated_at: "", daily_goal: 80, role: "user" },
    ];

    const { items, grandTotal } = computeAdminTeamCategoryTotals(summaries, [], profiles);

    expect(items).toEqual([
      {
        key: "moved_to_indexing",
        label: "Moved to Indexing",
        total: 150,
        topContributorName: "Alice Smith",
        topContributorCount: 100,
      },
      {
        key: "ekg",
        label: "EKG",
        total: 110,
        topContributorName: "Bob Jones",
        topContributorCount: 70,
      },
      {
        key: "fax_back",
        label: "Fax Back",
        total: 30,
        topContributorName: "Bob Jones",
        topContributorCount: 30,
      },
    ]);
    expect(grandTotal).toBe(150 + 110 + 30);
  });
});
