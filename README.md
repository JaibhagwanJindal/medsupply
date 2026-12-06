# Project MedSupply

**Predict · Plan · Prevent** — An AI-powered medicine supply intelligence platform that helps healthcare facilities anticipate essential medicine shortages, track FEFO expiry exposure, identify transferable surplus inventory, and coordinate replenishment before stockouts occur.

> **Simulated Demonstration Data Disclaimer:** All facility records, inventory balances, batch expiry dates, consumption histories, transfer approvals, and procurement actions in this application are simulated demonstration data. They do not represent live hospital inventory, real patient records, or clinical medical guidance.

---

## Problem Statement

**The Last-Mile Healthcare Crisis — Preventing Essential Medicine Stockouts Before They Happen.**

Healthcare clinics and district hospitals frequently suffer simultaneous stockouts of life-saving medicines at one site while nearby facilities hold surplus or expiring batches. Without deterministic visibility into net usable stock, reserved quantities, batch expiry dates, and lead-time demand, supply teams react too late—resulting in avoidable stockouts and medicine wastage.

## Solution

Project MedSupply combines a **deterministic supply-chain calculation engine** with **grounded Google Gemini explanations**:

1. **Predicts stockouts** using net available stock (`usable - reserved`), historical daily consumption, confirmed incoming orders, and configurable risk thresholds (`Critical ≤3d`, `High ≤7d`, `Moderate ≤14d`, `Healthy >14d`).
2. **Tracks batch-level expiry with FEFO logic** (First Expiry, First Out), quarantining expired batches and estimating actual unused wastage rather than treating every expiring batch as total waste.
3. **Recommends constraint-checked redistribution** verifying donor safety stock, donor post-transfer buffer, recipient demand, storage capacity, transit lead time vs. stockout deadline, and batch expiry compatibility.
4. **Plans procurement** using lead-time demand, 14-day planning horizon, safety stock, confirmed incoming orders, and supplier minimum order quantities (MOQ).
5. **Explains decisions with Gemini AI** (`@google/genai`), strictly grounded in computed snapshot facts with automatic deterministic fallback when no API key is configured or an AI call fails.

## Key Features

- **Command Dashboard:** 5 KPI cards, Predictive Stockout Forecast bar chart, Facility Inventory Overview, FEFO Expiry summary, Smart Redistribution preview, Expected Supply Impact, and the AI Decision Centre.
- **Inventory & Forecast:** Searchable, filterable, sortable medicine matrix with interactive 7/14/30-day depletion trajectory charts and FEFO batch breakdowns.
- **Smart Redistribution:** Ranked inter-facility transfer proposals with full constraint verification badges and simulated Approve/Reject actions persisted in `localStorage`.
- **Procurement Intelligence:** Prioritized replenishment schedule with MOQ handling, order deadline dates, cost estimates, and simulated Accept/Dismiss actions.
- **Scenario Simulator & What-If Controls:** Switch between *Normal Supply*, *Sudden Demand Surge (+50%)*, and *Delayed Supplier Delivery (+6d)* or adjust demand multipliers and supplier lead times interactively.
- **Reports & CSV Export:** One-click CSV downloads for Stockout Risk, Expiry & Wastage, Redistribution Opportunities, Procurement Requirements, and Facility Summary.

## Architecture

```text
src/
├── app/
│   ├── api/
│   │   ├── ai/analyze/route.ts      # Grounded Gemini explanation endpoint (Zod + rate limit + size cap)
│   │   ├── dashboard/route.ts       # Command dashboard snapshot API
│   │   ├── forecast/route.ts        # 7/14/30-day depletion forecasts API
│   │   ├── inventory/route.ts       # Inventory & expiry intelligence API
│   │   ├── procurement/route.ts     # Procurement recommendations API
│   │   └── redistribution/route.ts  # Constraint-checked redistribution API
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                     # SSR entry computing baseline snapshot
├── components/
│   ├── dashboard/                   # CommandDashboard & AiDecisionCard
│   ├── inventory/                   # InventoryForecastSection
│   ├── layout/                      # HeaderBar & scenario simulator controls
│   ├── procurement/                 # ProcurementSection
│   ├── redistribution/              # RedistributionSection
│   ├── reports/                     # ReportsSection & CSV exports
│   ├── shared/                      # KpiCard, RiskBadge, PriorityBadge
│   └── MedSupplyShell.tsx           # Client state & localStorage persistence
├── lib/
│   ├── calculations/                # Deterministic stockout, expiry, redistribution, procurement engines
│   ├── data/                        # Centralized typed simulated dataset & scenarios
│   ├── services/                    # supplyEngine, gemini, rateLimit, apiHelpers
│   ├── utils/                       # UTC date utilities
│   └── validation/                  # Zod schemas
└── types/                           # Strict TypeScript domain models
```

## Technology Stack

- **Framework:** Next.js App Router (TypeScript strict mode)
- **Styling & Icons:** Tailwind CSS, Lucide React
- **Charts:** Recharts
- **Validation:** Zod
- **AI Integration:** Google Gemini API (`@google/genai`, server-side only)
- **Testing & Accessibility:** Vitest, React Testing Library, jsdom, `@vitest/coverage-v8`, `axe-core`
- **Deployment:** Vercel

## Screenshots

- *Command Dashboard:* Dark navy executive view with 5 real-time KPIs, Predictive Stockout Forecast, Facility Inventory Overview, and AI Decision Centre.
- *Inventory & Forecast:* Searchable medicine table, 7/14/30-day depletion chart, and FEFO batch cards.
- *Smart Redistribution:* Inter-facility transfer proposals with constraint check badges and simulated approval workflow.

## Local Installation

```bash
git clone https://github.com/JaibhagwanJindal/medsupply-jaibhagwan.git
cd medsupply-jaibhagwan
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment Variable Setup

Copy `.env.example` to `.env.local` and optionally configure your server-side Gemini API key:

```env
GEMINI_API_KEY=your_google_gemini_api_key_here
GEMINI_MODEL=gemini-3-flash-preview
```

> If `GEMINI_API_KEY` is omitted, the application remains 100% functional and transparently uses deterministic fallback explanations. Never commit `.env.local` or expose `GEMINI_API_KEY` to client code.

## Testing & Verification

```bash
npm run typecheck
npm run lint
npm test -- --run
npm run test:coverage
npm run build
```

## Deployment (Vercel)

1. Import `https://github.com/JaibhagwanJindal/medsupply-jaibhagwan` at [vercel.com/new](https://vercel.com/new).
2. Add environment variables in Vercel Project Settings:
   - `GEMINI_API_KEY` (optional, enables live Gemini explanations)
   - `GEMINI_MODEL` (`gemini-3-flash-preview`)
3. Deploy from `main`.
