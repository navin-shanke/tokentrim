"use client";

import { useEffect, useState } from "react";

type InputMode = "plain" | "manual";
type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code"
  | "rag"
  | "agentic";
type QualityTier = "frontier" | "good_enough" | "cheapest";

interface WorkloadLine {
  id: string;
  label: string;
  provider: string;
  model: string;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityTier;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
}

const STORAGE_KEY = "tokentrim.workload.v1";

const PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google (Gemini)",
  "Mistral",
  "DeepSeek",
  "Groq (Llama)",
];

const ARCHETYPES: Array<{
  id: string;
  badge: string;
  plainText: string;
  lines: WorkloadLine[];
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
        provider: "OpenAI",
        model: "GPT-4o (placeholder)",
        monthlyRequests: 40000,
        avgInputTokens: 1400,
        avgOutputTokens: 350,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 55,
        batchEligiblePct: 0,
      },
      {
        id: "arch-2",
        label: "Nightly ticket tagger",
        provider: "OpenAI",
        model: "GPT-4o (placeholder)",
        monthlyRequests: 200000,
        avgInputTokens: 600,
        avgOutputTokens: 60,
        taskType: "classification",
        quality: "cheapest",
        repeatedPrefixPct: 35,
        batchEligiblePct: 100,
      },
    ],
  },
  {
    id: "code-reviewer",
    badge: "PR Code Reviewer · 15k/mo",
    plainText:
      "Automated PR code reviewer on Claude Sonnet handling 15,000 diffs/month, ~3,000 input tokens with shared repo rules, 500 output tokens.",
    lines: [
      {
        id: "arch-code-1",
        label: "PR diff reviewer",
        provider: "Anthropic",
        model: "Claude Sonnet (placeholder)",
        monthlyRequests: 15000,
        avgInputTokens: 3000,
        avgOutputTokens: 500,
        taskType: "code",
        quality: "frontier",
        repeatedPrefixPct: 40,
        batchEligiblePct: 20,
      },
    ],
  },
  {
    id: "rag-docs",
    badge: "Docs RAG Q&A · 80k/mo",
    plainText:
      "Internal docs Q&A assistant running 80k queries/month on Gemini Pro, 2,500 context tokens per query, 250 output tokens.",
    lines: [
      {
        id: "arch-rag-1",
        label: "Docs RAG Q&A",
        provider: "Google (Gemini)",
        model: "Gemini Pro (placeholder)",
        monthlyRequests: 80000,
        avgInputTokens: 2500,
        avgOutputTokens: 250,
        taskType: "rag",
        quality: "good_enough",
        repeatedPrefixPct: 60,
        batchEligiblePct: 0,
      },
    ],
  },
];

const DEFAULT_LINES: WorkloadLine[] = ARCHETYPES[0].lines;

function loadInitialLines(): WorkloadLine[] {
  if (typeof window === "undefined") return DEFAULT_LINES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LINES;
    const parsed = JSON.parse(raw) as WorkloadLine[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_LINES;
  } catch {
    return DEFAULT_LINES;
  }
}

function formatCompact(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function HomePage() {
  const [mode, setMode] = useState<InputMode>("plain");
  const [plainText, setPlainText] = useState("");
  const [lines, setLines] = useState<WorkloadLine[]>(() => loadInitialLines());
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  }, [lines]);

  // Deterministic token anatomy totals (no fake dollar math on Day 1)
  const totals = lines.reduce(
    (acc, line) => {
      const reqs = Math.max(0, Number(line.monthlyRequests) || 0);
      const inTok = Math.max(0, Number(line.avgInputTokens) || 0);
      const outTok = Math.max(0, Number(line.avgOutputTokens) || 0);
      const prefixRatio = Math.min(95, Math.max(0, line.repeatedPrefixPct)) / 100;
      const batchRatio = Math.min(100, Math.max(0, line.batchEligiblePct)) / 100;

      const totalIn = reqs * inTok;
      const cacheableIn = Math.round(totalIn * prefixRatio);
      const dynamicIn = totalIn - cacheableIn;
      const totalOut = reqs * outTok;
      const batchReqs = Math.round(reqs * batchRatio);

      return {
        requests: acc.requests + reqs,
        batchReqs: acc.batchReqs + batchReqs,
        cacheableIn: acc.cacheableIn + cacheableIn,
        dynamicIn: acc.dynamicIn + dynamicIn,
        output: acc.output + totalOut,
      };
    },
    { requests: 0, batchReqs: 0, cacheableIn: 0, dynamicIn: 0, output: 0 }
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
    setStatusNote(`Loaded "${found.badge}" into both intake and ledger.`);
  }

  function updateLine<K extends keyof WorkloadLine>(
    id: string,
    key: K,
    value: WorkloadLine[K]
  ) {
    setLines((prev) =>
      prev.map((line) => (line.id === id ? { ...line, [key]: value } : line))
    );
  }

  function addLine() {
    setLines((prev) => [
      ...prev,
      {
        id: `line-${Date.now()}`,
        label: `Workload line ${prev.length + 1}`,
        provider: "OpenAI",
        model: "GPT-4o (placeholder)",
        monthlyRequests: 25000,
        avgInputTokens: 800,
        avgOutputTokens: 200,
        taskType: "classification",
        quality: "cheapest",
        repeatedPrefixPct: 40,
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
    setStatusNote("Ledger reset to default workload.");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  function handleParsePreview() {
    if (!plainText.trim()) {
      setStatusNote(
        "Type your workload or click one of the archetype chips above."
      );
      return;
    }
    setStatusNote(
      "Day 1 UI skeleton: /api/intake (Zod-validated LLM extraction) lands on Day 3. Switch to Manual Ledger to inspect or edit lines now."
    );
  }

  function handleCalculatePreview() {
    setStatusNote(
      "Day 1 UI skeleton: Deterministic cost engine & model downgrade math lands on Day 2."
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Engineering Telemetry Bar */}
      <header className="border-b border-[#D1D3CB] bg-[#FDFDF8]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-7 w-7 items-center justify-center border border-[#111827] bg-[#111827] text-[#FDFDF8] font-mono text-xs font-bold">
              TT
            </span>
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
            <span className="hidden sm:inline">AUTH: NONE</span>
            <span className="border border-[#D1D3CB] bg-[#EEEFE9] px-2 py-0.5 text-[#111827] font-medium">
              DAY 1 SKELETON
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
        {/* Swiss Editorial Hero */}
        <section className="border-b border-[#D1D3CB] pb-7 mb-8">
          <p className="font-mono text-xs uppercase tracking-widest text-[#C2410C] mb-2">
            00 // LLM API COST AUDIT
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
                  className="inline-flex border border-[#D1D3CB] bg-[#EEEFE9] p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={mode === "plain"}
                    onClick={() => setMode("plain")}
                    className={`px-3 py-1 text-xs font-mono font-medium transition ${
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
                    className={`px-3 py-1 text-xs font-mono font-medium transition ${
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
                    className="border border-[#D1D3CB] bg-[#EEEFE9] hover:border-[#111827] px-2.5 py-1 text-xs font-mono text-[#111827] transition"
                  >
                    + {arch.badge}
                  </button>
                ))}
              </div>
            </div>

            {statusNote && (
              <div
                role="status"
                className="mt-4 border border-[#D1D3CB] border-l-4 border-l-[#C2410C] bg-[#FDFDF8] px-3.5 py-2.5 text-sm text-[#111827]"
              >
                {statusNote}
              </div>
            )}

            {mode === "plain" ? (
              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="plain-workload"
                    className="block text-sm font-semibold text-[#111827] mb-1.5"
                  >
                    Describe your LLM traffic in plain English
                  </label>
                  <textarea
                    id="plain-workload"
                    rows={4}
                    value={plainText}
                    onChange={(e) => setPlainText(e.target.value)}
                    placeholder={ARCHETYPES[0].plainText}
                    className="w-full border border-[#D1D3CB] bg-[#FDFDF8] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#6B7280] focus:border-[#111827] focus:outline-none"
                  />
                  <p className="mt-1.5 font-mono text-[11px] text-[#6B7280]">
                    AI parses text into structured lines for your review before
                    any cost calculation runs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleParsePreview}
                    className="bg-[#C2410C] hover:bg-[#9A3412] px-4 py-2.5 text-sm font-semibold text-white transition focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                  >
                    Parse Workload &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("manual")}
                    className="border border-[#D1D3CB] bg-[#FDFDF8] hover:border-[#111827] px-4 py-2.5 text-sm font-medium text-[#111827]"
                  >
                    Edit Ledger Directly
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                {lines.map((line, index) => (
                  <div
                    key={line.id}
                    className="border border-[#D1D3CB] bg-[#FDFDF8] p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-dashed border-[#D1D3CB] pb-2">
                      <span className="font-mono text-xs font-semibold text-[#111827]">
                        LINE_0{index + 1} {"//"} {line.label || "Untitled"}
                      </span>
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
                          className="w-full border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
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
                            updateLine(line.id, "provider", e.target.value)
                          }
                          className="w-full border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                        >
                          {PROVIDERS.map((p) => (
                            <option key={p} value={p}>
                              {p}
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
                          className="w-full border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#111827]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-task`}
                          className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                        >
                          Task Type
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
                          className="w-full border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                        >
                          <option value="chat">Chat</option>
                          <option value="classification">
                            Classification / Extraction
                          </option>
                          <option value="summarisation">Summarisation</option>
                          <option value="code">Code Generation</option>
                          <option value="rag">RAG / Q&amp;A</option>
                          <option value="agentic">Agentic / Multi-step</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-in`}
                          className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                        >
                          Avg Input Tokens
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
                          className="w-full border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#111827]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-out`}
                          className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                        >
                          Avg Output Tokens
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
                          className="w-full border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm font-mono tabular-nums text-[#111827]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-quality`}
                          className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                        >
                          Quality Floor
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
                          className="w-full border border-[#D1D3CB] bg-white px-3 py-1.5 text-sm text-[#111827]"
                        >
                          <option value="frontier">Must stay frontier</option>
                          <option value="good_enough">Good enough is fine</option>
                          <option value="cheapest">Cheapest that works</option>
                        </select>
                      </div>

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
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`${line.id}-batch`}
                          className="block font-mono text-[11px] uppercase text-[#374151] mb-1"
                        >
                          Can Wait 24h (Batch Eligible): {line.batchEligiblePct}%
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
                      </div>
                    </div>
                  </div>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={addLine}
                    className="border border-[#D1D3CB] bg-[#EEEFE9] hover:border-[#111827] px-3.5 py-2 text-xs font-mono font-medium text-[#111827]"
                  >
                    + ADD_LINE
                  </button>
                  <button
                    type="button"
                    onClick={handleCalculatePreview}
                    className="bg-[#C2410C] hover:bg-[#9A3412] px-5 py-2.5 text-sm font-semibold text-white transition focus:outline-none focus:ring-2 focus:ring-[#C2410C]/40"
                  >
                    Calculate Savings &rarr;
                  </button>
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
                02 / TOKEN ANATOMY
              </span>
              <span className="font-mono text-xs tabular-nums text-[#374151]">
                {lines.length} {lines.length === 1 ? "LINE" : "LINES"}
              </span>
            </div>

            {/* Live Token Volume Summary */}
            <div className="grid grid-cols-2 gap-3">
              <div className="border border-[#D1D3CB] bg-[#FDFDF8] p-3">
                <p className="font-mono text-[10px] uppercase text-[#6B7280]">
                  Monthly Requests
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#111827]">
                  {formatCompact(totals.requests)}
                </p>
              </div>
              <div className="border border-[#D1D3CB] bg-[#FDFDF8] p-3">
                <p className="font-mono text-[10px] uppercase text-[#6B7280]">
                  Monthly Tokens
                </p>
                <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#111827]">
                  {formatCompact(totalTokens)}
                </p>
              </div>
            </div>

            {/* Proportional Token Anatomy Bar */}
            <div className="space-y-2">
              <div
                aria-label="Token composition bar"
                className="flex h-3 w-full overflow-hidden border border-[#111827] bg-[#FDFDF8]"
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

            {/* 03 / COST LEDGER (Lever Pipeline) */}
            <div className="border-t border-dashed border-[#D1D3CB] pt-4 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <span className="font-mono text-xs font-semibold text-[#111827]">
                  03 / LEVER PIPELINE
                </span>
                <span className="font-mono text-[10px] text-[#6B7280]">
                  NO DOUBLE-COUNTING
                </span>
              </div>

              <div className="font-mono text-xs space-y-2">
                <div className="flex justify-between py-1 border-b border-dashed border-[#D1D3CB]">
                  <span className="text-[#374151]">01. Model Downgrade</span>
                  <span className="text-[#6B7280]">DAY 2 ENGINE</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#D1D3CB]">
                  <span className="text-[#374151]">
                    02. Prompt Cache ({formatCompact(totals.cacheableIn)} tok)
                  </span>
                  <span className="text-[#6B7280]">DAY 2 ENGINE</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#D1D3CB]">
                  <span className="text-[#374151]">
                    03. 24h Batch ({formatCompact(totals.batchReqs)} req)
                  </span>
                  <span className="text-[#6B7280]">DAY 2 ENGINE</span>
                </div>
                <div className="flex justify-between py-1 border-b border-dashed border-[#D1D3CB]">
                  <span className="text-[#374151]">04. Smart Routing</span>
                  <span className="text-[#6B7280]">DAY 2 ENGINE</span>
                </div>
                <div className="flex justify-between pt-1 font-semibold text-[#047857]">
                  <span>05. Meterline Committed</span>
                  <span>-20% LIST</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <footer className="border-t border-[#D1D3CB] bg-[#FDFDF8] py-4">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#6B7280]">
          <span>TOKENTRIM // BUILT FOR METERLINE</span>
          <span>PERSISTENCE: LOCALSTORAGE · COST ENGINE: DAY 2</span>
        </div>
      </footer>
    </div>
  );
}
