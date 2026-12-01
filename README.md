<div align="center">

<img src="frontend/public/app-icon-512.png" alt="TrackBasata logo" width="112" />

# TrackBasata

**Document indexing counter, clinical fax tracker, and team operations workstation for healthcare Accounts Receivable (AR) teams.**

[![CI/CD](https://img.shields.io/github/actions/workflow/status/HumayunK01/TrackBasata/ci-cd.yml?branch=main&style=flat-square&label=CI%2FCD)](https://github.com/HumayunK01/TrackBasata/actions/workflows/ci-cd.yml)
[![React](https://img.shields.io/badge/React-18.3-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8.3-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![Express](https://img.shields.io/badge/Express-4.21-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3FCF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com)
[![Vitest](https://img.shields.io/badge/Vitest-161_Tests_Passing-6E9F18?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev)
[![Version](https://img.shields.io/badge/Version-v3.0.4-10B981?style=flat-square)](frontend/package.json)

</div>

---

## Overview

TrackBasata gives healthcare medical records and AR associates a unified browser workstation for counting indexed documents, tracking clinical fax queues, logging overtime, and coordinating team output across EHR platforms (NextGen, Athena, Basata, HRMS). All workflows operate under a Zero-PHI mandate: associates record document counts, workflow categories, and non-identifying routing metadata without storing Protected Health Information.

---

## Workspace Modules

### 1. Console (`/console`)
- **Category Stat Cards & Contribution Matrix**: Displays total volume, daily averages, active working days, and proportional share per workflow category.
- **Volume Trends**: Renders 14-day sparklines, day-of-week distribution bars, and rolling 10-week Recharts area/bar series.
- **Date Range Controls**: Filters metrics across Today, 7 Days, 30 Days, and All Time.

### 2. Fast Tap Counter (`/counter`)
- **Touch, Click & Keyboard Counting**: Supports rapid tap cards, press-and-hold auto-repeat, and number hotkeys (`1`-`9` to increment, `Shift+1`-`9` to decrement) with `00`-`09` tabular readouts.
- **Session Breakdown & One-Click Share**: Shows a live proportional category share bar and a `Copy Count` action that formats the day's breakdown for team chat handoffs.
- **Crash Recovery & Conflict Protection**: Persists unsaved counts in `localStorage`, syncs across open tabs via Supabase Realtime, executes atomic tap RPCs, and prompts before overwriting higher database totals.
- **Inline Category Tray**: Lets associates toggle active counter cards or create new categories without leaving the counter.

### 3. Daily Log (`/log`)
- **Chronological Ledger**: Lists daily document totals, per-category pill counts, and weekend or scheduled off-day markers.
- **Day Entry Sheet**: Opens a slide-over editor to add historical dates, mark leave days, adjust category counts, or copy formatted daily summaries.

### 4. Analytics Report (`/report`)
- **Custom Period Summaries**: Aggregates KPIs and category shares across 7-day, 14-day, 30-day, current-month, or custom calendar spans.
- **Multi-Format Export**: Generates formatted PDF reports (`jsPDF` + `jspdf-autotable`), CSV spreadsheets, and JSON snapshots.

### 5. Fax & Indexable Tracker (`/tracker`)
- **Indexable Queue Workflow**: Tracks multi-step verification and sending states across shared clinic fax accounts.
- **Faxed-Back Log**: Records outbound signed orders, worked-on dates, statuses, and routing notes with search highlighting and CSV export.

### 6. Overtime Tracker (`/overtime`)
- **Shift Overtime Ledger**: Records overtime dates, hours, reasons, and approval notes.
- **Admin Scope Controls**: Allows administrators to switch between personal overtime logs and team-wide overtime records with search filtering.

### 7. Team Management (`/team`, Admin)
- **Member Directory**: Switches between ranked member cards and sortable table views showing total output, daily averages, and today's activity status.
- **Account Administration**: Supports user provisioning, `admin`/`user` role toggles, account disable/enable killswitches, and account deletion with audit retention.
- **5-Tab Member Drilldown**: Inspects any associate's `Overview`, `Daily Logs`, `Faxed Back`, `Categories`, and `Audit Trail`.

### 8. Clinic Facilities Directory (`/facilities`)
- **Verified Contact Reference**: Stores clinic names, street addresses, phone numbers, and fax lines with verification badges and custom sort order.
- **Clipboard Actions**: Copies fax numbers, phone numbers, or full addresses in one click.

### 9. Scenarios & SOP Guide (`/scenarios`) & Live Resources (`/resources/:docId`)
- **Interactive Decision Flowcharts**: Walks associates through intake routing, ROI medical record requests, single-patient EKG/Cath packets, and archive rules.
- **Keep-Alive Google Docs Viewer**: Preloads `Cheat Sheet`, `Labeling Guide`, and `Phoenix Heart Updates` inside persistent iframes for zero-reload tab switching.

### 10. Credential Vault (`/vault`)
- **Client-Side Encryption**: Encrypts and decrypts portal credentials in the browser via the Web Crypto API (`AES-GCM`) organized by folder.
- **Hardened Logo Proxy**: Resolves service favicons and logos through SSRF-protected backend proxy endpoints.

### 11. Workstation Shell & UX
- **Command Palette (`Ctrl+K` / `Cmd+K`)**: Jumps to any route, resource document, or theme action from the keyboard.
- **Draggable Quick Links Slider**: Anchors a spring-animated edge tab with one-click launchers for HRMS, NextGen, Basata, and Athena.
- **Theme System**: Ships `Modern Dark`, `Classic Carbon Dark`, and `Light` themes hydrated before first paint via `theme-init.js`.
- **Structural Shimmer Skeletons**: Uses `@shimmer-from-structure/react` across route `<Suspense>` boundaries, cards, and multi-column tables so loading states mirror each page's layout.
- **HRMS Attendance Reminder & Auto-Updater**: Prompts associates at shift checkpoints and polls for new frontend deployments in the background.

---

## System Architecture

```mermaid
flowchart TD
    subgraph ClientTier["Frontend Workstation (:3000)"]
        User(["Healthcare AR Associate"])
        SPA["React 18 + Vite 8 SPA<br/>Tailwind CSS · TanStack Query · Shimmer"]
        LocalCache[("LocalStorage + Web Crypto<br/>Counter Hydration · Query Cache · Vault")]
        User -->|"Tap / Hotkeys / Cmd+K"| SPA
        SPA <-->|"Sync & Persist"| LocalCache
    end

    subgraph SecurityTier["Auth & Rate Limiting"]
        Auth["Supabase Auth<br/>JWT Session + Killswitch Check"]
        Redis[("Upstash Redis<br/>Sliding-Window Rate Limiter")]
    end

    subgraph BackendTier["Express API Gateway (:5000)"]
        API["Node.js 20 + Express + TypeScript<br/>Helmet · Strict CORS · OpenAPI /docs"]
        subgraph Routes["REST Controllers (/api/v1/*)"]
            HealthCtrl["/health"]
            CatCtrl["/categories"]
            LogCtrl["/logs"]
            FacCtrl["/facilities"]
            TrackCtrl["/tracker"]
            ProxyCtrl["/logo & /favicon"]
        end
        API --> HealthCtrl & CatCtrl & LogCtrl & FacCtrl & TrackCtrl & ProxyCtrl
    end

    subgraph DataTier["Supabase Data Platform"]
        DB[("PostgreSQL + Row Level Security<br/>Realtime Channels & Atomic RPCs")]
        Tables["profiles · categories · daily_logs<br/>indexable_tracker · faxed_back_docs · overtime_logs<br/>facilities · credentials · audit_logs · whats_new_reads"]
        DB --- Tables
    end

    SPA <-->|"JWT & Realtime"| Auth
    SPA <-->|"RLS Client Queries & RPCs"| DB
    SPA -->|"REST (/api/v1/*)"| API
    API <-->|"Verify Token & is_disabled"| Auth
    API <-->|"Rate Limit"| Redis
    API <-->|"Parameterized Queries"| DB
```

### Repository Layout

```text
TrackBasata/
├── .github/workflows/
│   └── ci-cd.yml             # Typecheck, backend tests, Vitest suite, and production artifact gate
├── backend/                  # Express + TypeScript REST API (:5000)
│   ├── src/
│   │   ├── config/           # Zod env validation, Supabase admin client, Upstash Redis, Swagger spec
│   │   ├── controllers/      # Health, Categories, Daily Logs, Facilities, Tracker, Image Proxies
│   │   ├── middleware/       # JWT auth guard, adminOnly check, rate limiter, Zod request validator
│   │   ├── routes/           # /api/v1/* route definitions
│   │   ├── services/         # Business logic, atomic counter RPCs, tracker exports, audit logging
│   │   ├── types/            # Shared API, auth, and domain TypeScript contracts
│   │   └── server.ts         # HTTP server entrypoint & graceful shutdown
│   └── test/                 # Boot, parameterized query security, tracker export, and atomic tap tests
├── frontend/                 # React 18 + Vite 8 SPA (:3000)
│   ├── public/               # App icons, brand assets, pre-paint theme-init.js
│   ├── src/
│   │   ├── components/
│   │   │   ├── ar/           # Domain UI (Counter, Tracker, Team, Settings, QuickLinksSlider, Layout)
│   │   │   └── ui/           # Radix/shadcn primitives, Sonner toasts, AppShimmerProvider
│   │   ├── hooks/            # React Query data hooks, auth/profile hooks, Lenis scroll, audio feedback
│   │   ├── integrations/     # Supabase browser client & generated types
│   │   ├── lib/              # API client, Web Crypto helpers, route preloader, PDF/CSV exporters
│   │   ├── pages/            # 16 route views (Console, Counter, DailyLog, FaxTracker, Overtime, Team...)
│   │   └── test/             # 24 Vitest + Testing Library suites (161 tests)
│   └── vite.config.ts        # API proxy, CSP/HSTS headers, vendor chunk splitting, Vitest config
├── supabase/
│   └── migrations/           # 28 SQL migrations (tables, RLS policies, RPC functions, security hardening)
├── .env.example              # Master environment variable template
└── package.json              # Root scripts for installing, building, typechecking, and testing both apps
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend Core** | React `18.3` · TypeScript `5.8` · Vite `8.3` · React Router `6.30` |
| **UI & Styling** | Tailwind CSS `3.4` · Radix UI / shadcn · Hubot Sans · Heroicons & Lucide |
| **Motion & Skeletons** | `motion` `12` · `lenis` smooth scroll · `@shimmer-from-structure/react` · `sonner` · `vaul` |
| **Data & Persistence** | TanStack React Query `5` (with `localStorage` sync persister) · Supabase JS `2` · Zod `3` |
| **Charts & Exports** | Recharts `2.15` · `jspdf` `4.2` · `jspdf-autotable` `5.0` |
| **Backend API** | Node.js `20+` · Express `4.21` · `helmet` `8` · `cors` · `swagger-ui-express` (OpenAPI 3.0) |
| **Database & Auth** | Supabase PostgreSQL · Row Level Security (RLS) · Supabase Auth · Realtime Channels |
| **Rate Limiting** | `@upstash/ratelimit` & `@upstash/redis` (sliding window with in-memory fallback) |
| **Testing & CI** | Vitest `3.2` · React Testing Library `16` · `jsdom` · Node test runner · GitHub Actions |

---

## Getting Started

### Prerequisites
- **Node.js** `20.x` or newer
- **npm** `9.x` or newer
- **Supabase** project (cloud or local CLI instance)
- **Upstash Redis** database (optional; falls back to in-memory rate limiting in development)

### 1. Install Dependencies

From the repository root:

```bash
npm run install:all
```

### 2. Configure Environment Variables

Use `.env.example` as a reference and create environment files for both workspaces.

**`backend/.env`:**
```env
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000,http://localhost:5173

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

# Optional: enables distributed sliding-window rate limiting
UPSTASH_REDIS_REST_URL=https://your-database.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-upstash-token
```

**`frontend/.env`:**
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-anon-key
VITE_API_URL=/api/v1
```

### 3. Apply Database Migrations

Push the SQL schema, RLS policies, and RPC functions in `supabase/migrations/` to your Supabase project:

```bash
supabase link --project-ref your-project-id
supabase db push
```

### 4. Start Development Servers

Run the backend API and frontend Vite server in two terminals from the repository root:

```bash
# Terminal 1: Express API on http://localhost:5000
npm run dev:backend

# Terminal 2: Vite SPA on http://localhost:3000 (proxies /api -> :5000)
npm run dev:frontend
```

- **Workstation UI**: `http://localhost:3000`
- **Interactive OpenAPI Docs**: `http://localhost:5000/docs`
- **Health Check**: `http://localhost:5000/api/v1/health`

---

## Scripts

### Root Monorepo Commands

| Command | Description |
|---|---|
| `npm run install:all` | Installs npm dependencies in both `backend/` and `frontend/` |
| `npm run dev:backend` | Starts the Express TypeScript server with `tsx watch` on `:5000` |
| `npm run dev:frontend` | Starts the Vite dev server on `:3000` |
| `npm run build` | Compiles backend TypeScript (`backend/dist`) and builds frontend bundle (`frontend/dist`) |
| `npm run typecheck` | Runs `tsc --noEmit` across both `backend/` and `frontend/` |
| `npm test` | Executes all backend security/integration tests and all frontend Vitest suites |

### Workspace-Specific Commands

| Workspace | Command | Description |
|---|---|---|
| `frontend/` | `npm run test:watch` | Runs Vitest in interactive watch mode |
| `frontend/` | `npm run preview` | Previews the production Vite build locally |
| `backend/` | `npm start` | Runs compiled `node dist/server.js` for production |

---

## REST API Surface

Mounted under `/api/v1` (with interactive schemas at `/docs` and JSON spec at `/docs/swagger.json`):

| Prefix | Responsibilities |
|---|---|
| `GET /api/v1/health` | Reports API uptime plus Supabase and Redis connectivity status |
| `/api/v1/categories` | Lists, creates, updates, reorders, and deletes document categories |
| `/api/v1/logs` | Fetches and mutates daily count logs and atomic tap increments |
| `/api/v1/facilities` | Searches and manages verified clinic facility records |
| `/api/v1/tracker` | Manages tracker entries and streams formatted CSV exports |
| `GET /api/logo`, `GET /api/favicon` | Proxies external portal icons with domain, DNS, and private-IP validation |

---

## Security & Compliance

- **Zero-PHI Policy**: Application forms, schemas, and Terms of Service prohibit entering patient Social Security Numbers, clinical charts, or Protected Health Information.
- **Row Level Security (RLS)**: PostgreSQL policies isolate per-user rows while permitting scoped administrative queries and shared clinic directories.
- **Account Killswitch**: Auth middleware checks `profiles.is_disabled` on authenticated API requests and returns `403` for deactivated accounts, paired with a client-side lock screen in `AuthGuard`.
- **SSRF Protection**: Image proxy controllers validate URL protocols, resolve DNS records, and block loopback, link-local, and private RFC1918 IP ranges.
- **Hardened HTTP Headers**: Enforces Content Security Policy (CSP), HSTS, `X-Frame-Options: DENY`, `nosniff`, and a `100kb` JSON body limit.
- **Client-Side Vault Crypto**: Encrypts stored vault secrets in browser memory using Web Crypto `AES-GCM` before database persistence.
- **Immutable Audit Trail**: Records administrative role changes, user lifecycle actions, and workspace updates in `audit_logs`.

---

## Testing & CI/CD

Run the complete verification pipeline locally:

```bash
npm run typecheck
npm test
npm run build
```

- **Frontend (`24` Vitest suites · `161` tests)**: Covers counter state hydration, leave/off-day logic, overtime page workflows and filters, Web Crypto credential encryption, user deactivation flows, facility normalization, tracker helpers/exports, theme variants, HRMS reminders, auto-updater checks, query persistence, and session cleanup.
- **Backend (`4` Node test suites)**: Verifies server boot and `/health` probes, unauthenticated `401` enforcement and parameterized query safety, tracker CSV export formatting, and atomic tap increment guards.
- **GitHub Actions (`.github/workflows/ci-cd.yml`)**: Runs parallel typechecking, backend build + tests, frontend Vitest + production Vite build, and artifact verification on every push and pull request targeting `main`.

---

## License

MIT License.
