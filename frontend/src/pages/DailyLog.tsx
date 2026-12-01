import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { DayEntrySheet } from "@/components/ar/DayEntrySheet";
import { DaysTable } from "@/components/ar/DaysTable";
import { useDailyLogs } from "@/hooks/useDailyLogs";
import { useProfile } from "@/hooks/useProfile";
import { CalendarDays, CalendarRange, Plus } from "@/components/ui/icons";
import { EmptyState } from "@/components/ar/industrial";
import { Shimmer } from "@/components/ui/shimmer";
import { getNextContinuingDate, type DailyLog, type GroupedDailyLog } from "@/types/log";

const TEMPLATE_DAILY_LOGS: DailyLog[] = Array.from({ length: 6 }, (_, i): DailyLog => {
  const day = String(25 - i).padStart(2, "0");
  const isOff = i === 3;
  const counts: Record<string, number> = isOff
    ? {}
    : {
        moved_to_indexing: 34 + i * 3,
        ekg: 18 + i * 2,
        worked_on_indexing: 12 + i,
        fax_back: 7 + i,
      };
  return {
    id: `tpl-log-${i}`,
    user_id: "tpl-user",
    log_date: `2026-11-${day}`,
    counts,
    is_off_day: isOff,
    notes: null,
    created_at: `2026-11-${day}T00:00:00Z`,
    updated_at: `2026-11-${day}T00:00:00Z`,
  };
});

const DailyLogPage = () => {
  const { data: logs = [], isLoading } = useDailyLogs();
  const { data: profile } = useProfile();
  const userName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || undefined;
  const [open, setOpen] = useState(false);
  const [leaveMode, setLeaveMode] = useState(false);
  const [editing, setEditing] = useState<DailyLog | GroupedDailyLog | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setEditing(null);
        setLeaveMode(false);
        setOpen(true);
      } else if (e.key === "l" || e.key === "L") {
        e.preventDefault();
        setEditing(null);
        setLeaveMode(true);
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const existingDates = useMemo(() => logs.map((l) => l.log_date), [logs]);
  const suggestedDate = useMemo(() => getNextContinuingDate(logs), [logs]);

  const openNew = () => {
    setEditing(null);
    setLeaveMode(false);
    setOpen(true);
  };
  const openNewLeave = () => {
    setEditing(null);
    setLeaveMode(true);
    setOpen(true);
  };
  const openEdit = (log: DailyLog | GroupedDailyLog) => {
    setEditing(log);
    setLeaveMode(log.is_off_day);
    setOpen(true);
  };

  return (
    <>
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 sm:py-6">
        <div className="w-full space-y-4">
          {isLoading ? (
            <Shimmer loading>
              <DaysTable
                logs={TEMPLATE_DAILY_LOGS}
                onEdit={openEdit}
                onNew={openNew}
                onNewLeave={openNewLeave}
                userName={userName}
              />
            </Shimmer>
          ) : logs.length === 0 ? (
            <div className="bg-card border border-border/60 rounded-xl p-12 text-center shadow-xs">
              <EmptyState
                icon={CalendarDays}
                title="No Logs Recorded Yet"
                hint="Start logging your daily document counts or plan upcoming leaves."
                action={
                  <div className="flex items-center justify-center gap-2.5 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={openNewLeave}
                      className="h-9 gap-1.5 border-sky-500/35 bg-sky-500/[0.06] text-sky-600 dark:text-sky-400 hover:bg-sky-500/15 cursor-pointer"
                    >
                      <CalendarRange className="size-4" /> Add Leave
                    </Button>
                    <Button size="sm" onClick={openNew} className="h-9 gap-1.5 cursor-pointer">
                      <Plus className="size-4" /> Log your first day
                    </Button>
                  </div>
                }
              />
            </div>
          ) : (
            <DaysTable
              logs={logs}
              onEdit={openEdit}
              onNew={openNew}
              onNewLeave={openNewLeave}
              userName={userName}
            />
          )}
        </div>
      </main>

      <DayEntrySheet
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        existingDates={existingDates}
        defaultLeaveMode={leaveMode}
        suggestedDate={suggestedDate}
      />
    </>
  );
};

export default DailyLogPage;
