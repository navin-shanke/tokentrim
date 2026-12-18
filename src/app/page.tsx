"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CopyShareButton } from "@/components/CopyShareButton";
import {
  MODELS,
  PROVIDERS,
  ProviderId,
  QualityTier,
  TaskType,
} from "@/lib/pricing";
import { calculateCostReport, WorkloadLineInput } from "@/lib/cost-engine";
import { InferableField, MAX_INTAKE_CHARS } from "@/lib/intake";

type InputMode = "plain" | "manual";

interface UIWorkloadLine extends WorkloadLineInput {
  provider: ProviderId;
  inferredFields?: InferableField[];
}

const STORAGE_KEY = "tokentrim.workload.v2";

const ARCHETYPES: Array<{
  id: string;
  badge: string;
  plainText: string;
  lines: UIWorkloadLine[];
}> = [
  {
    id: "support-plus-batch",
    badge: "Support Bot + Nightly Tagger",
    plainText:
      "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
    lines: [
      {
        id: "arch-1",
        label: "Support chat bot",
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 40000,
        avgInputTokens: 1400,
        avgOutputTokens: 350,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 55,
        alreadyCachedPct: 0,
        batchEligiblePct: 0,
      },
      {
        id: "arch-2",
        label: "Nightly ticket tagger",
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 200000,
        avgInputTokens: 600,
        avgOutputTokens: 60,
        taskType: "classification",
        quality: "cheapest",
        repeatedPrefixPct: 35,
        alreadyCachedPct: 0,
        batchEligiblePct: 100,
      },
    ],
  },
  {
    id: "code-reviewer",
    badge: "PR Code Reviewer · 15k/mo",
    plainText:
      "Automated PR code reviewer on Claude Opus handling 15,000 diffs/month, ~3,000 input tokens with shared repo rules, 500 output tokens.",
    lines: [
      {
        id: "arch-code-1",
        label: "PR diff reviewer",
        provider: "anthropic",
        modelId: "claude-opus-5.5",
        monthlyRequests: 15000,
        avgInputTokens: 3000,
        avgOutputTokens: 500,
        taskType: "code",
        quality: "frontier",
        repeatedPrefixPct: 40,
        alreadyCachedPct: 0,
        batchEligiblePct: 20,
      },
    ],
  },
  {
    id: "agentic-subagents",
    badge: "Agentic Subagents · 165:1 Ratio",
    plainText:
      "Multi-subagent pet project with 1.45B input/cache tokens and 8.8M output tokens/month, ~52% already hitting provider cache.",
    lines: [
      {
        id: "arch-agent-1",
        label: "Subagent context loop",
        provider: "anthropic",
        modelId: "claude-sonnet-5.5",
        monthlyRequests: 120000,
        avgInputTokens: 12000,
        avgOutputTokens: 75,
        taskType: "agentic",
        quality: "frontier",
        repeatedPrefixPct: 75,
        alreadyCachedPct: 52,
        batchEligiblePct: 0,
      },
    ],
  },
];

const DEFAULT_LINES: UIWorkloadLine[] = ARCHETYPES[0].lines;

function sanitizeLine(raw: Partial<UIWorkloadLine>, idx: number): UIWorkloadLine {
  const validModel =
    MODELS.find((m) => m.id === raw.modelId) ?? MODELS[0];
  const repeatedPrefixPct = Math.min(
    95,
    Math.max(0, Number(raw.repeatedPrefixPct) || 0)
  );
  const alreadyCachedPct = Math.min(
    repeatedPrefixPct,
    Math.max(0, Number(raw.alreadyCachedPct) || 0)
  );
  const validTasks: TaskType[] = [
    "chat",
    "classification",
    "summarisation",
    "code",
    "rag",
    "agentic",
  ];
  const validQualities: QualityTier[] = [
    "frontier",
    "good_enough",
    "cheapest",
  ];

  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `line-${idx + 1}`,
    label:
      typeof raw.label === "string" && raw.label.trim()
        ? raw.label
        : `Workload line ${idx + 1}`,
    provider: validModel.provider,
    modelId: validModel.id,
    monthlyRequests: Math.max(0, Number(raw.monthlyRequests) || 0),
    avgInputTokens: Math.max(0, Number(raw.avgInputTokens) || 0),
    avgOutputTokens: Math.max(0, Number(raw.avgOutputTokens) || 0),
    taskType: validTasks.includes(raw.taskType as TaskType)
      ? (raw.taskType as TaskType)
      : "chat",
    quality: validQualities.includes(raw.quality as QualityTier)
      ? (raw.quality as QualityTier)
      : "good_enough",
    repeatedPrefixPct,
    alreadyCachedPct,
    batchEligiblePct: Math.min(
      100,
      Math.max(0, Number(raw.batchEligiblePct) || 0)
    ),
    inferredFields: Array.isArray(raw.inferredFields)
      ? raw.inferredFields
      : undefined,
  };
}

function loadInitialLines(): UIWorkloadLine[] {
  if (typeof window === "undefined") return DEFAULT_LINES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LINES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_LINES;
    return parsed.map((item, idx) =>
      sanitizeLine((item ?? {}) as Partial<UIWorkloadLine>, idx)
    );
  } catch {
    return DEFAULT_LINES;
  }
}

function formatCompact(n: number): string {
  const safe = Number.isFinite(n) ? Math.max(0, n) : 0;
  if (safe >= 1_000_000_000) return `${(safe / 1_000_000_000).toFixed(2)}B`;
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(1)}M`;
  if (safe >= 1_000) return `${(safe / 1_000).toFixed(1)}K`;
  return String(Math.round(safe));
}

function formatUsd(n: number): string {
  const safe = Number.isFinite(n) ? Math.max(0, n) : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: safe < 10 ? 2 : 0,
    maximumFractionDigits: safe < 10 ? 2 : 0,
  }).format(safe);
}

function InferredTag({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 rounded bg-[#FFF7ED] border border-[#C2410C]/40 px-1 py-0.5 font-mono text-[9px] font-semibold text-[#C2410C]">
      INFERRED
    </span>
  );
}

export default function HomePage() {
  const [mode, setMode] = useState<InputMode>("plain");
  const [plainText, setPlainText] = useState("");
  const [lines, setLines] = useState<UIWorkloadLine[]>(DEFAULT_LINES);
  const [hasHydrated, setHasHydrated] = useState(false);
  const [expandedAdvanced, setExpandedAdvanced] = useState<Record<string, boolean>>({});
  const [isParsing, setIsParsing] = useState(false);
  const [pendingReview, setPendingReview] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [leadEmail, setLeadEmail] = useState("");
  const [leadCompany, setLeadCompany] = useState("");
  const [leadRole, setLeadRole] = useState("");
  const [leadSpendBand, setLeadSpendBand] = useState<
    "" | "under_100" | "100_to_1k" | "1k_to_10k" | "over_10k"
  >("");
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [savedReport, setSavedReport] = useState<{
    id: string;
    publicPath: string;
    emailSent: boolean;
  } | null>(null);
  const [leadError, setLeadError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setLines(loadInitialLines());
      setHasHydrated(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  }, [lines, hasHydrated]);

  const report = useMemo(() => calculateCostReport(lines), [lines]);

  const totals = lines.reduce(
    (acc, line) => {
      const reqs = Math.max(0, Number(line.monthlyRequests) || 0);
      const inTok = Math.max(0, Number(line.avgInputTokens) || 0);
      const outTok = Math.max(0, Number(line.avgOutputTokens) || 0);
      const prefixRatio =
        Math.min(95, Math.max(0, line.repeatedPrefixPct)) / 100;

      const totalIn = reqs * inTok;
      const cacheableIn = Math.round(totalIn * prefixRatio);
      const dynamicIn = totalIn - cacheableIn;
      const totalOut = reqs * outTok;

      return {
        requests: acc.requests + reqs,
        cacheableIn: acc.cacheableIn + cacheableIn,
        dynamicIn: acc.dynamicIn + dynamicIn,
        output: acc.output + totalOut,
      };
    },
    { requests: 0, cacheableIn: 0, dynamicIn: 0, output: 0 }
  );

  const totalTokens = totals.cacheableIn + totals.dynamicIn + totals.output;
  const cachePct =
    totalTokens > 0 ? Math.round((totals.cacheableIn / totalTokens) * 100) : 0;
  const dynamicPct =
    totalTokens > 0 ? Math.round((totals.dynamicIn / totalTokens) * 100) : 0;
  const outputPct = Math.max(0, 100 - cachePct - dynamicPct);

  function applyArchetype(archetypeId: string) {
    const found = ARCHETYPES.find((a) => a.id === archetypeId);
    if (!found) return;
    setPlainText(found.plainText);
    setLines(found.lines);
    setPendingReview(false);
    setStatusNote(`Loaded "${found.badge}" into intake and cost ledger.`);
  }

  function updateLine<K extends keyof UIWorkloadLine>(
    id: string,
    key: K,
    value: UIWorkloadLine[K]
  ) {
    setLines((prev) =>
      prev.map((line) => {
        if (line.id !== id) return line;
        const updated: UIWorkloadLine = {
          ...line,
          [key]: value,
          inferredFields: line.inferredFields?.filter((f) => f !== key),
        };
        if (key === "provider") {
          const firstForProvider = MODELS.find((m) => m.provider === value);
          if (firstForProvider) updated.modelId = firstForProvider.id;
        }
        if (
          key === "repeatedPrefixPct" &&
          (updated.alreadyCachedPct ?? 0) > Number(value)
        ) {
          updated.alreadyCachedPct = Number(value);
        }
        return updated;
      })
    );
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        label: `Workload line ${prev.length + 1}`,
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 25000,
        avgInputTokens: 800,
        avgOutputTokens: 200,
        taskType: "classification",
        quality: "cheapest",
        repeatedPrefixPct: 40,
        alreadyCachedPct: 0,
        batchEligiblePct: 75,
      },
    ]);
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function resetAll() {
    setPlainText("");
    setLines(DEFAULT_LINES);
    setPendingReview(false);
    setStatusNote("Ledger reset to default workload.");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  async function handleParseIntake() {
    const trimmed = plainText.trim();
    if (!trimmed) {
      setStatusNote(
        "Type your workload or click one of the archetype chips above."
      );
      return;
    }

    setIsParsing(true);
    setStatusNote("Parsing workload...");

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12_000);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ description: trimmed }),
      });
      const data = (await res.json()) as {
        fallback?: boolean;
        error?: string;
        lines?: UIWorkloadLine[];
      };

      if (!res.ok || data.fallback || !data.lines?.length) {
        setMode("manual");
        setPendingReview(false);
        setStatusNote(
          data.error ??
            "Could not parse with AI. Switched to Manual Ledger so you can edit directly."
        );
        return;
      }

      setLines(data.lines);
      setMode("manual");
      setPendingReview(true);
      setStatusNote(
        `Extracted ${data.lines.length} workload ${data.lines.length === 1 ? "line" : "lines"}. Review any INFERRED fields below, then confirm to calculate savings.`
      );
    } catch {
      setMode("manual");
      setPendingReview(false);
      setStatusNote(
        "Network error reaching AI intake. Switched to Manual Ledger."
      );
    } finally {
      window.clearTimeout(timeoutId);
      setIsParsing(false);
    }
  }

  async function handleSaveReport(e: React.FormEvent) {
    e.preventDefault();
    setLeadError(null);
    setIsSavingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: leadEmail,
          companyName: leadCompany,
          role: leadRole,
          spendBand: leadSpendBand,
          alertOnly: report.savingsTier === "already_efficient",
          lines: lines.map((l) => ({
            id: l.id,
            label: l.label,
            modelId: l.modelId,
            monthlyRequests: l.monthlyRequests,
            avgInputTokens: l.avgInputTokens,
            avgOutputTokens: l.avgOutputTokens,
            taskType: l.taskType,
            quality: l.quality,
            repeatedPrefixPct: l.repeatedPrefixPct,
            alreadyCachedPct: l.alreadyCachedPct ?? 0,
            batchEligiblePct: l.batchEligiblePct,
          })),
        }),
      });
      const data = (await res.json()) as {
        id?: string;
        publicPath?: string;
        emailSent?: boolean;
        error?: string;
      };
      if (!res.ok || !data.id || !data.publicPath) {
        setLeadError(data.error ?? "Could not save report. Check your email.");
        return;
      }
      setSavedReport({
        id: data.id,
        publicPath: data.publicPath,
        emailSent: Boolean(data.emailSent),
      });
    } catch {
      setLeadError("Network error saving report. Please try again.");
    } finally {
      setIsSavingReport(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Engineering Telemetry Bar */}
      <header className="border-b border-[#D1D3CB] bg-[#FDFDF8]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <svg
              aria-hidden="true"
              viewBox="0 0 32 32"
              fill="none"
              className="h-7 w-7 shrink-0"
            >
              <rect width="32" height="32" rx="4" fill="#111827" />
              <path
                d="M5.5 8.5H15.5V11.5H12V23.5H9V11.5H5.5V8.5Z"
                fill="#FDFDF8"
              />
              <path
                d="M16.5 8.5H26.5V11.5H23V23.5H20V11.5H16.5V8.5Z"
                fill="#C2410C"
              />
              <rect x="6" y="25.5" width="20" height="2" fill="#047857" />
            </svg>
            <span className="font-semibold tracking-tight text-[#111827]">
              TokenTrim
            </span>
            <span className="hidden sm:inline font-mono text-xs text-[#6B7280]">
              / METERLINE.LEDGER
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] text-[#374151]">
            <span className="hidden md:inline">MATH: DETERMINISTIC</span>
            <span className="hidden md:inline text-[#D1D3CB]">|</span>
            <span className="hidden sm:inline">6 PROVIDERS · 18 MODELS</span>
            <span className="rounded border border-[#D1D3CB] bg-[#EEEFE9] px-2 py-0.5 text-[#111827] font-medium">
              DAY 4 RESULTS + SHARE
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
        {/* Swiss Editorial Hero */}
        <section className="border-b border-[#D1D3CB] pb-7 mb-8">
          <p className="font-mono text-xs uppercase tracking-widest text-[#C2410C] mb-2">
            00 {"//"} LLM API COST AUDIT
          </p>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#111827] max-w-3xl leading-[1.1]">
            Cut your LLM API bill without guessing.
          </h1>
          <p className="mt-3 text-base text-[#374151] max-w-2xl">
            Describe your production workload in plain English or inspect the
            token ledger below to see model downgrades, caching, batching, and
            Meterline&apos;s 20% committed-capacity savings.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: 01 / WORKLOAD INTAKE */}
          <section
            aria-label="Workload Intake"
            className="lg:col-span-7 rounded border border-[#D1D3CB] bg-white p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#D1D3CB]">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-semibold text-[#6B7280]">
                  01 / INTAKE
                </span>
                <div
                  role="group"
                  aria-label="Input mode"
                  className="inline-flex rounded border border-[#D1D3CB] bg-[#EEEFE9] p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={mode === "plain"}
                    onClick={() => setMode("plain")}
                    className={`rounded-sm px-3 py-1 text-xs font-mono font-medium transition ${
                      mode === "plain"
                        ? "bg-[#111827] text-[#FDFDF8]"
                        : "text-[#374151] hover:text-[#111827]"
                    }`}
                  >
                    Plain English (AI)
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "manual"}
                    onClick={() => setMode("manual")}
                    className={`rounded-sm px-3 py-1 text-xs font-mono font-medium transition ${
                      mode === "manual"
                        ? "bg-[#111827] text-[#FDFDF8]"
                        : "text-[#374151] hover:text-[#111827]"
                    }`}
                  >
                    Manual Ledger
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={resetAll}
                className="font-mono text-xs text-[#6B7280] hover:text-[#111827] underline underline-offset-4"
              >
                reset()
              </button>
            </div>

            {/* One-Click Archetype Chips */}
            <div className="mt-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#6B7280] mb-2">
                Load sample archetype:
              </p>
              <div className="flex flex-wrap gap-2">
                {ARCHETYPES.map((arch) => (
                  <button
                    key={arch.id}
                    type="button"
                    onClick={() => applyArchetype(arch.id)}
                    className="rounded border border-[#D1D3CB] bg-[#EEEFE9] hover:border-[#111827] px-2.5 py-1 text-xs font-mono text-[#111827] transition"
                  >
                    + {arch.badge}
                  </button>
                ))}
              </div>
            </div>

            {statusNote && (
              <div
                role="status"
                className="mt-4 rounded border border-[#D1D3CB] border-l-4 border-l-[#C2410C] bg-[#FDFDF8] px-3.5 py-2.5 text-sm text-[#111827]"
              >
                {statusNote}
              </div>
            )}

            {mode === "plain" ? (
              <div className="mt-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="plain-workload"
                      className="block text-sm font-semibold text-[#111827]"
                    >
                      Describe your LLM traffic in plain English
                    </label>
                    <span className="font-mono text-[11px] text-[#6B7280]">
                      {plainText.length}/{MAX_INTAKE_CHARS}
                    </span>
                  </div>
                  <textarea
                    id="plain-workload"
                    rows={4}
                    maxLength={MAX_INTAKE_CHARS}
                    value={plainText}
                    onChange={(e) => setPlainText(e.target.value)}
                    placeholder={ARCHETYPES[0].plainText}
                    className="w-full rounded border border-[#D1D3CB] bg-[#FDFDF8] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#6B7280] focus:border-[#111827] focus:outline-none"
                  />
                  <p className="mt-1.5 font-mono text-[11px] text-[#6B7280]">
                    AI parses text into structured lines for your review before
                    deterministic cost calculation runs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isParsing}
                    onClick={handleParseIntake}
                    className="rounded bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white transition focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                  >
                    {isParsing ? "Parsing..." : "Parse Workload →"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("manual")}
                    className="rounded border border-[#D1D3CB] bg-[#FDFDF8] hover:border-[#111827] px-4 py-2.5 text-sm font-medium text-[#111827]"
                  >
                    Edit Ledger Directly
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {pendingReview && (
                  <div className="rounded border border-[#C2410C] bg-[#FFF7ED] p-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#9A3412]">
                      <strong>Review Extracted Fields:</strong> Values marked{" "}
                      <span className="rounded bg-white border border-[#C2410C]/40 px-1 py-0.5 font-mono text-[10px] font-semibold">
                        INFERRED
                      </span>{" "}
                      were estimated by AI. Edit anything, then confirm to run
                      cost math.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingReview(false);
                        setStatusNote(
                          "Workload confirmed. Deterministic savings calculated."
                        );
                      }}
                      className="rounded bg-[#C2410C] hover:bg-[#9A3412] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Confirm &amp; Calculate Savings &rarr;
                    </button>
                  </div>
                )}
                {lines.map((line, index) => {
                  const providerModels = MODELS.filter(
                    (m) => m.provider === line.provider
                  );
                  const lineResult = pendingReview ? undefined : report.lines[index];
                  const inferred = new Set(line.inferredFields ?? []);

                  return (
                    <div
                      key={line.id}
                      className="rounded border border-[#D1D3CB] bg-[#FDFDF8] p-4 space-y-4"
                    >
                      <div className="flex items-center justify-between border-b border-dashed border-[#D1D3CB] pb-2">
                        <span className="font-mono text-xs font-semibold text-[#111827]">
                          LINE_0{index + 1} {"//"} {line.label || "Untitled"}
                        </span>
                        <div className="flex items-center gap-3">
                          {lineResult && (
                            <span className="font-mono text-xs font-semibold text-[#047857]">
                              {formatUsd(lineResult.currentMonthlyCost)} &rarr;{" "}
                              {formatUsd(lineResult.optimizedMonthlyCost)}/mo
                            </span>
                          )}
                          {lines.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeLine(line.id)}
                              className="font-mono text-xs text-[#B91C1C] hover:underline"
                            >
                              remove
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label
                            htmlFor={`${line.id}-label`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Workload Name
                          </label>
                          <input
                            id={`${line.id}-label`}
                            type="text"
                            value={line.label}
                            onChange={(e) =>
                              updateLine(line.id, "label", e.target.value)
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`${line.id}-provider`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Current Provider
                          </label>
                          <select
                            id={`${line.id}-provider`}
                            value={line.provider}
                            onChange={(e) =>
                              updateLine(
                                line.id,
                                "provider",
                                e.target.value as ProviderId
                              )
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                          >
                            {PROVIDERS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`${line.id}-model`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Current Model
                            <InferredTag show={inferred.has("modelId")} />
                          </label>
                          <select
                            id={`${line.id}-model`}
                            value={line.modelId}
                            onChange={(e) =>
                              updateLine(line.id, "modelId", e.target.value)
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                          >
                            {providerModels.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} (${m.inputPer1M}/${m.outputPer1M})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`${line.id}-requests`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Requests / Month
                            <InferredTag show={inferred.has("monthlyRequests")} />
                          </label>
                          <input
                            id={`${line.id}-requests`}
                            type="number"
                            min={1}
                            value={line.monthlyRequests}
                            onChange={(e) =>
                              updateLine(
                                line.id,
                                "monthlyRequests",
                                Number(e.target.value)
                              )
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#111827]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`${line.id}-in`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Avg Input Tokens (~{Math.round((line.avgInputTokens || 0) * 0.75)} words)
                            <InferredTag show={inferred.has("avgInputTokens")} />
                          </label>
                          <input
                            id={`${line.id}-in`}
                            type="number"
                            min={1}
                            value={line.avgInputTokens}
                            onChange={(e) =>
                              updateLine(
                                line.id,
                                "avgInputTokens",
                                Number(e.target.value)
                              )
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#111827]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`${line.id}-out`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Avg Output Tokens (~{Math.round((line.avgOutputTokens || 0) * 0.75)} words)
                            <InferredTag show={inferred.has("avgOutputTokens")} />
                          </label>
                          <input
                            id={`${line.id}-out`}
                            type="number"
                            min={1}
                            value={line.avgOutputTokens}
                            onChange={(e) =>
                              updateLine(
                                line.id,
                                "avgOutputTokens",
                                Number(e.target.value)
                              )
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#111827]"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`${line.id}-task`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Task Type
                            <InferredTag show={inferred.has("taskType")} />
                          </label>
                          <select
                            id={`${line.id}-task`}
                            value={line.taskType}
                            onChange={(e) =>
                              updateLine(
                                line.id,
                                "taskType",
                                e.target.value as TaskType
                              )
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                          >
                            <option value="chat">Chat</option>
                            <option value="classification">
                              Classification / Extraction
                            </option>
                            <option value="summarisation">Summarisation</option>
                            <option value="code">Code Generation</option>
                            <option value="rag">RAG / Q&amp;A</option>
                            <option value="agentic">
                              Agentic / Multi-step
                            </option>
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`${line.id}-quality`}
                            className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                          >
                            Quality Floor
                            <InferredTag show={inferred.has("quality")} />
                          </label>
                          <select
                            id={`${line.id}-quality`}
                            value={line.quality}
                            onChange={(e) =>
                              updateLine(
                                line.id,
                                "quality",
                                e.target.value as QualityTier
                              )
                            }
                            className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                          >
                            <option value="frontier">Must stay frontier</option>
                            <option value="good_enough">
                              Good enough is fine
                            </option>
                            <option value="cheapest">
                              Cheapest that works
                            </option>
                          </select>
                        </div>

                        <div className="sm:col-span-2 border-t border-dashed border-[#D1D3CB] pt-3">
                          <button
                            type="button"
                            aria-expanded={Boolean(expandedAdvanced[line.id])}
                            onClick={() =>
                              setExpandedAdvanced((prev) => ({
                                ...prev,
                                [line.id]: !prev[line.id],
                              }))
                            }
                            className="flex w-full items-center justify-between text-left font-mono text-xs text-[#111827] hover:text-[#C2410C]"
                          >
                            <span>
                              {expandedAdvanced[line.id] ? "▾" : "▸"} Advanced:
                              Caching &amp; 24h Batching
                            </span>
                            <span className="text-[#6B7280]">
                              {line.repeatedPrefixPct}% prefix ·{" "}
                              {line.alreadyCachedPct ?? 0}% cached ·{" "}
                              {line.batchEligiblePct}% batch
                            </span>
                          </button>

                          {expandedAdvanced[line.id] && (
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded border border-[#D1D3CB] bg-white p-3">
                              <div>
                                <label
                                  htmlFor={`${line.id}-prefix`}
                                  className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                                >
                                  Repeated Prefix: {line.repeatedPrefixPct}%
                                </label>
                                <input
                                  id={`${line.id}-prefix`}
                                  type="range"
                                  min={0}
                                  max={95}
                                  value={line.repeatedPrefixPct}
                                  onChange={(e) =>
                                    updateLine(
                                      line.id,
                                      "repeatedPrefixPct",
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-full accent-[#C2410C]"
                                />
                                <p className="mt-1 text-[11px] text-[#6B7280]">
                                  Same system prompt or instructions sent on
                                  every request.
                                </p>
                              </div>

                              <div>
                                <label
                                  htmlFor={`${line.id}-cached`}
                                  className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                                >
                                  Already Cached: {line.alreadyCachedPct ?? 0}%
                                </label>
                                <input
                                  id={`${line.id}-cached`}
                                  type="range"
                                  min={0}
                                  max={line.repeatedPrefixPct}
                                  value={line.alreadyCachedPct ?? 0}
                                  onChange={(e) =>
                                    updateLine(
                                      line.id,
                                      "alreadyCachedPct",
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-full accent-[#047857]"
                                />
                                <p className="mt-1 text-[11px] text-[#6B7280]">
                                  Share already getting a cache discount from
                                  your provider.
                                </p>
                              </div>

                              <div className="sm:col-span-2">
                                <label
                                  htmlFor={`${line.id}-batch`}
                                  className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                                >
                                  Can Wait 24h (Batch Eligible):{" "}
                                  {line.batchEligiblePct}%
                                </label>
                                <input
                                  id={`${line.id}-batch`}
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={line.batchEligiblePct}
                                  onChange={(e) =>
                                    updateLine(
                                      line.id,
                                      "batchEligiblePct",
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-full accent-[#111827]"
                                />
                                <p className="mt-1 text-[11px] text-[#6B7280]">
                                  Offline/nightly jobs that don&apos;t need an
                                  instant reply (~50% cheaper).
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {lineResult && (
                        <p className="border-t border-dashed border-[#D1D3CB] pt-2.5 text-xs text-[#374151]">
                          <strong className="text-[#111827]">
                            Recommendation:
                          </strong>{" "}
                          {lineResult.reason}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={addLine}
                    className="rounded border border-[#D1D3CB] bg-[#EEEFE9] hover:border-[#111827] px-3.5 py-2 text-xs font-mono font-medium text-[#111827]"
                  >
                    + ADD_LINE
                  </button>
                  <span className="font-mono text-xs text-[#047857]">
                    LIVE LEDGER UPDATED AUTOMATICALLY
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Right Column: 02 / TOKEN ANATOMY & 03 / COST LEDGER */}
          <aside
            aria-label="Token Anatomy and Cost Ledger"
            className="lg:col-span-5 lg:sticky lg:top-6 rounded border border-[#D1D3CB] bg-[#EEEFE9] p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between border-b border-dashed border-[#D1D3CB] pb-3">
              <span className="font-mono text-xs font-semibold text-[#111827]">
                02 / COST &amp; TOKEN LEDGER
              </span>
              <span className="font-mono text-xs tabular-nums text-[#374151]">
                {lines.length} {lines.length === 1 ? "LINE" : "LINES"} ·{" "}
                {formatCompact(totalTokens)} TOK
              </span>
            </div>

            {/* Headline Spend & Savings */}
            {pendingReview ? (
              <div className="rounded border border-[#C2410C] bg-[#FFF7ED] p-4 text-xs text-[#9A3412]">
                <strong>Awaiting Review:</strong> Confirm or edit the extracted
                fields on the left to calculate exact monthly and annual
                savings.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded border border-[#D1D3CB] bg-[#FDFDF8] p-3">
                    <p className="font-mono text-[10px] uppercase text-[#6B7280]">
                      Current Monthly
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#111827]">
                      {formatUsd(report.currentMonthlySpend)}
                    </p>
                  </div>
                  <div className="rounded border border-[#047857] bg-[#FDFDF8] p-3">
                    <p className="font-mono text-[10px] uppercase text-[#047857]">
                      Optimized Monthly
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#047857]">
                      {formatUsd(report.optimizedMonthlySpend)}
                    </p>
                  </div>
                </div>

                <div className="rounded border border-[#D1D3CB] bg-white p-3.5 flex items-center justify-between">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-[#6B7280]">
                      Annual Savings
                    </p>
                    <p className="font-mono text-xl font-bold tabular-nums text-[#C2410C]">
                      {formatUsd(report.annualSavings)}/yr
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#047857]">
                    -{formatUsd(report.monthlySavings)}/mo
                  </span>
                </div>
              </>
            )}

            {/* Proportional Token Anatomy Bar */}
            <div className="space-y-2">
              <div
                aria-label="Token composition bar"
                className="flex h-3 w-full overflow-hidden rounded-sm border border-[#111827] bg-[#FDFDF8]"
              >
                <div
                  style={{ width: `${cachePct}%` }}
                  className="bg-[#047857]"
                  title={`Cacheable prefix: ${cachePct}%`}
                />
                <div
                  style={{ width: `${dynamicPct}%` }}
                  className="bg-[#111827]"
                  title={`Dynamic input: ${dynamicPct}%`}
                />
                <div
                  style={{ width: `${outputPct}%` }}
                  className="bg-[#C2410C]"
                  title={`Output tokens: ${outputPct}%`}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#374151]">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 bg-[#047857]" />
                  Cacheable {cachePct}%
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 bg-[#111827]" />
                  Dynamic {dynamicPct}%
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 bg-[#C2410C]" />
                  Output {outputPct}%
                </span>
              </div>
            </div>

            {/* 03 / COST LEDGER (Sequential Lever Pipeline) */}
            <div className="border-t border-dashed border-[#D1D3CB] pt-4 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-semibold text-[#111827]">
                  03 / LEVER PIPELINE
                </span>
                <span className="font-mono text-[10px] text-[#6B7280]">
                  NO DOUBLE-COUNTING
                </span>
              </div>

              <div className="font-mono text-xs space-y-2.5">
                {[
                  { label: "01. Model Downgrade", val: report.leverTotals.downgrade, accent: false },
                  { label: "02. Prompt Caching", val: report.leverTotals.caching, accent: false },
                  { label: "03. 24h Batch Pricing", val: report.leverTotals.batch, accent: false },
                  { label: "04. Smart Routing (40%)", val: report.leverTotals.routing, accent: false },
                  { label: "05. Meterline Committed (-20%)", val: report.leverTotals.meterline, accent: true },
                ].map((lever) => {
                  const maxVal = Math.max(
                    1,
                    report.leverTotals.downgrade,
                    report.leverTotals.caching,
                    report.leverTotals.batch,
                    report.leverTotals.routing,
                    report.leverTotals.meterline
                  );
                  const barPct = Math.round((lever.val / maxVal) * 100);
                  return (
                    <div key={lever.label} className="space-y-1">
                      <div
                        className={`flex justify-between ${
                          lever.accent
                            ? "font-semibold text-[#047857]"
                            : "text-[#374151]"
                        }`}
                      >
                        <span>{lever.label}</span>
                        <span className="tabular-nums font-semibold text-[#111827]">
                          -{formatUsd(lever.val)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-sm bg-[#FDFDF8] border border-[#D1D3CB] overflow-hidden">
                        <div
                          style={{ width: `${barPct}%` }}
                          className={`h-full ${
                            lever.accent ? "bg-[#047857]" : "bg-[#C2410C]"
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {report.savingsTier === "high_savings" && (
              <div className="rounded border border-[#C2410C] bg-[#FFF7ED] p-3 text-xs text-[#9A3412]">
                <strong>High-Savings Workload (&ge;$1,000/mo):</strong> Save
                your report below to book a Meterline committed-capacity review
                and capture the extra 20% discount.
              </div>
            )}
            {report.savingsTier === "already_efficient" && (
              <div className="rounded border border-[#D1D3CB] bg-[#FDFDF8] p-3 text-xs text-[#374151]">
                <strong>Already Efficient (&lt;$50/mo savings):</strong> Your
                stack is already lean—we won&apos;t invent fake savings. Sign up
                below for price-drop alerts.
              </div>
            )}
          </aside>
        </div>

        {/* 04 / TOP 3 MODEL COMPARISON & SAVE / SHARE REPORT */}
        {!pendingReview && (
          <section
            aria-label="Top model options and report sharing"
            className="mt-10 border-t border-[#D1D3CB] pt-7 space-y-8"
          >
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[#6B7280] mb-4">
                04 {"//"} TOP 3 MODEL OPTIONS PER WORKLOAD LINE
              </p>
              <div className="space-y-4">
                {report.lines.map((lineRes, i) => (
                  <div
                    key={lineRes.id}
                    className="rounded border border-[#D1D3CB] bg-white p-4 sm:p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#D1D3CB] pb-2">
                      <span className="font-mono text-xs font-semibold text-[#111827]">
                        LINE_0{i + 1} {"//"} {lineRes.label}
                      </span>
                      <span className="font-mono text-xs text-[#047857] font-semibold">
                        Best match: {lineRes.recommendedModel.name}
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-[#D1D3CB] font-mono text-[#6B7280]">
                            <th className="py-2 pr-3">Model</th>
                            <th className="py-2 pr-3">Provider</th>
                            <th className="py-2 pr-3">Quality Tier</th>
                            <th className="py-2 pr-3">Est. Monthly</th>
                            <th className="py-2">Trade-off</th>
                          </tr>
                        </thead>
                        <tbody>
                          {lineRes.topThreeOptions.map((opt) => (
                            <tr
                              key={opt.modelId}
                              className="border-b border-dashed border-[#D1D3CB]"
                            >
                              <td className="py-2 pr-3 font-semibold text-[#111827]">
                                {opt.name}
                              </td>
                              <td className="py-2 pr-3 text-[#374151]">
                                {opt.providerName}
                              </td>
                              <td className="py-2 pr-3 font-mono text-[#374151]">
                                {opt.qualityTier}
                              </td>
                              <td className="py-2 pr-3 font-mono font-semibold tabular-nums text-[#111827]">
                                {formatUsd(opt.monthlyCost)}
                              </td>
                              <td className="py-2 text-[#4B5563]">
                                {opt.tradeOff}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Lead Capture & Shareable Report URL (asked AFTER results) */}
            <div className="rounded border border-[#D1D3CB] bg-[#EEEFE9] p-5 sm:p-6">
              <div className="max-w-2xl space-y-2 mb-4">
                <p className="font-mono text-xs uppercase tracking-widest text-[#C2410C]">
                  05 {"//"} SAVE &amp; SHARE REPORT
                </p>
                <h2 className="text-xl font-bold text-[#111827]">
                  {report.savingsTier === "high_savings"
                    ? "Lock in your savings & get a shareable audit link"
                    : report.savingsTier === "already_efficient"
                      ? "Tell me when prices drop for my stack"
                      : "Email this audit & generate a public share link"}
                </h2>
                <p className="text-xs text-[#374151]">
                  Public share links strip your email and company name
                  automatically—only models, volumes, and savings are shown.
                </p>
              </div>

              {savedReport ? (
                <div className="rounded border border-[#047857] bg-white p-4 space-y-3">
                  <p className="text-sm font-semibold text-[#047857]">
                    Report saved!{" "}
                    {savedReport.emailSent
                      ? "Check your inbox for the link."
                      : "(Email delivery activates once Resend key is added.)"}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href={savedReport.publicPath}
                      className="rounded bg-[#C2410C] hover:bg-[#9A3412] px-4 py-2 text-xs font-semibold text-white"
                    >
                      Open Public Report &rarr;
                    </Link>
                    <CopyShareButton urlPath={savedReport.publicPath} />
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveReport}
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label
                      htmlFor="lead-email"
                      className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                    >
                      Work Email *
                    </label>
                    <input
                      id="lead-email"
                      type="email"
                      required
                      value={leadEmail}
                      onChange={(e) => setLeadEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-2 text-sm text-[#111827]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-company"
                      className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                    >
                      Company (Optional)
                    </label>
                    <input
                      id="lead-company"
                      type="text"
                      value={leadCompany}
                      onChange={(e) => setLeadCompany(e.target.value)}
                      placeholder="Acme AI"
                      className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-2 text-sm text-[#111827]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-role"
                      className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                    >
                      Role (Optional)
                    </label>
                    <input
                      id="lead-role"
                      type="text"
                      value={leadRole}
                      onChange={(e) => setLeadRole(e.target.value)}
                      placeholder="Founder / Eng Lead"
                      className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-2 text-sm text-[#111827]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lead-spend"
                      className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                    >
                      Monthly Spend Band
                    </label>
                    <select
                      id="lead-spend"
                      value={leadSpendBand}
                      onChange={(e) =>
                        setLeadSpendBand(
                          e.target.value as
                            | ""
                            | "under_100"
                            | "100_to_1k"
                            | "1k_to_10k"
                            | "over_10k"
                        )
                      }
                      className="w-full rounded border border-[#D1D3CB] bg-white px-3 py-2 text-sm text-[#111827]"
                    >
                      <option value="">Select band...</option>
                      <option value="under_100">&lt; $100 / mo</option>
                      <option value="100_to_1k">$100 – $1,000 / mo</option>
                      <option value="1k_to_10k">$1,000 – $10,000 / mo</option>
                      <option value="over_10k">$10,000+ / mo</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={isSavingReport}
                      className="rounded bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-60 px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      {isSavingReport
                        ? "Generating Report..."
                        : report.savingsTier === "high_savings"
                          ? "Save Report & Book Meterline Call →"
                          : report.savingsTier === "already_efficient"
                            ? "Notify Me on Price Drops →"
                            : "Save & Generate Share Link →"}
                    </button>
                    {leadError && (
                      <span className="text-xs font-medium text-[#B91C1C]">
                        {leadError}
                      </span>
                    )}
                  </div>
                </form>
              )}
            </div>
          </section>
        )}

        {/* 06 / QUICK GUIDE TO EVERY OPTION */}
        <section
          aria-label="What each option means"
          className="mt-10 border-t border-[#D1D3CB] pt-7"
        >
          <p className="font-mono text-xs uppercase tracking-widest text-[#6B7280] mb-4">
            06 {"//"} WHAT EACH OPTION MEANS
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
            <div className="rounded border border-[#D1D3CB] bg-white p-4">
              <h3 className="font-mono text-xs font-semibold text-[#111827]">
                Task Type &amp; Quality Floor
              </h3>
              <p className="mt-1.5 text-xs text-[#374151] leading-relaxed">
                Simple tagging or extraction works fine on small models; complex
                coding or agentic loops can stay on frontier models.
              </p>
            </div>
            <div className="rounded border border-[#D1D3CB] bg-white p-4">
              <h3 className="font-mono text-xs font-semibold text-[#111827]">
                Repeated Prefix (Prompt Caching)
              </h3>
              <p className="mt-1.5 text-xs text-[#374151] leading-relaxed">
                The % of your prompt (system instructions, rules, or docs) that
                stays identical across requests—providers bill cache reads up to
                90% cheaper.
              </p>
            </div>
            <div className="rounded border border-[#D1D3CB] bg-white p-4">
              <h3 className="font-mono text-xs font-semibold text-[#111827]">
                Already Cached %
              </h3>
              <p className="mt-1.5 text-xs text-[#374151] leading-relaxed">
                If your provider already gives you automatic cache hits, enter
                that % so TokenTrim doesn&apos;t double-count savings you
                already get.
              </p>
            </div>
            <div className="rounded border border-[#D1D3CB] bg-white p-4">
              <h3 className="font-mono text-xs font-semibold text-[#111827]">
                Can Wait 24h (Batch Pricing)
              </h3>
              <p className="mt-1.5 text-xs text-[#374151] leading-relaxed">
                Share of traffic (nightly summaries, bulk tagging, evals) that
                can run asynchronously within 24 hours for a flat ~50% discount.
              </p>
            </div>
            <div className="rounded border border-[#D1D3CB] bg-white p-4">
              <h3 className="font-mono text-xs font-semibold text-[#111827]">
                Smart Routing (40% Split)
              </h3>
              <p className="mt-1.5 text-xs text-[#374151] leading-relaxed">
                Sends 40% of real-time context reading and ops steps to a small
                model while keeping critical reasoning on your main model.
              </p>
            </div>
            <div className="rounded border border-[#D1D3CB] bg-[#EEEFE9] p-4">
              <h3 className="font-mono text-xs font-semibold text-[#047857]">
                Meterline Committed (-20%)
              </h3>
              <p className="mt-1.5 text-xs text-[#374151] leading-relaxed">
                Estimated extra 20% discount off remaining list spend via
                Meterline&apos;s committed-use API capacity.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#D1D3CB] bg-[#FDFDF8] py-4">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#6B7280]">
          <span>TOKENTRIM {"//"} BUILT FOR METERLINE</span>
          <span>PERSISTENCE: LOCALSTORAGE · DETERMINISTIC ENGINE LIVE</span>
        </div>
      </footer>
    </div>
  );
}
