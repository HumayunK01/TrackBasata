import { useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { BookOpen, ExternalLink, FileText, RefreshCw, Tags } from "lucide-react";
import { Shimmer } from "@/components/ui/shimmer";
import { cn } from "@/lib/utils";

// ponytail: doc ids live in code; to link a new reference doc, add a slug here
// and a sidebar entry pointing at /resources/<slug>.
export const DOCS = {
  "cheat-sheet": {
    id: "cheat-sheet",
    title: "Cheat Sheet",
    path: "/resources/cheat-sheet",
    url: "https://docs.google.com/document/d/1kxOL1qi77tZFXEtyHxikl3f7ebaus4rgQI66OtrobYw/preview",
    externalUrl: "https://docs.google.com/document/d/1kxOL1qi77tZFXEtyHxikl3f7ebaus4rgQI66OtrobYw/edit?usp=sharing",
    icon: BookOpen,
    badge: "Phoenix Heart SOP",
  },
  "test-patients": {
    id: "test-patients",
    title: "Inbox Label Guide",
    path: "/resources/test-patients",
    url: "https://docs.google.com/document/d/1wuTPQ9fYnNZlPKNzYDjBw8jruYIHSdgMnwrkSYKRlrA/preview",
    externalUrl: "https://docs.google.com/document/d/1wuTPQ9fYnNZlPKNzYDjBw8jruYIHSdgMnwrkSYKRlrA/edit?usp=sharing",
    icon: Tags,
    badge: "Inbox & Test Patients",
  },
  "phoenix-heart-updates": {
    id: "phoenix-heart-updates",
    title: "Phoenix Heart Updates",
    path: "/resources/phoenix-heart-updates",
    url: "https://docs.google.com/document/d/1GHtAaT-bvGBDeYY7Z6ULxghtIzbUC9YZLn9et72Xukw/preview",
    externalUrl: "https://docs.google.com/document/d/1GHtAaT-bvGBDeYY7Z6ULxghtIzbUC9YZLn9et72Xukw/edit?usp=sharing",
    icon: FileText,
    badge: "Clinic Updates",
  },
} as const;

export type DocSlug = keyof typeof DOCS;
export const DOC_SLUGS = Object.keys(DOCS) as DocSlug[];

let preloadRequested = false;
const listeners = new Set<() => void>();

export function preloadResources() {
  if (preloadRequested) return;
  preloadRequested = true;
  listeners.forEach((fn) => fn());
}

export function ResourceViewer() {
  const location = useLocation();
  const activeSlug = location.pathname.startsWith("/resources/")
    ? location.pathname.replace("/resources/", "")
    : "";

  const [shouldLoad, setShouldLoad] = useState(() => preloadRequested || Boolean(activeSlug));
  const [loadedMap, setLoadedMap] = useState<Record<string, boolean>>({});
  const [refreshKeys, setRefreshKeys] = useState<Record<string, number>>({
    "cheat-sheet": 0,
    "test-patients": 0,
    "phoenix-heart-updates": 0,
  });

  useEffect(() => {
    if (activeSlug) {
      preloadResources();
    }
  }, [activeSlug]);

  useEffect(() => {
    const handlePreload = () => setShouldLoad(true);
    listeners.add(handlePreload);
    return () => {
      listeners.delete(handlePreload);
    };
  }, []);

  const handleRefresh = (slug: string) => {
    setLoadedMap((prev) => ({ ...prev, [slug]: false }));
    setRefreshKeys((prev) => ({ ...prev, [slug]: (prev[slug] ?? 0) + 1 }));
  };

  const currentDoc = activeSlug && activeSlug in DOCS ? DOCS[activeSlug as DocSlug] : null;

  // Invalid resource URL redirect
  if (location.pathname.startsWith("/resources/") && !currentDoc) {
    return <Navigate to="/console" replace />;
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 w-full overflow-hidden p-2 sm:p-4 gap-2">
      {/* Quick switcher & document utility bar */}
      <div className="flex items-center justify-between gap-2 shrink-0 px-2 py-1.5 rounded-lg border border-border/60 bg-card/60 backdrop-blur-xs">
        {/* Document switch tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          {DOC_SLUGS.map((slug) => {
            const item = DOCS[slug];
            const isActive = activeSlug === slug;
            const Icon = item.icon;
            return (
              <Link
                key={slug}
                to={item.path}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-all select-none shrink-0",
                  isActive
                    ? "bg-background text-foreground shadow-2xs border border-border/80 font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/50",
                )}
              >
                <Icon className={cn("size-3.5", isActive ? "text-primary" : "text-muted-foreground")} />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </div>

        {/* Live status badge & actions */}
        {currentDoc && (
          <div className="flex items-center gap-1 sm:gap-2">
            <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live Reference</span>
            </div>

            <button
              type="button"
              onClick={() => handleRefresh(currentDoc.id)}
              title="Refresh document content"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background border border-transparent hover:border-border transition-colors cursor-pointer"
            >
              <RefreshCw className={cn("size-3.5", !loadedMap[currentDoc.id] && "animate-spin text-primary")} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <a
              href={currentDoc.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              title="Open document in Google Docs"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-primary hover:text-primary/80 hover:bg-primary/5 border border-primary/20 transition-colors"
            >
              <span>Open in Docs</span>
              <ExternalLink className="size-3" />
            </a>
          </div>
        )}
      </div>

      {/* Persistent Keep-Alive Frames */}
      <div className="relative flex-1 w-full min-h-0 rounded-md border border-border bg-background overflow-hidden">
        {DOC_SLUGS.map((slug) => {
          const doc = DOCS[slug];
          const isActive = activeSlug === slug;
          const isDocLoaded = loadedMap[slug];

          return (
            <div
              key={slug}
              className={cn(
                "w-full h-full flex flex-col",
                isActive
                  ? "relative opacity-100 z-10 pointer-events-auto"
                  : "absolute inset-0 opacity-0 pointer-events-none -z-10 invisible",
              )}
            >
              {/* Structural document skeleton displayed while Google Docs iframe bootstraps */}
              {!isDocLoaded && isActive && (
                <div className="absolute inset-0 z-20 flex flex-col bg-background overflow-hidden p-4 sm:p-8">
                  <Shimmer loading>
                    <div className="max-w-4xl w-full mx-auto space-y-6">
                      <div className="rounded-2xl border border-border/60 bg-card p-6 space-y-3">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-border/60">
                          {doc.badge}
                        </span>
                        <div className="text-2xl font-bold text-foreground">{doc.title}</div>
                        <div className="text-xs text-muted-foreground">
                          Standard operating reference and routing guidelines for Phoenix Heart clinical workflows.
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {Array.from({ length: 4 }).map((_, idx) => (
                          <div key={idx} className="rounded-2xl border border-border/60 bg-card p-5 space-y-2.5">
                            <div className="text-sm font-bold">Section {idx + 1} · Labeling & Routing Rules</div>
                            <div className="text-xs text-muted-foreground">
                              Verify ordering provider, attach clinical encounter date, and assign the matching NextGen category.
                            </div>
                            <div className="h-3 w-3/4 rounded bg-muted/60" />
                          </div>
                        ))}
                      </div>

                      <div className="rounded-2xl border border-border/60 bg-card overflow-hidden">
                        <div className="divide-y divide-border/40">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <div key={idx} className="grid grid-cols-3 gap-4 px-5 py-3.5 text-xs">
                              <span className="font-semibold">Document Type #{idx + 1}</span>
                              <span>Assigned Provider Queue</span>
                              <span className="font-mono text-right">Priority Standard</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </Shimmer>
                </div>
              )}

              {/* Keep-alive iframe */}
              {shouldLoad && (
                <iframe
                  key={`${slug}-${refreshKeys[slug] ?? 0}`}
                  aria-label={doc.title}
                  src={doc.url}
                  onLoad={() => setLoadedMap((prev) => ({ ...prev, [slug]: true }))}
                  className="flex-1 w-full h-full border-0 bg-background"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Lightweight route placeholder keeping React Router happy
export default function Resources() {
  return null;
}