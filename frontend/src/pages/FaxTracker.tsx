import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useAuth } from "@/hooks/useAuth";
import { useProfile, useIsAdmin, useProfilesMap } from "@/hooks/useProfile";
import { useFaxTracker, useDeleteFax, useUpdateStep as useFaxUpdateStep, useUpdateNotes as useFaxUpdateNotes } from "@/hooks/useFaxTracker";
import { useIndexableTracker, useDeleteIndexable, useUpdateStep as useIndexableUpdateStep, useUpdateNotes as useIndexableUpdateNotes } from "@/hooks/useIndexableTracker";
import { useFaxAccounts, useDeleteFaxAccount, type FaxAccount } from "@/hooks/useFaxAccounts";
import { FigHeader, EmptyState } from "@/components/ar/industrial";
import { FaxEntryDialog } from "@/components/ar/fax/FaxEntryDialog";
import { IndexableEntryDialog } from "@/components/ar/indexable/IndexableEntryDialog";
import { NewAccountDialog } from "@/components/ar/fax/NewAccountDialog";
import { RenameAccountDialog } from "@/components/ar/fax/RenameAccountDialog";
import { EditNotesPopover } from "@/components/ar/tracker/EditNotesPopover";
import { StepCell } from "@/components/ar/tracker/StepCell";
import { StatusIcon } from "@/components/ar/tracker/StepPicker";
import { FaxCard } from "@/components/ar/tracker/FaxCard";
import { SortHeader } from "@/components/ar/tracker/SortHeader";
import type { SortKey } from "@/components/ar/tracker/SortHeader";
import { StatCard } from "@/components/ar/tracker/StatCard";
import { Pagination } from "@/components/Pagination";
import { copyName, displayStatus, statusGroup,
  stepLabels, pageNumbersArr, STATUS_GROUPS, getWorkerName, getWorkerInitials, type TrackerMode,
} from "@/components/ar/tracker/tracker-helpers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Plus, Pencil, Trash2, Search, ListFilter, FileWarning, MoreVertical, X, Check, ChevronDown, Users, Download, Loader2, FileText, Copy, FileCheck } from "@/components/ui/icons";
import { toast } from "sonner";
import { exportTrackerServer, downloadTrackerPDF, getTrackerReportFilename, FAX_PDF_CONFIG, INDEXABLE_PDF_CONFIG } from "@/lib/tracker-utils";
import { Shimmer } from "@/components/ui/shimmer";
import { cn } from "@/lib/utils";
import type { FaxRow, FaxStepStatus, StepField } from "@/hooks/useFaxTracker";

const ACCOUNT_KEY = "fax-tracker-selected-account";

// Clean up legacy key so old auto-selected account does not linger
if (typeof window !== "undefined") {
  try {
    localStorage.removeItem("fax-tracker-account");
  } catch {
    // Ignore in non-browser environments
  }
}
// const MODE_KEY = "tracker-mode";
const STATUS_FILTER_KEY = "tracker-status-filter";
const PAGE_SIZE_KEY = "tracker-page-size";
const DEFAULT_PAGE_SIZE = 10;
const ALLOWED_PAGE_SIZES = [10, 20, 50, 100] as const;
type PageSize = (typeof ALLOWED_PAGE_SIZES)[number];

// const MODES: { id: TrackerMode; label: string }[] = [
//   { id: "fax", label: "Fax" },
//   { id: "indexable", label: "Indexable" },
// ];

function parseStatuses(raw: string | null): Set<string> {
  if (!raw) return new Set();
  const parts = raw.split(",").map((s) => s.trim().toLowerCase());
  const valid = new Set<string>();
  for (const group of STATUS_GROUPS) {
    if (parts.includes(group.toLowerCase())) {
      valid.add(group);
    }
  }
  return valid;
}

const FaxTrackerPage = () => {
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  const { data: profile } = useProfile();
  const { data: profilesMap = {} } = useProfilesMap();
  const currentUserName = useMemo(() => {
    return [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || user?.email?.split("@")[0] || "";
  }, [profile, user]);
  const reduce = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: accounts = [], isLoading: accountsLoading } = useFaxAccounts();

  const updateUrlParams = useCallback(
    (updates: Record<string, string | null | undefined>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, val] of Object.entries(updates)) {
            if (val === null || val === undefined || val === "") {
              next.delete(key);
            } else {
              next.set(key, val);
            }
          }
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const mode: TrackerMode = useMemo(() => {
    // const m = searchParams.get("mode")?.toLowerCase();
    // if (m === "indexable" || m === "fax") return m as TrackerMode;
    // const saved = localStorage.getItem(MODE_KEY) as TrackerMode | null;
    // if (saved === "indexable" || saved === "fax") return saved;
    return "fax";
  }, []);

  // const handleModeChange = (newMode: TrackerMode) => {
  //   localStorage.setItem(MODE_KEY, newMode);
  //   updateUrlParams({
  //     mode: newMode === "fax" ? null : newMode,
  //     page: null,
  //   });
  // };

  const deleteAccount = useDeleteFaxAccount();
  const [accountId, setAccountId] = useState<string | null>(() => localStorage.getItem(ACCOUNT_KEY));
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<FaxAccount | null>(null);
  const [accountToRename, setAccountToRename] = useState<FaxAccount | null>(null);

  const initializedRef = useRef(false);
  const lastUrlAccountRef = useRef<string | null>(null);

  useEffect(() => {
    if (accountsLoading) return;

    const currentUrlParam = searchParams.get("account")?.trim() ?? null;

    if (!initializedRef.current) {
      initializedRef.current = true;
      lastUrlAccountRef.current = currentUrlParam;

      if (accounts.length === 0) {
        setAccountId(null);
        localStorage.removeItem(ACCOUNT_KEY);
        return;
      }

      let targetAccount: FaxAccount | undefined;

      if (currentUrlParam) {
        targetAccount = accounts.find(
          (a) => a.id === currentUrlParam || a.name.toLowerCase() === currentUrlParam.toLowerCase(),
        );
      } else {
        const savedId = localStorage.getItem(ACCOUNT_KEY);
        if (savedId) {
          targetAccount = accounts.find((a) => a.id === savedId);
        }
      }

      if (targetAccount) {
        setAccountId(targetAccount.id);
        localStorage.setItem(ACCOUNT_KEY, targetAccount.id);
        lastUrlAccountRef.current = targetAccount.name;
        if (currentUrlParam !== targetAccount.name) {
          updateUrlParams({ account: targetAccount.name });
        }
      } else {
        setAccountId(null);
        localStorage.removeItem(ACCOUNT_KEY);
        if (currentUrlParam) {
          updateUrlParams({ account: null });
        }
      }
      return;
    }

    // After initial mount, sync if browser back/forward or external navigation changed the URL param
    if (currentUrlParam !== lastUrlAccountRef.current) {
      lastUrlAccountRef.current = currentUrlParam;
      if (currentUrlParam) {
        const matched = accounts.find(
          (a) => a.id === currentUrlParam || a.name.toLowerCase() === currentUrlParam.toLowerCase(),
        );
        if (matched) {
          setAccountId(matched.id);
          localStorage.setItem(ACCOUNT_KEY, matched.id);
        } else {
          setAccountId(null);
          localStorage.removeItem(ACCOUNT_KEY);
        }
      } else {
        setAccountId(null);
        localStorage.removeItem(ACCOUNT_KEY);
      }
    } else if (accountId && !accounts.some((a) => a.id === accountId)) {
      setAccountId(null);
      localStorage.removeItem(ACCOUNT_KEY);
      lastUrlAccountRef.current = null;
      updateUrlParams({ account: null });
    }
  }, [accounts, accountsLoading, searchParams, accountId, updateUrlParams]);

  const handleSelectAccount = (a: FaxAccount) => {
    lastUrlAccountRef.current = a.name;
    setAccountId(a.id);
    localStorage.setItem(ACCOUNT_KEY, a.id);
    updateUrlParams({ account: a.name, page: null });
  };

  const handleClearAccount = () => {
    lastUrlAccountRef.current = null;
    setAccountId(null);
    localStorage.removeItem(ACCOUNT_KEY);
    updateUrlParams({ account: null, page: null });
  };

  useEffect(() => {
    setEditing(null);
    setDeleteTarget(null);
    seenIds.current = null;
  }, [mode]);

  const activeAccount = accounts.find((a) => a.id === accountId) ?? null;
  const isFax = mode === "fax";

  const faxQuery = useFaxTracker(isFax ? (accountId ?? undefined) : undefined);
  const indexableQuery = useIndexableTracker(isFax ? undefined : (accountId ?? undefined));
  const { data: rows = [], isLoading } = isFax ? faxQuery : indexableQuery;

  const deleteFax = useDeleteFax();
  const deleteIndexable = useDeleteIndexable();
  const updateFaxStep = useFaxUpdateStep();
  const updateIndexableStep = useIndexableUpdateStep();
  const updateFaxNotes = useFaxUpdateNotes();
  const updateIndexableNotes = useIndexableUpdateNotes();
  const deleteRow = isFax ? deleteFax : deleteIndexable;
  const updateNotes = isFax ? updateFaxNotes : updateIndexableNotes;

  const pickStep = (row: FaxRow, field: StepField, value: FaxStepStatus) => {
    if (isFax) updateFaxStep.mutate({ row, field, value });
    else updateIndexableStep.mutate({ row, field, value });
  };

  const [justResolvedIds, setJustResolvedIds] = useState<Set<string>>(() => new Set());
  const prevStatusesRef = useRef<Map<string, string>>(new Map());

  // Detect when a row transitions to Resolved to trigger celebratory emerald wash
  useEffect(() => {
    if (!rows) return;
    const currentMap = new Map<string, string>();
    const newlyResolved: string[] = [];

    for (const row of rows) {
      const prev = prevStatusesRef.current.get(row.id);
      const curr = statusGroup(row.overall_status ?? "");
      if (curr) {
        currentMap.set(row.id, curr);
      }

      if (prev && prev !== "Resolved" && curr === "Resolved") {
        newlyResolved.push(row.id);
      }
    }

    prevStatusesRef.current = currentMap;

    if (newlyResolved.length > 0) {
      setJustResolvedIds((prev) => {
        const next = new Set(prev);
        newlyResolved.forEach((id) => next.add(id));
        return next;
      });
      setTimeout(() => {
        setJustResolvedIds((prev) => {
          const next = new Set(prev);
          newlyResolved.forEach((id) => next.delete(id));
          return next;
        });
      }, 1200);
    }
  }, [rows]);

  const labels = stepLabels(mode);

  const [search, setSearch] = useState(() => searchParams.get("q") ?? searchParams.get("search") ?? "");

  useEffect(() => {
    const urlQ = searchParams.get("q") ?? searchParams.get("search") ?? "";
    if (urlQ !== search) {
      setSearch(urlQ);
    }
  }, [searchParams]);

  useEffect(() => {
    const currentUrlQ = searchParams.get("q") ?? searchParams.get("search") ?? "";
    const trimmed = search.trim();
    if (trimmed === currentUrlQ) return;

    const t = setTimeout(() => {
      updateUrlParams({ q: trimmed || null, page: null });
    }, 250);
    return () => clearTimeout(t);
  }, [search, searchParams, updateUrlParams]);

  const statusFilter = useMemo(() => {
    const raw = searchParams.get("status");
    if (raw !== null) {
      return parseStatuses(raw);
    }
    try {
      const rawLocal = localStorage.getItem(STATUS_FILTER_KEY);
      if (rawLocal) {
        const arr = JSON.parse(rawLocal);
        if (Array.isArray(arr) && arr.length > 0) {
          return new Set(arr.filter((s: string) => (STATUS_GROUPS as readonly string[]).includes(s)));
        }
      }
    } catch {
      /* ignore */
    }
    return new Set<string>();
  }, [searchParams]);

  const toggleStatus = (s: string) => {
    const next = new Set(statusFilter);
    if (next.has(s)) next.delete(s);
    else next.add(s);

    try {
      localStorage.setItem(STATUS_FILTER_KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }

    updateUrlParams({
      status: next.size > 0 ? Array.from(next).join(",") : null,
      page: null,
    });
  };

  const clearStatusFilter = () => {
    try {
      localStorage.removeItem(STATUS_FILTER_KEY);
    } catch {
      /* ignore */
    }
    updateUrlParams({ status: null, page: null });
  };

  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(null);

  const urlPage = parseInt(searchParams.get("page") || "1", 10);
  const page = isNaN(urlPage) || urlPage < 1 ? 1 : urlPage;

  const handlePageChange = (p: number) => {
    updateUrlParams({ page: p > 1 ? String(p) : null });
  };

  const pageSize: PageSize = useMemo(() => {
    const rawParam = searchParams.get("limit") || searchParams.get("pageSize") || searchParams.get("per_page");
    if (rawParam) {
      const parsed = parseInt(rawParam, 10);
      if (ALLOWED_PAGE_SIZES.includes(parsed as PageSize)) return parsed as PageSize;
    }
    try {
      const saved = localStorage.getItem(PAGE_SIZE_KEY);
      if (saved) {
        const parsed = parseInt(saved, 10);
        if (ALLOWED_PAGE_SIZES.includes(parsed as PageSize)) return parsed as PageSize;
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_PAGE_SIZE;
  }, [searchParams]);

  const handlePageSizeChange = (n: number) => {
    try {
      localStorage.setItem(PAGE_SIZE_KEY, String(n));
    } catch {
      /* ignore */
    }
    const paramKey = searchParams.has("pageSize") ? "pageSize" : "limit";
    updateUrlParams({
      [paramKey]: n === DEFAULT_PAGE_SIZE ? null : String(n),
      page: null,
    });
  };
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<FaxRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FaxRow | null>(null);

  const matchesFilters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (r: FaxRow) => {
      if (statusFilter.size) {
        const group = statusGroup(r.overall_status);
        if (!group || !statusFilter.has(group)) return false;
      }
      if (q) {
        const patientMatch = r.patient_name.toLowerCase().includes(q);
        const notesMatch = (r.notes ?? "").toLowerCase().includes(q);
        const workerName = getWorkerName(r.created_by, profilesMap, user?.id, currentUserName).toLowerCase();
        const workerMatch = workerName.includes(q);
        if (!patientMatch && !notesMatch && !workerMatch) return false;
      }
      return true;
    };
  }, [search, statusFilter, profilesMap, user?.id, currentUserName]);

  const filtered = useMemo(() => {
    const rowsFiltered = rows.filter(matchesFilters);
    if (!sort) {
      return [...rowsFiltered].sort((a, b) => {
        const at = a.updated_at ? new Date(a.updated_at).getTime() : 0;
        const bt = b.updated_at ? new Date(b.updated_at).getTime() : 0;
        return bt - at;
      });
    }
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...rowsFiltered].sort((a, b) => {
      if (sort.key === "updated_at") {
        const at = a.updated_at ? new Date(a.updated_at).getTime() : 0;
        const bt = b.updated_at ? new Date(b.updated_at).getTime() : 0;
        return (at - bt) * dir;
      }
      if (sort.key === "worked_by") {
        const av = getWorkerName(a.created_by, profilesMap, user?.id, currentUserName);
        const bv = getWorkerName(b.created_by, profilesMap, user?.id, currentUserName);
        return av.localeCompare(bv, undefined, { sensitivity: "base" }) * dir;
      }
      const av = sort.key === "patient_name" ? a.patient_name : displayStatus(a.overall_status);
      const bv = sort.key === "patient_name" ? b.patient_name : displayStatus(b.overall_status);
      return av.localeCompare(bv, undefined, { sensitivity: "base" }) * dir;
    });
  }, [rows, matchesFilters, sort, profilesMap, user?.id, currentUserName]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (totalPages > 0 && page > totalPages) {
      handlePageChange(totalPages);
    }
  }, [page, totalPages]);
  const paginated = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );
  const pageNumbers = useMemo(() => pageNumbersArr(totalPages, page), [totalPages, page]);

  const seenIds = useRef<Set<string> | null>(null);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const current = new Set(rows.map((r) => r.id));
    if (seenIds.current === null) {
      seenIds.current = current;
      return;
    }
    const added = [...current].filter((id) => !seenIds.current!.has(id));
    seenIds.current = current;
    if (added.length === 0) return;
    setNewIds(new Set(added));
    const t = setTimeout(() => setNewIds(new Set()), 1200);
    return () => clearTimeout(t);
  }, [rows]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = { Resolved: 0, Sending: 0, Failed: 0 };
    for (const r of rows) {
      const g = statusGroup(r.overall_status);
      if (g) counts[g] = (counts[g] ?? 0) + 1;
    }
    return counts;
  }, [rows]);

  const stats = useMemo(
    () => ({
      resolved: groupCounts.Resolved ?? 0,
      sending: groupCounts.Sending ?? 0,
      failed: groupCounts.Failed ?? 0,
      total: rows.length,
    }),
    [groupCounts, rows.length],
  );

  const hasActiveFilters = search.trim() !== "" || statusFilter.size > 0;
  const clearAll = () => {
    setSearch("");
    try {
      localStorage.removeItem(STATUS_FILTER_KEY);
    } catch {
      /* ignore */
    }
    updateUrlParams({ status: null, q: null, page: null });
  };

  const toggleSort = (key: SortKey) => {
    setSort((prev) => {
      if (prev?.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const openAdd = () => { setEditing(null); setDialogOpen(true); };
  const openEdit = (row: FaxRow) => { setEditing(row); setDialogOpen(true); };

  const EntryDialog = isFax ? FaxEntryDialog : IndexableEntryDialog;

  const sortedAccounts = useMemo(() => {
    return [...accounts].sort((a, b) => a.name.localeCompare(b.name));
  }, [accounts]);

  const [exporting, setExporting] = useState<"csv" | "json" | "pdf" | null>(null);

  const handleExportServer = async (format: "csv" | "json") => {
    setExporting(format);
    try {
      const statuses = statusFilter.size > 0 ? Array.from(statusFilter) : undefined;
      const { count, filename } = await exportTrackerServer({
        mode,
        accountId: accountId || undefined,
        accountName: activeAccount?.name,
        statuses,
        search: search.trim() || undefined,
        format,
        sort: sort?.key === "patient_name" || sort?.key === "updated_at" || sort?.key === "overall_status" ? sort.key : undefined,
        sortDir: sort?.dir,
      });
      toast.success(`Exported ${count} ${count === 1 ? "patient" : "patients"} to ${filename}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to export tracker records";
      toast.error(message);
    } finally {
      setExporting(null);
    }
  };

  const handleExportPDF = async () => {
    setExporting("pdf");
    try {
      const subtitle = [
        activeAccount ? `Account: ${activeAccount.name}` : "All Accounts",
        statusFilter.size > 0 ? `Status: ${Array.from(statusFilter).join(", ")}` : null,
        search.trim() ? `Search: "${search.trim()}"` : null,
      ].filter(Boolean).join("  ·  ");

      const filename = getTrackerReportFilename(mode, "pdf");

      await downloadTrackerPDF(
        filtered,
        isFax ? FAX_PDF_CONFIG : INDEXABLE_PDF_CONFIG,
        filename,
        {
          subtitle,
          userName: user?.email,
          workerName: (r) => getWorkerName(r.created_by, profilesMap, user?.id, currentUserName),
        }
      );
      toast.success(`Exported ${filtered.length} ${filtered.length === 1 ? "patient" : "patients"} to ${filename}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate PDF";
      toast.error(message);
    } finally {
      setExporting(null);
    }
  };

  return (
    <>
      <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-5 sm:py-6 relative z-[1] [overscroll-behavior-y:contain]">
        <div key={mode} className="w-full max-w-7xl mx-auto space-y-6 sm:space-y-8 animate-fade-in">
          {/* ── Section 1: Status Overview ── */}
          <section className="space-y-3.5">
            <FigHeader
              title="Status Overview"
              sub={activeAccount ? `${stats.total} total patients · ${stats.resolved} resolved in ${activeAccount.name}` : "Select an account to view status and patients"}
            />
            {/* KPI Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <StatCard
                label="Resolved"
                value={stats.resolved}
                tone="emerald"
                loading={isLoading}
                active={statusFilter.has("Resolved")}
                onClick={() => toggleStatus("Resolved")}
              />
              <StatCard
                label="Sending"
                value={stats.sending}
                tone="sky"
                loading={isLoading}
                active={statusFilter.has("Sending")}
                onClick={() => toggleStatus("Sending")}
              />
              <StatCard
                label="Failed"
                value={stats.failed}
                tone="rose"
                loading={isLoading}
                active={statusFilter.has("Failed")}
                onClick={() => toggleStatus("Failed")}
              />
              <StatCard
                label="Total Patients"
                value={stats.total}
                tone="neutral"
                loading={isLoading}
                active={statusFilter.size === 0}
                onClick={statusFilter.size > 0 ? clearStatusFilter : undefined}
              />
            </div>
          </section>

          {/* ── Section 2: Patient Records ── */}
          <section className="space-y-4">
            <FigHeader
              title={isFax ? "Fax Patients" : "Indexable Patients"}
              sub={activeAccount ? `${filtered.length} matching patients · ${activeAccount.name}` : "Select an account to start tracking"}
            />

            {/* Unified Command Toolbar */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {/* Mode Switcher (Fax vs Indexable) - commented out while Indexable is inactive */}
              {/*
              <div className="inline-flex items-center rounded-xl bg-background/90 dark:bg-black/35 p-1 border border-border/70 text-xs h-10 shrink-0 shadow-2xs">
                {MODES.map((m) => {
                  const isActive = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleModeChange(m.id)}
                      className={cn(
                        "relative z-0 h-8 px-3.5 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer select-none flex items-center justify-center active:scale-[0.97]",
                        isActive
                          ? "text-foreground font-semibold"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="tracker-mode-active-pill"
                          className="absolute inset-0 rounded-lg bg-card dark:bg-white/[0.09] border border-border/80 dark:border-white/12 shadow-xs -z-10"
                          transition={
                            reduce
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 420, damping: 32 }
                          }
                        />
                      )}
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
              */}

              {/* Account Switcher */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="group h-10 shrink-0 max-w-[14rem] rounded-xl border-border/65 bg-card/80 hover:bg-muted/70 data-[state=open]:bg-muted/80 data-[state=open]:border-emerald-500/40 text-foreground shadow-2xs gap-1.5 cursor-pointer active:scale-[0.97] transition-all duration-150"
                    disabled={accountsLoading}
                  >
                    <Users className="size-4 text-muted-foreground group-hover:text-foreground transition-colors shrink-0" />
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={activeAccount?.id ?? "none"}
                        initial={{ opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -3 }}
                        transition={{ duration: 0.15, ease: "easeOut" }}
                        className="truncate font-semibold text-xs"
                      >
                        {activeAccount?.name ?? (accountsLoading ? "Loading…" : "Select Account")}
                      </motion.span>
                    </AnimatePresence>
                    <ChevronDown className="size-3.5 opacity-70 shrink-0 ml-0.5 transition-transform duration-200 ease-out group-data-[state=open]:rotate-180" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-60 rounded-xl border border-border/60 bg-popover/95 backdrop-blur-xl shadow-xl p-1.5">
                  <DropdownMenuLabel className="font-mono text-2xs uppercase tracking-wider text-muted-foreground px-2 py-1">
                    Switch account
                  </DropdownMenuLabel>
                  {activeAccount && (
                    <>
                      <DropdownMenuSeparator className="my-1" />
                      <DropdownMenuItem
                        onClick={handleClearAccount}
                        className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium cursor-pointer text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3.5 shrink-0" />
                        <span>Clear selection</span>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator className="my-1" />
                  {sortedAccounts.map((a) => (
                    <DropdownMenuItem
                      key={a.id}
                      onClick={() => handleSelectAccount(a)}
                      className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs font-medium cursor-pointer"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {a.id === accountId ? (
                          <Check className="size-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <span className="size-3.5 shrink-0" />
                        )}
                        <span className="truncate">{a.name}</span>
                      </span>
                      {isAdmin && (
                        <span className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            title={`Rename ${a.name}`}
                            onClick={(e) => { e.stopPropagation(); setAccountToRename(a); }}
                            className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition-all cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            title={`Delete ${a.name}`}
                            onClick={(e) => { e.stopPropagation(); setAccountToDelete(a); }}
                            className="p-1 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 active:scale-95 transition-all cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </span>
                      )}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator className="my-1" />
                  <DropdownMenuItem
                    onClick={() => setAccountDialogOpen(true)}
                    className="text-emerald-500 dark:text-emerald-400 rounded-lg px-2 py-1.5 text-xs font-semibold cursor-pointer focus:text-emerald-500"
                  >
                    <Plus className="size-3.5 mr-1.5" /> New account
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Search input */}
              <div className="group relative flex-1 min-w-48">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground group-focus-within:text-emerald-500 transition-colors duration-200 pointer-events-none" />
                <Input
                  placeholder="Search patient, worker, or notes…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10 pr-9 h-10 rounded-xl bg-card/80 border-border/65 focus-visible:bg-background/90 focus-visible:border-emerald-500/60 focus-visible:ring-2 focus-visible:ring-emerald-500/20 text-xs sm:text-sm font-medium shadow-2xs transition-[border-color,box-shadow,background-color] duration-150"
                />
                <AnimatePresence>
                  {search && (
                    <motion.button
                      initial={{ scale: 0.6, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.6, opacity: 0 }}
                      whileTap={{ scale: 0.9 }}
                      transition={{ duration: 0.15, ease: "easeOut" }}
                      type="button"
                      onClick={() => {
                        setSearch("");
                        updateUrlParams({ q: null, page: null });
                      }}
                      title="Clear search"
                      className="absolute right-3 top-1/2 -translate-y-1/2 size-5 rounded-md grid place-items-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
                    >
                      <X className="size-3.5" />
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>

              {/* Status filter dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "group h-10 shrink-0 rounded-xl border-border/65 bg-card/80 hover:bg-muted/70 data-[state=open]:bg-muted/80 shadow-2xs text-xs font-semibold gap-1.5 cursor-pointer active:scale-[0.97] transition-all duration-150",
                      statusFilter.size > 0
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 hover:bg-emerald-500/15"
                        : "text-foreground",
                    )}
                  >
                    <ListFilter className={cn("size-4 shrink-0 transition-colors", statusFilter.size > 0 ? "text-emerald-500" : "text-muted-foreground group-hover:text-foreground")} />
                    <span>Status</span>
                    <AnimatePresence>
                      {statusFilter.size > 0 && (
                        <motion.span
                          initial={{ scale: 0.4, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.4, opacity: 0 }}
                          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 25 }}
                          className="size-5 rounded-full bg-emerald-500/20 text-emerald-500 dark:text-emerald-400 text-[10px] font-mono grid place-items-center ml-0.5"
                        >
                          {statusFilter.size}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-xl border border-border/60 bg-popover/95 backdrop-blur-xl shadow-xl p-1.5">
                  <DropdownMenuLabel className="font-mono text-2xs uppercase tracking-wider text-muted-foreground px-2 py-1">
                    Filter by status
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className="my-1" />
                  {STATUS_GROUPS.map((s) => {
                    const active = statusFilter.has(s);
                    return (
                      <DropdownMenuItem
                        key={s}
                        onSelect={(e) => e.preventDefault()}
                        onClick={() => toggleStatus(s)}
                        className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <span className={cn("flex items-center gap-2", active && "text-emerald-500 dark:text-emerald-400 font-semibold")}>
                          <StatusIcon status={
                            s === "Resolved" ? "Successfully Sent"
                            : s === "Failed" ? "Failed"
                            : "Waiting"
                          } />
                          <span>{s}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          {active && <Check className="size-3.5 text-emerald-500" />}
                          <span className="font-mono text-2xs text-muted-foreground tabular-nums">{groupCounts[s] ?? 0}</span>
                        </span>
                      </DropdownMenuItem>
                    );
                  })}
                  {statusFilter.size > 0 && (
                    <>
                      <DropdownMenuSeparator className="my-1" />
                      <button
                        className="w-full text-left font-mono text-2xs uppercase tracking-wider text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg hover:bg-muted transition-colors cursor-pointer"
                        onClick={clearStatusFilter}
                      >
                        Clear filters
                      </button>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Clear filters button */}
              {hasActiveFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-10 shrink-0 text-muted-foreground hover:text-foreground rounded-xl text-xs font-medium gap-1.5 animate-fade-in cursor-pointer active:scale-[0.96] transition-all duration-150"
                  onClick={clearAll}
                >
                  <X className="size-4" /> Clear all
                </Button>
              )}

              {/* Export Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "group h-10 px-3.5 rounded-xl font-semibold border-border/65 bg-card/80 hover:bg-muted/70 data-[state=open]:bg-muted/80 text-foreground shrink-0 text-xs flex items-center gap-1.5 transition-all duration-150 shadow-2xs cursor-pointer active:scale-[0.97]",
                      statusFilter.size > 0 && "border-emerald-500/40 bg-emerald-500/5 text-emerald-500 dark:text-emerald-400 hover:bg-emerald-500/10"
                    )}
                    disabled={exporting !== null}
                    title="Export tracker records with active filters"
                  >
                    {exporting ? (
                      <Loader2 className="size-4 animate-spin text-emerald-500" />
                    ) : (
                      <Download className="size-4 text-muted-foreground group-hover:text-foreground transition-colors" />
                    )}
                    <span>{exporting ? "Exporting…" : "Export"}</span>
                    <ChevronDown className="size-3.5 opacity-70 ml-0.5 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-80 p-1.5 rounded-2xl border border-border/80 bg-popover/95 backdrop-blur-xl shadow-2xl font-sans select-none space-y-1 z-50"
                >
                  <div className="px-2.5 py-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
                        Export {isFax ? "Fax Tracker" : "Indexable"}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20 font-medium">
                        {filtered.length} {filtered.length === 1 ? "patient" : "patients"}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground/80 mt-1 truncate">
                      {activeAccount?.name || "All Accounts"}
                      {statusFilter.size > 0 && ` · ${Array.from(statusFilter).join(", ")}`}
                      {search.trim() && ` · "${search.trim()}"`}
                    </p>
                  </div>
                  <DropdownMenuSeparator className="bg-border/60 -mx-1" />
                  <DropdownMenuItem
                    onClick={() => handleExportServer("csv")}
                    disabled={exporting !== null}
                    className="group flex items-center justify-between gap-3 p-2 rounded-xl cursor-pointer hover:bg-muted/80 focus:bg-muted/80 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <FileText className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground tracking-tight">CSV Spreadsheet</div>
                        <div className="text-[10px] text-muted-foreground truncate">Server export with active filters</div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground/90 border border-border/50 shrink-0">
                      .csv
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleExportServer("json")}
                    disabled={exporting !== null}
                    className="group flex items-center justify-between gap-3 p-2 rounded-xl cursor-pointer hover:bg-muted/80 focus:bg-muted/80 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-8 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Copy className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground tracking-tight">JSON Dataset</div>
                        <div className="text-[10px] text-muted-foreground truncate">Structured server payload</div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground/90 border border-border/50 shrink-0">
                      .json
                    </span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={handleExportPDF}
                    disabled={exporting !== null}
                    className="group flex items-center justify-between gap-3 p-2 rounded-xl cursor-pointer hover:bg-muted/80 focus:bg-muted/80 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-8 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <FileCheck className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground tracking-tight">PDF Document</div>
                        <div className="text-[10px] text-muted-foreground truncate">Formatted print report</div>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground/90 border border-border/50 shrink-0">
                      .pdf
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Add patient action */}
              <Button
                size="sm"
                className="group h-10 px-4 shrink-0 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-xs shadow-emerald-600/20 hover:shadow-md hover:shadow-emerald-600/25 cursor-pointer text-xs gap-1.5 active:scale-[0.96] transition-all duration-150 ease-out"
                onClick={openAdd}
                disabled={!accountId}
                title={!accountId ? "Create an account first" : undefined}
              >
                <Plus className="size-4 transition-transform duration-200 group-hover:rotate-90" />
                <span>Add Patient</span>
              </Button>
            </div>

            {/* Patients Content Area with Smooth Crossfade Animation */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${accountId ?? "empty"}-${Array.from(statusFilter).sort().join(",")}-${mode}-${page}-${pageSize}`}
                initial={{ opacity: 0, y: 8, filter: "blur(2px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-4"
              >
                {/* Desktop Patients Table */}
                <Shimmer loading={isLoading}>
                  <div className="hidden md:block bg-card/80 border border-border/65 rounded-2xl overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse table-fixed">
                        <thead data-shimmer-ignore>
                          <tr className="bg-muted/40 text-[11px] font-mono font-semibold tracking-wider text-muted-foreground border-b border-border/60 uppercase">
                            <th className="px-4 py-3 text-left w-[20%]">
                              <SortHeader label="Patient" sortKey="patient_name" sort={sort} onSort={toggleSort} align="left" />
                            </th>
                            <th className="px-3 py-3 text-center w-[11%]">{labels[0]}</th>
                            <th className="px-3 py-3 text-center w-[11%]">{labels[1]}</th>
                            <th className="px-3 py-3 text-center w-[11%]">{labels[2]}</th>
                            <th className="px-3 py-3 text-center w-[13%]">
                              <SortHeader label="Overall Status" sortKey="overall_status" sort={sort} onSort={toggleSort} align="center" />
                            </th>
                            <th className="px-3 py-3 text-left w-[14%]">
                              <SortHeader label="Worked by" sortKey="worked_by" sort={sort} onSort={toggleSort} align="left" />
                            </th>
                            <th className="px-4 py-3 text-left w-[15%]">Notes</th>
                            <th className="px-3 py-3 text-center w-[5%]" aria-label="Actions" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {isLoading ? (
                            Array.from({ length: 6 }).map((_, i) => (
                              <tr key={i}>
                                <td className="px-4 py-3">
                                  <div className="space-y-1">
                                    <div className="text-xs font-semibold">Patient Record {i + 1}</div>
                                    <div className="text-[10px] font-mono">DOB 04/18/1968</div>
                                  </div>
                                </td>
                                <td className="px-3 py-3 text-center">
                                  <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-semibold">Done</span>
                                </td>
                                <td className="px-3 py-3 text-center">
                                  <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-semibold">Pending</span>
                                </td>
                                <td className="px-3 py-3 text-center">
                                  <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-semibold">Pending</span>
                                </td>
                                <td className="px-3 py-3 text-center">
                                  <span className="inline-block px-2.5 py-1 rounded-full text-[10px] font-semibold">In Progress</span>
                                </td>
                                <td className="px-3 py-3">
                                  <span className="text-xs font-medium">Team Associate</span>
                                </td>
                                <td className="px-4 py-3">
                                  <span className="text-xs">Requested records follow-up</span>
                                </td>
                                <td className="px-3 py-3 text-center">
                                  <span className="inline-block size-7 rounded-lg" />
                                </td>
                              </tr>
                            ))
                          ) : filtered.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="px-4 animate-fade-in">
                              <EmptyState
                                className="py-14"
                                icon={FileWarning}
                                title={!activeAccount ? "No Account Selected" : "No Patients"}
                                hint={
                                  !activeAccount
                                    ? "Select an account from the dropdown above to view patient faxes."
                                    : rows.length === 0
                                    ? "Add your first patient to start tracking."
                                    : "No patients match your current filters."
                                }
                              />
                            </td>
                          </tr>
                        ) : (
                          paginated.map((row) => (
                              <tr
                                key={row.id}
                                className={cn(
                                  "transition-colors hover:bg-muted/20 group",
                                  newIds.has(row.id) && "animate-row-in",
                                  justResolvedIds.has(row.id) && "row-resolved-flash",
                                )}
                              >
                                <td className="px-4 py-2.5 max-w-[16rem]">
                                  <button
                                    type="button"
                                    onClick={() => copyName(row.patient_name)}
                                    title="Tap to copy patient name"
                                    className="inline-flex items-center gap-2 font-semibold text-foreground rounded-lg px-1.5 py-0.5 -mx-1.5 text-left hover:bg-foreground/5 hover:text-emerald-500 active:scale-[0.98] transition-all cursor-pointer max-w-full"
                                  >
                                    <img src="/pdf.png" alt="" className="size-5 shrink-0 object-contain" />
                                    <span className="truncate min-w-0">{row.patient_name}</span>
                                  </button>
                                </td>
                                {([ "step1", "step2", "step3" ] as StepField[]).map((field) => (
                                  <StepCell
                                    key={field}
                                    row={row}
                                    field={field}
                                    editable={true}
                                    onPick={(value) => pickStep(row, field, value)}
                                    labels={labels}
                                    mode={mode}
                                  />
                                ))}
                                <td className="px-3 py-2.5 text-center text-xs font-semibold text-foreground truncate">
                                  <span className="inline-flex items-center justify-center gap-1.5 w-full min-w-0 overflow-hidden">
                                    <span className="shrink-0">
                                      <StatusIcon status={
                                        statusGroup(row.overall_status) === "Resolved" ? "Successfully Sent"
                                        : statusGroup(row.overall_status) === "Failed" ? "Failed"
                                        : "Waiting"
                                      } />
                                    </span>
                                    <span className="truncate">{displayStatus(row.overall_status)}</span>
                                  </span>
                                </td>
                                <td className="px-3 py-2.5 text-left text-xs font-medium text-foreground/90 truncate">
                                  {(() => {
                                    const workerName = getWorkerName(row.created_by, profilesMap, user?.id, currentUserName);
                                    const initials = getWorkerInitials(workerName);
                                    const isMe = user?.id && row.created_by === user.id;
                                    return (
                                      <div className="inline-flex items-center gap-1.5 min-w-0 max-w-full" title={`Worked by ${workerName}`}>
                                        <span
                                          className={cn(
                                            "size-5 rounded-full font-mono text-[9px] font-bold flex items-center justify-center shrink-0 border select-none",
                                            isMe
                                              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                                              : "bg-muted border-border/80 text-muted-foreground"
                                          )}
                                        >
                                          {initials}
                                        </span>
                                        <span className="truncate text-xs font-medium text-foreground/90">
                                          {workerName}
                                        </span>
                                      </div>
                                    );
                                  })()}
                                </td>
                                <td className="px-4 py-2.5 text-muted-foreground max-w-[16rem] truncate text-xs font-medium">
                                  <EditNotesPopover
                                    row={row}
                                    onSave={(id, notes) => updateNotes.mutate({ id, notes })}
                                    isPending={updateNotes.isPending}
                                  >
                                    <div
                                      className="truncate cursor-pointer group/note"
                                      title={row.notes ? `${row.notes} (Click to edit notes)` : "Click to add notes"}
                                    >
                                      {row.notes ? (
                                        <span className="truncate block group-hover/note:text-foreground group-hover/note:underline underline-offset-2 decoration-muted-foreground/50 group-hover/note:decoration-foreground transition-colors">
                                          {row.notes}
                                        </span>
                                      ) : (
                                        <span className="font-mono text-muted-foreground/40 italic group-hover/note:text-muted-foreground transition-colors">
                                          —
                                        </span>
                                      )}
                                    </div>
                                  </EditNotesPopover>
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="icon" className="size-7 rounded-lg text-muted-foreground hover:text-foreground cursor-pointer" aria-label={`Edit ${row.patient_name}`}>
                                        <MoreVertical className="size-3.5" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-36 rounded-2xl border border-border/70 bg-background/95 backdrop-blur-xl shadow-xl p-1.5">
                                      <button
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium hover:bg-muted rounded-xl transition-colors cursor-pointer text-foreground"
                                        onClick={() => openEdit(row)}
                                      >
                                        <Pencil className="size-3.5" /> Edit
                                      </button>
                                      <button
                                        className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 rounded-xl transition-colors cursor-pointer"
                                        onClick={() => setDeleteTarget(row)}
                                      >
                                        <Trash2 className="size-3.5" /> Delete
                                      </button>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </td>
                              </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
                </Shimmer>

          {/* Mobile Patient Cards */}
          <div className="md:hidden space-y-3">
            {isLoading ? (
              <Shimmer loading>
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="rounded-2xl border border-border/65 bg-card/80 p-4 shadow-2xs space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="text-sm font-semibold">Patient Record {i + 1}</div>
                          <div className="text-[11px] font-mono">DOB 04/18/1968</div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold">
                          In Progress
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {labels.map((lbl) => (
                          <div key={lbl} className="rounded-xl border border-border/50 p-2 text-center">
                            <span className="text-[10px] font-medium">{lbl}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </Shimmer>
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={FileWarning}
                title={!activeAccount ? "No Account Selected" : "No Patients"}
                hint={
                  !activeAccount
                    ? "Select an account from the dropdown above to view patient faxes."
                    : rows.length === 0
                    ? "Add your first patient to start tracking."
                    : "No patients match your current filters."
                }
              />
            ) : (
              <div className="space-y-3">
                {paginated.map((row) => (
                  <FaxCard
                    key={row.id}
                    row={row}
                    isNew={newIds.has(row.id)}
                    workerName={getWorkerName(row.created_by, profilesMap, user?.id, currentUserName)}
                    isMe={user?.id ? row.created_by === user.id : false}
                    onEdit={openEdit}
                    onDelete={setDeleteTarget}
                    onPickStep={(field, value) => pickStep(row, field, value)}
                    onSaveNotes={(id, notes) => updateNotes.mutate({ id, notes })}
                    isPendingNotes={updateNotes.isPending}
                    labels={labels}
                    mode={mode}
                  />
                ))}
              </div>
            )}
          </div>
          </motion.div>
        </AnimatePresence>

          {/* Pagination */}
          {!isLoading && (
            <Pagination
              page={page}
              totalPages={totalPages}
              pageNumbers={pageNumbers}
              onPageChange={handlePageChange}
              showFirstLast
              itemsPerPage={pageSize}
              onItemsPerPageChange={handlePageSizeChange}
            />
          )}
          </section>
        </div>
      </main>

      <EntryDialog open={dialogOpen} onOpenChange={setDialogOpen} row={editing} accountId={accountId ?? undefined} />

      <NewAccountDialog
        open={accountDialogOpen}
        onOpenChange={setAccountDialogOpen}
        onCreated={(account) => handleSelectAccount(account)}
      />

      {isAdmin && (
        <RenameAccountDialog
          open={!!accountToRename}
          onOpenChange={(o) => !o && setAccountToRename(null)}
          account={accountToRename}
        />
      )}

      {/* Delete Patient Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="sm:max-w-md rounded-2xl border border-border/70 bg-background/95 backdrop-blur-xl shadow-xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold">Delete this patient?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              This permanently removes <span className="font-semibold text-foreground">{deleteTarget?.patient_name}</span> from the {mode} tracker. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-0 mt-2">
            <AlertDialogCancel className="rounded-xl border-border/60">Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-sm font-semibold"
              onClick={() => {
                if (deleteTarget) deleteRow.mutate(deleteTarget.id);
                setDeleteTarget(null);
              }}
            >
              Delete Patient
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Account Confirmation */}
      {isAdmin && (
        <AlertDialog open={!!accountToDelete} onOpenChange={(o) => !o && setAccountToDelete(null)}>
          <AlertDialogContent className="sm:max-w-md rounded-2xl border border-border/70 bg-background/95 backdrop-blur-xl shadow-xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-bold">Delete account?</AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
                This deletes the account <span className="font-semibold text-foreground">{accountToDelete?.name}</span>
                {" "}and <span className="font-semibold text-destructive">all of its tracked patients</span>. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2 sm:gap-0 mt-2">
              <AlertDialogCancel className="rounded-xl border-border/60">Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-sm font-semibold"
                onClick={() => {
                  const target = accountToDelete;
                  if (!target) return;
                  deleteAccount.mutate(target.id, {
                    onSuccess: () => {
                      if (target.id === accountId) {
                        handleClearAccount();
                      }
                    },
                  });
                  setAccountToDelete(null);
                }}
              >
                Delete Account
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  );
};

export default FaxTrackerPage;