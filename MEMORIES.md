# MEMORIES.md — Project Context & Environment Audit

## Project Identity
- **App Name:** TokenTrim (by Meterline, fictional company)
- **Goal:** Free LLM API bill calculator & optimizer + lead-gen asset for Meterline.
- **Deadline:** 21 Dec 2026, 11:59 PM IST (6-day build starting 15 Dec 2026).

## Local Environment & Tooling Audit (Checked 2026-12-15)
- **Runtime:** Node `v24.19.0`, npm `11.11.0`, Git `2.52.0.windows.1`
- **Active Coding Rules / Skills:**
  - `ponytail` plugin (`AGENTS.md` active): lazy senior dev mode, minimal complete diffs, self-checks on non-trivial logic.
  - `rtk` CLI: **not installed** on PATH (checked `Get-Command rtk`).
  - Available subagents: `research`, `browser`, `image-generator`, `self`.
  - Available MCP servers: `StitchMCP` (UI screen generation/design systems, lazy-loaded).
- **Available External Accounts (User-confirmed):**
  - GitHub, Vercel, Supabase, Gemini API (free tier), Groq API (free tier).
  - Transactional email: Resend (free tier, to be connected on Day 4).
- **StitchMCP Design System (Created 2026-12-15):**
  - Project ID: `3207933664268374427` (`TokenTrim - Meterline LLM Cost Ledger`)
  - Design System ID: `assets/1a5043627ce2422bae35fa0acebfc751` (`Archival Engineering Ledger`)
  - Desktop Screen ID: `b153e1415a5d488b82af94dc1d8aa841`
  - Reuse this design system on Days 2–6 for Results, Mobile, and OG screens.

## Non-Negotiable Constraints
- Commits on **>= 5 distinct calendar days** + **6 daily entries** in `BUILD_LOG.md`.
- **3 real 10–15 min customer conversations** in `CUSTOMER_CONVERSATIONS.md` (never fabricated).
- **>= 6 LLM providers** (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, hosted open-weight e.g. Groq/Llama) with flagship, mid-tier, and smallest models each.
