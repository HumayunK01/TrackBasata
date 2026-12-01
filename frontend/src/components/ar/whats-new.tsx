import { useState, type ReactNode } from "react";
import { Bell, Sparkles, Clock } from "@/components/ui/icons";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useWhatsNewReads, useMarkWhatsNewRead } from "@/hooks/useWhatsNewReads";
import { APP_VERSION } from "@/lib/version";
import { cn } from "@/lib/utils";

export interface WhatsNewEntry {
  id: string;
  date: string; // ISO yyyy-MM-dd
  title: string;
  description: string;
  body: ReactNode[];
}

// ── Entries (newest first) ────────────────────────────────────────────────
export const WHATS_NEW_ENTRIES: WhatsNewEntry[] = [
  {
    id: "version-3-0-4-mini",
    date: "2026-11-26",
    title: "Quick Links Slider & Workspace Polish",
    description:
      "One-click access to HRMS, NextGen, Basata, and Athena from a draggable right-edge dock, plus Counter, Settings, and notification upgrades.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">Quick Links Slider:</strong> Launch <em>HRMS</em>, <em>NextGen</em>, <em>Basata</em>, and <em>Athena</em> in one click from the new favicon dock on the right edge of your screen. Click anywhere on the page to tuck it away, or drag the closed arrow tab up and down to keep it wherever you prefer for your shift.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Refined Counter Cards &amp; Breakdown:</strong> Active counter cards now feature a subtle document-doodle wallpaper, zero-padded single-digit counts (<em>01</em>–<em>09</em>), an inline Quick Add category tray, and a cleaner proportional category share bar.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Full-Width Settings &amp; Tabs:</strong> Reworked Profile, Preferences, Categories, and Danger Zone tabs with miniature Light and Dark mode previews, live category previews when adding or editing, and cleaner two-column controls.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Sleeker Notifications &amp; Sign-In:</strong> Moved toast notifications to the bottom-right corner with compact status badges so they never cover header controls, paired with a refreshed Phoenix Heart sign-in screen and streamlined Console, Daily Log, and Vault views.
        </>
      ),
    ],
  },
  {
    id: "version-3-0-3-mini",
    date: "2026-11-21",
    title: "Overtime (OT) Tracking",
    description:
      "Log your extra shift hours, view monthly totals, and export your overtime history in one place.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">New Overtime Page:</strong> Open <em>Overtime</em> from the sidebar (or set it as your default start page in Settings) to keep track of all your extra hours.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Fast Entry:</strong> Pick your OT date, enter your start and end times (even overnight shifts), and add optional notes. Total overtime hours are calculated automatically, or you can use quick buttons like <em>+1h</em> and <em>+2h</em>.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Summary, Search &amp; Downloads:</strong> See your total and monthly overtime hours at a glance, copy an entry in one click, or download your records as a CSV spreadsheet or PDF report.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Private by Default:</strong> Your overtime entries stay visible only to you, while admins can view all team members&apos; overtime together and filter by who added each entry.
        </>
      ),
    ],
  },
  {
    id: "version-3-0-2-mini",
    date: "2026-11-03",
    title: "Default Start Page & Settings Polish",
    description:
      "Choose your default landing page when opening TrackBasata, enjoy a full-width settings workspace, and admin category controls.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">Custom Start Page:</strong> Choose which screen opens automatically when you load the website or log in — pick from Console, Counter, Daily Log, Tracker, or Facilities under Settings &gt; Preferences.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Brand Logo Quick Return:</strong> Clicking the TrackBasata logo in the sidebar or top bar now instantly routes to your preferred start page.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Full-Width Settings Workspace:</strong> Redesigned Settings layout to match the full canvas of Console and Facilities, featuring unified font sizes and clean segmented tabs.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Admin Category Safeguards:</strong> Category management actions are now locked to workspace administrators to protect your team&apos;s logging taxonomy.
        </>
      ),
    ],
  },
  {
    id: "version-3-0-1-mini",
    date: "2026-10-30",
    title: "Facilities Directory Upgrade",
    description:
      "Cleaner clinic cards and list view, easy table copying, and spreadsheet or PDF downloads.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">Clearer Cards &amp; List View:</strong> Clinic logos, full street addresses, Verified badges, and fax numbers sit in their own clean sections so nothing overlaps or gets cut off.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">One-Click Fax Copy:</strong> Click anywhere on a clinic&apos;s fax bar to copy its fax number right away.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Copy Clinic Details as a Table:</strong> Open the three-dot menu on any clinic and click <em>Copy Facility</em> to paste its name, address, and fax number into Excel, Google Sheets, Word, or an email as a ready-to-use table.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Select Multiple to Copy or Export:</strong> Click <em>Select</em> at the top (or <em>Select Multiple</em> in a clinic&apos;s menu) to pick several facilities at once, then copy them all together as one table or download them as a CSV spreadsheet or PDF list.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Pinned Search &amp; Filters:</strong> The search bar and filter tabs stay at the top of the screen while you scroll, and switching between All, Verified, and Standard clinics is smoother.
        </>
      ),
    ],
  },
  {
    id: "version-3-0-0-major",
    date: "2026-10-11",
    title: "TrackBasata 3.0",
    description:
      "Category donut charts, team workload graphs, and a faster backend API service.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">Category Charts:</strong> Visual donut charts and progress rings showing each team member's share and totals.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Category Slider:</strong> Drag or click arrows to browse document categories quickly.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Backend API:</strong> Node.js service with rate limiting, transaction safety, and audit logs.
        </>
      ),
    ],
  },
  {
    id: "version-2-0-1-mini",
    date: "2026-09-22",
    title: "Inbox Process Guide",
    description:
      "Step-by-step intake guides, document routing paths, and approved label references.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">Visual Flowcharts:</strong> Interactive decision trees for core intake workflows, including medical records requests, indexing, and archive rules.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Routing Guide:</strong> Search document types to find exact NextGen categories and bucket paths.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Approved Labels:</strong> Directory of all 29 approved inbox labels and test patient details with one-click copying.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Quick Copy:</strong> One-click copy buttons for standard faxback responses, routing sequences, and refax notices.
        </>
      ),
    ],
  },
  {
    id: "version-2-0-0-major",
    date: "2026-09-19",
    title: "Basata Tracker 2.0",
    description:
      "Updated interface, cleaner settings, and faster navigation.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">Refreshed Interface:</strong> Clean typography, emerald accents, and consistent layouts across pages and dialogs.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Updated Workstation:</strong> Cleaner layouts for Vault, Facilities, Team, and Login views.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Settings:</strong> Direct category reordering, custom labels, and timezone controls.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Performance:</strong> Faster transitions, better keyboard support, and improved accessibility.
        </>
      ),
    ],
  },
  {
    id: "version-1-3-1-themes",
    date: "2026-09-10",
    title: "Modern & Legacy Themes",
    description:
      "Switch between Modern and Legacy themes with full light mode support.",
    body: [
      (
        <>
          <strong className="text-foreground font-semibold">Theme Switching:</strong> Click the palette icon in the top navigation bar to toggle between Modern and Legacy themes.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Light Mode:</strong> Crisp light mode with clean borders and readable contrast.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Unified Navigation:</strong> Consistent logo sizing and header controls across the workspace.
        </>
      ),
    ],
  },
  {
    id: "whats-new-panel",
    date: "2026-09-03",
    title: "See what's new, right in the app",
    description:
      "A new bell icon in the top bar shows you what's changed — both updates to your practice's setup and improvements across Basata.",
    body: [
      <>Until now, when something changed, you may not have heard about it.</>,
      (
        <>
          Click the bell in the top bar to open the <em>What&apos;s New</em> panel. It has two tabs:
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">For your team</strong> — changes specific to your practice, like a new view or a change to one of your workflows.
        </>
      ),
      (
        <>
          <strong className="text-foreground font-semibold">Across Basata</strong> — improvements that go out to everyone using Basata.
        </>
      ),
      (
        <>
          Unread items show a dot next to them. Opening one marks it read for you only, so on a shared workstation you won&apos;t clear your colleagues&apos; list — and your read state follows you to any computer you sign in from.
        </>
      ),
      (
        <>
          The first time there&apos;s something new for you, the panel opens on its own, once. After that it stays out of the way until there&apos;s something newer. Your work stays visible behind it, and closing it puts you right back where you were.
        </>
      ),
    ],
  },
  {
    id: "facilities-verified-addresses",
    date: "2026-09-01",
    title: "Facilities: verified and addressed",
    description: "You can now mark facilities as verified and keep their addresses on file.",
    body: [
      <>Verified facilities show a badge, so the team knows the details were checked.</>,
      <>Addresses appear neatly formatted on the facility card.</>,
    ],
  },
  {
    id: "fresh-look",
    date: "2026-08-28",
    title: "A fresh look",
    description: "New app logo and icons across Basata Tracker.",
    body: [],
  },
  {
    id: "entries-auto-save",
    date: "2026-08-20",
    title: "Entries save themselves",
    description: "Your entries save automatically as you work, so nothing gets lost.",
    body: [
      <>Keep typing or tapping as usual. Changes are stored on their own, no save button needed.</>,
    ],
  },
  {
    id: "faxed-back-faster",
    date: "2026-08-10",
    title: "Faxed Back, faster",
    description: "The Faxed Back page now loads faster, even with lots of documents.",
    body: [],
  },
];

export function unreadIds(entries: WhatsNewEntry[], read: string[]): string[] {
  return entries.filter((e) => !read.includes(e.id)).map((e) => e.id);
}

export function groupEntriesByDate(entries: WhatsNewEntry[]): [string, WhatsNewEntry[]][] {
  const groups = new Map<string, WhatsNewEntry[]>();
  for (const entry of entries) {
    const list = groups.get(entry.date);
    if (list) list.push(entry);
    else groups.set(entry.date, [entry]);
  }
  return [...groups.entries()];
}

const LONG_DATE_FMT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const SHORT_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

function longDate(iso: string): string {
  return LONG_DATE_FMT.format(new Date(`${iso}T12:00:00Z`)).toUpperCase();
}

function shortDate(iso: string): string {
  return SHORT_DATE_FMT.format(new Date(`${iso}T12:00:00Z`));
}

function EntryCard({
  entry,
  unread,
  isNew,
  expanded,
  onToggle,
}: {
  entry: WhatsNewEntry;
  unread: boolean;
  isNew: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border transition-all duration-200 p-4 space-y-3 shadow-2xs group",
        expanded
          ? "border-emerald-500/40 bg-card/90 shadow-xs"
          : "border-border/60 bg-muted/20 hover:bg-muted/40 hover:border-border/80"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-start gap-3 text-left cursor-pointer"
      >
        <div
          className={cn(
            "size-7 rounded-lg flex items-center justify-center shrink-0 transition-colors mt-0.5",
            expanded
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : "bg-muted text-muted-foreground group-hover:text-foreground"
          )}
        >
          <Sparkles className="size-3.5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[13px] font-semibold text-foreground tracking-tight group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
              {entry.title}
            </span>
            {isNew ? (
              <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide bg-emerald-600 text-white px-1.5 py-0.5 rounded-full shadow-xs shadow-emerald-600/20">
                New
              </span>
            ) : (
              unread && (
                <span className="shrink-0 size-2 rounded-full bg-emerald-500 animate-pulse" aria-label="Unread" />
              )
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/70 font-medium mt-0.5">
            <Clock className="size-3" />
            <span>{shortDate(entry.date)}</span>
          </div>
        </div>

        <div
          className={cn(
            "size-6 rounded-md flex items-center justify-center text-muted-foreground transition-all shrink-0 mt-0.5",
            expanded ? "text-emerald-600 dark:text-emerald-400" : "group-hover:text-foreground"
          )}
        >
          <ChevronDown
            className={cn(
              "size-4 transition-transform duration-200",
              expanded ? "rotate-180" : "rotate-0"
            )}
            strokeWidth={1.75}
          />
        </div>
      </button>

      <p className="text-xs text-muted-foreground leading-relaxed pl-10">
        {entry.description}
      </p>

      {expanded && entry.body.length > 0 && (
        <div className="ml-10 pt-2.5 border-t border-border/50 space-y-2.5 text-xs text-foreground/80 leading-relaxed">
          {entry.body.map((paragraph, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="size-1 rounded-full bg-emerald-500 mt-2 shrink-0" />
              <div className="flex-1">{paragraph}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function WhatsNewButton({ className }: { className?: string } = {}) {
  const [open, setOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(WHATS_NEW_ENTRIES[0].id);
  const { data: reads = [] } = useWhatsNewReads();
  const markRead = useMarkWhatsNewRead();

  const unread = unreadIds(WHATS_NEW_ENTRIES, reads);
  const hasNew = unread.length > 0 && !open;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && expandedId && !reads.includes(expandedId)) {
      markRead.mutate(expandedId);
    }
    setOpen(nextOpen);
  };

  const toggleEntry = (id: string) => {
    setExpandedId((current) => (current === id ? null : id));
    if (!reads.includes(id)) markRead.mutate(id);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className={cn(
          "relative h-7 w-7 text-foreground/85 hover:text-foreground hover:bg-background/80 dark:hover:bg-white/10 rounded-md transition-colors [&_svg]:!size-[18px]",
          className
        )}
        onClick={() => handleOpenChange(true)}
        title="What's new"
        aria-label="What's new"
      >
        <Bell className="size-[18px]" />
        {hasNew && (
          <span className="absolute top-2 right-2 size-1.5 rounded-full bg-emerald-500 ring-2 ring-background animate-pulse" aria-hidden />
        )}
      </Button>

      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent
          side="right"
          className="p-0 gap-0 flex flex-col w-full sm:max-w-[420px] bg-card/95 backdrop-blur-2xl border-l border-border/70 shadow-2xl"
        >
          {/* Header */}
          <SheetHeader className="px-4 py-3 border-b border-border/60 text-left">
            <div className="flex items-center gap-2.5 pr-8">
              <div className="size-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Sparkles className="size-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <SheetTitle className="text-sm font-bold font-heading text-foreground tracking-tight">
                    What&apos;s new
                  </SheetTitle>
                  {unread.length > 0 && (
                    <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      {unread.length} new
                    </span>
                  )}
                </div>
                <SheetDescription className="text-[11px] text-muted-foreground leading-none mt-0.5">
                  Here&apos;s what changed recently.
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          {/* Timeline Feed */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {groupEntriesByDate(WHATS_NEW_ENTRIES).map(([date, entries]) => (
              <section key={date} className="space-y-3">
                <div className="flex items-center gap-2.5 pt-1">
                  <span className="size-1.5 rounded-full bg-emerald-500/80" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                    {longDate(date)}
                  </span>
                  <div className="h-px flex-1 bg-border/50" />
                </div>

                <div className="space-y-2.5">
                  {entries.map((entry) => (
                    <EntryCard
                      key={entry.id}
                      entry={entry}
                      unread={!reads.includes(entry.id)}
                      isNew={entry.id === WHATS_NEW_ENTRIES[0].id && !reads.includes(entry.id)}
                      expanded={expandedId === entry.id}
                      onToggle={() => toggleEntry(entry.id)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>

          {/* Footer */}
          <div className="p-4 border-t border-border/60 bg-muted/20 flex items-center justify-between text-[11px] text-muted-foreground shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>Basata Release Feed</span>
            </div>
            <span className="font-mono text-muted-foreground/70">{APP_VERSION}</span>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
