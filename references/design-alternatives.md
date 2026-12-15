# Day 1 UI/UX Design Alternatives & Button Analysis

## Research Sources Consulted (2026-12-15)
- **Web Research (Modern SaaS Pricing Calculators):** Live canvas feedback, segmented hybrid inputs, progressive disclosure ("calm design"), transparent itemized breakdowns.
- **Web Research (LLM Cost Calculator UX):** Plain-English use-case intake before raw token counts, sticky summary card on desktop, explicit unit/token helpers, side-by-side model comparison, honest threshold hints.
- **Browser Skill Audit:** `obscura` CLI is not installed on local PATH; web research completed via `search_web`.

---

## Three Design Alternatives Evaluated

### Option A: Terminal-First Dark Dev Utility (Vercel / Linear Style)
- **Visuals:** Dark slate (`#09090B`), monospace headers, emerald accents.
- **Pros:** Appeals to infra-focused developers.
- **Cons:** Lower readability for long cost-comparison tables in bright environments; dark-only cards blend into crowded X/Twitter feeds; higher risk of muted-text contrast failures in Lighthouse.

### Option B: Editorial Fintech Calculator (SELECTED)
- **Visuals:** Crisp light canvas (`#F8FAFC`), deep ink (`#0F172A`), trustworthy fintech teal (`#0F766E`), `1px` slate borders (`#E2E8F0`), zero heavy drop shadows.
- **Layout:** Two-column desktop split (`lg:grid-cols-12`):
  - **Left (7 cols):** Mode toggle (`Plain English` | `Manual Form`), workload lines, progressive-disclosure advanced sliders (caching %, 24h batch %).
  - **Right (5 cols):** Sticky live summary & savings preview card. Stacks cleanly on mobile.
- **Why Selected:** Maximizes WCAG AA/AAA contrast (Lighthouse Accessibility >= 90), communicates financial trustworthiness for an API bill tool, and produces crisp, high-contrast screenshots for Product Hunt / X sharing.

### Option C: Multi-Card Bento Dashboard
- **Visuals:** 5–6 equal-weight bento cards with sparklines and tabs.
- **Pros:** Visually dense.
- **Cons:** Overwhelms cold visitors arriving from a tweet before they even enter a workload; adds unnecessary DOM/JS weight hurting mobile LCP.

---

## Button & Interaction Decisions
1. **Mode Switcher (`Plain English (AI)` | `Manual Form`):** Makes the no-AI fallback immediately visible and reversible.
2. **`Try Sample` Pill:** Lets a cold visitor test the tool in 1 click without typing.
3. **`Parse Workload` (Primary on Plain-English tab):** Triggers `/api/intake` (Day 3) and opens the review/edit step *before* cost calculation.
4. **`Calculate Savings` (Primary on Manual/Review):** Runs deterministic cost engine (Day 2) after user confirms workload lines.
5. **`+ Add Workload Line` & `Reset`:** Supports multi-line workloads (chat + nightly batch) and clears `localStorage` cleanly.
