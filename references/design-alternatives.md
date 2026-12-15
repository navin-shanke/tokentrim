# Day 1 UI/UX Design Alternatives & Hybrid Architecture

## Research Sources Consulted (2026-12-15)
1. **Modern SaaS Pricing Calculators (2025–2026):** Live canvas feedback, segmented hybrid inputs, progressive disclosure, transparent itemized breakdowns.
2. **LLM API Cost Calculator UX:** Plain-English use-case templates before raw token counts, sticky summary card, explicit token/word helpers, honest threshold hints.
3. **Anti-Generic Dev-Tool Aesthetic (PostHog / Dub.co / Stripe Press / Swiss Grid):** Warm paper canvas (`#FDFDF8`), subtle sage-linen surfaces (`#EEEFE9`), `1px` architectural hairlines (`#D1D3CB`), monospace telemetry (`JetBrains Mono`), numbered sections (`01 / ...`), and a single high-contrast industrial accent (`#D9480F`) instead of generic AI `slate-50` + `teal-700` + `rounded-xl` cards.

---

## Alternatives Evaluated

### Option A: Dark Terminal Utility (Vercel / Linear Style)
- **Pros:** Familiar to infra engineers.
- **Cons:** Generic dark-mode AI look; lower daylight readability for multi-line cost tables; muted-gray contrast risks in Lighthouse.

### Option B: Standard Light SaaS (`slate-50` + `teal-700` + `rounded-xl`)
- **Pros:** Clean, high contrast.
- **Cons:** Looks identical to 80%+ of AI-generated Tailwind apps. Fails the "anti-generic Product Hunt" differentiation test.

### Option C: Dense Bento Dashboard
- **Pros:** Visually busy at first glance.
- **Cons:** Overwhelms cold visitors arriving from a tweet; adds DOM weight hurting mobile LCP.

### Option D: Hybrid "Warm-Paper Swiss Engineering Ledger" (SELECTED)
- **Visual System:** Warm archival paper (`#FDFDF8`), sage-linen secondary (`#EEEFE9`), carbon ink (`#111827`), `1px` sharp hairlines (`#D1D3CB`), `IBM Plex Sans` + `JetBrains Mono`, high-contrast industrial burnt-orange CTA (`#C2410C` / `#9A3412` hover for WCAG AA+ white-text contrast).
- **Hybrid UX Innovations:**
  1. **One-Click Archetype Chips** (`Support Bot · 40k/mo`, `Ticket Tagger · 200k/mo`, `Code Reviewer · 15k/mo`) so cold visitors can test immediately.
  2. **Exposed Section Telemetry** (`01 / WORKLOAD INTAKE`, `02 / TOKEN ANATOMY`, `03 / COST LEDGER`).
  3. **Live Token Anatomy Bar** on the right-hand Ledger panel: visually splits monthly tokens into `Cacheable Prefix` vs `Dynamic Input` vs `Output` in real time using `tabular-nums` (real token math, zero fake dollar numbers).
  4. **Itemized Receipt Ledger** with dashed hairline dividers—instantly screenshot-ready for X/Twitter.
