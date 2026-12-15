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

const SAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const DEFAULT_LINE: WorkloadLine = {
  id: "line-1",
  label: "Customer support chat",
  provider: "OpenAI",
  model: "GPT-4o (placeholder)",
  monthlyRequests: 40000,
  avgInputTokens: 1200,
  avgOutputTokens: 350,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixPct: 45,
  batchEligiblePct: 0,
};

const PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google (Gemini)",
  "Mistral",
  "DeepSeek",
  "Groq (Llama)",
];

function loadInitialLines(): WorkloadLine[] {
  if (typeof window === "undefined") return [DEFAULT_LINE];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [DEFAULT_LINE];
    const parsed = JSON.parse(raw) as WorkloadLine[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [DEFAULT_LINE];
  } catch {
    return [DEFAULT_LINE];
  }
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

  const totalRequests = lines.reduce(
    (sum, line) => sum + (Number(line.monthlyRequests) || 0),
    0
  );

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
        ...DEFAULT_LINE,
        id: `line-${Date.now()}`,
        label: `Workload line ${prev.length + 1}`,
        taskType: "classification",
        quality: "cheapest",
        batchEligiblePct: 80,
      },
    ]);
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function resetAll() {
    setPlainText("");
    setLines([DEFAULT_LINE]);
    setStatusNote("Workload reset to defaults.");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  function handleParsePreview() {
    if (!plainText.trim()) {
      setStatusNote("Enter a short workload description or click Try Sample.");
      return;
    }
    setStatusNote(
      "Day 1 UI skeleton: AI intake (/api/intake) will be wired on Day 3. Switch to Manual Form to edit lines now."
    );
  }

  function handleCalculatePreview() {
    setStatusNote(
      "Day 1 UI skeleton: Deterministic cost engine & savings breakdown will be wired on Day 2."
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-teal-700 text-white font-mono text-sm font-bold">
              T
            </span>
            <span className="font-semibold tracking-tight text-slate-900">
              TokenTrim
            </span>
            <span className="text-xs text-slate-600 hidden sm:inline">
              by Meterline
            </span>
          </div>
          <span className="rounded-full bg-teal-50 border border-teal-200 px-2.5 py-0.5 text-xs font-medium text-teal-800">
            Day 1 Skeleton
          </span>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-8 sm:py-10">
        <section className="max-w-2xl mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Cut your LLM API bill without guessing.
          </h1>
          <p className="mt-2.5 text-base text-slate-700">
            Describe your AI workload in plain English or enter your numbers to
            uncover cheaper models, caching, batching, and committed-capacity
            savings.
          </p>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Intake & Manual Form */}
          <section
            aria-label="Workload Input"
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div
                role="group"
                aria-label="Input mode"
                className="inline-flex rounded-lg bg-slate-100 p-1"
              >
                <button
                  type="button"
                  aria-pressed={mode === "plain"}
                  onClick={() => setMode("plain")}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition ${
                    mode === "plain"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-700 hover:text-slate-900"
                  }`}
                >
                  Plain English (AI)
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "manual"}
                  onClick={() => setMode("manual")}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition ${
                    mode === "manual"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-700 hover:text-slate-900"
                  }`}
                >
                  Manual Form
                </button>
              </div>

              <button
                type="button"
                onClick={resetAll}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
              >
                Reset
              </button>
            </div>

            {statusNote && (
              <div
                role="status"
                className="mt-4 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm text-teal-900"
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
                      className="block text-sm font-medium text-slate-900"
                    >
                      Describe your current LLM workload
                    </label>
                    <button
                      type="button"
                      onClick={() => setPlainText(SAMPLE_PROMPT)}
                      className="text-xs font-medium text-teal-800 hover:text-teal-950 bg-teal-50 border border-teal-200 rounded-md px-2.5 py-1"
                    >
                      Try Sample
                    </button>
                  </div>
                  <textarea
                    id="plain-workload"
                    rows={4}
                    value={plainText}
                    onChange={(e) => setPlainText(e.target.value)}
                    placeholder={SAMPLE_PROMPT}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
                  />
                  <p className="mt-1.5 text-xs text-slate-600">
                    AI extracts structured workload lines for your review before
                    any cost math runs.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleParsePreview}
                    className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700/40"
                  >
                    Parse Workload
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("manual")}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    Enter Manually Instead
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {lines.map((line, index) => (
                  <div
                    key={line.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Line {index + 1}
                      </span>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeLine(line.id)}
                          className="text-xs font-medium text-red-700 hover:text-red-900"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor={`${line.id}-label`}
                          className="block text-xs font-medium text-slate-800 mb-1"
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-provider`}
                          className="block text-xs font-medium text-slate-800 mb-1"
                        >
                          Provider
                        </label>
                        <select
                          id={`${line.id}-provider`}
                          value={line.provider}
                          onChange={(e) =>
                            updateLine(line.id, "provider", e.target.value)
                          }
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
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
                          className="block text-xs font-medium text-slate-800 mb-1"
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-task`}
                          className="block text-xs font-medium text-slate-800 mb-1"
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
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
                          className="block text-xs font-medium text-slate-800 mb-1"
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-out`}
                          className="block text-xs font-medium text-slate-800 mb-1"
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-quality`}
                          className="block text-xs font-medium text-slate-800 mb-1"
                        >
                          Quality Requirement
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
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                        >
                          <option value="frontier">Must stay frontier</option>
                          <option value="good_enough">Good enough is fine</option>
                          <option value="cheapest">Cheapest that works</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`${line.id}-prefix`}
                          className="block text-xs font-medium text-slate-800 mb-1"
                        >
                          Repeated Prefix ({line.repeatedPrefixPct}%)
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
                          className="w-full accent-teal-700"
                        />
                      </div>
                    </div>
                  </div>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={addLine}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    + Add Workload Line
                  </button>
                  <button
                    type="button"
                    onClick={handleCalculatePreview}
                    className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700/40"
                  >
                    Calculate Savings
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Sticky Cost Preview Skeleton */}
          <aside
            aria-label="Estimated Savings Preview"
            className="lg:col-span-5 lg:sticky lg:top-6 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Savings Preview
              </h2>
              <span className="text-xs font-mono text-slate-600">
                {lines.length} {lines.length === 1 ? "line" : "lines"}
              </span>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                Monthly Volume Tracked
              </p>
              <p className="mt-1 text-2xl font-bold font-mono text-slate-900">
                {totalRequests.toLocaleString()} req/mo
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Form state persists automatically across reloads.
              </p>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-700">1. Model Downgrade</span>
                <span className="font-mono text-slate-500">Day 2</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-700">2. Prompt Caching</span>
                <span className="font-mono text-slate-500">Day 2</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-700">3. 24h Batch Pricing</span>
                <span className="font-mono text-slate-500">Day 2</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-700">4. Smart Routing</span>
                <span className="font-mono text-slate-500">Day 2</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="font-medium text-teal-800">
                  5. Meterline Committed (-20%)
                </span>
                <span className="font-mono text-teal-800">Day 2</span>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>TokenTrim — Open-source LLM cost calculator for Meterline</span>
          <span>Deterministic math · No login required</span>
        </div>
      </footer>
    </div>
  );
}
