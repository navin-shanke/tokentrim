"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CopyShareButton } from "@/components/CopyShareButton";
import {
  MODELS,
  PROVIDERS,
  ProviderId,
  QualityTier,
  TaskType,
  WORKLOAD_LIMITS,
} from "@/lib/pricing";
import { calculateCostReport, WorkloadLineInput } from "@/lib/cost-engine";
import { InferableField, MAX_INTAKE_CHARS } from "@/lib/intake";

type PanelView = "panel1" | "panel2" | "panel3" | "panel4";
type ReportTab = "comparison" | "assumptions" | "breakdown" | "workload";

interface UIWorkloadLine extends WorkloadLineInput {
  provider: ProviderId;
  inferredFields?: InferableField[];
}

const STORAGE_KEY = "tokentrim.state.v3";

const EXAMPLES: Array<{
  id: string;
  label: string;
  text: string;
  lines: UIWorkloadLine[];
}> = [
  {
    id: "support",
    label: "Customer support bot",
    text: "We run a customer support chatbot with around 40,000 chats per month using GPT-4. Each request has about 2,000 input tokens and 500 output tokens. We also run a nightly tagging job on 200,000 items for classification.",
    lines: [
      {
        id: "ex-support-1",
        label: "Customer support chat",
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 40000,
        avgInputTokens: 2000,
        avgOutputTokens: 500,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 60,
        alreadyCachedPct: 0,
        batchEligiblePct: 0,
      },
      {
        id: "ex-support-2",
        label: "Nightly ticket tagging",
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
    id: "content",
    label: "Content generation",
    text: "Marketing copywriting pipeline on Claude Opus generating 25,000 blog drafts/month, 1,200 input tokens and 1,500 output tokens each.",
    lines: [
      {
        id: "ex-content-1",
        label: "Marketing copy pipeline",
        provider: "anthropic",
        modelId: "claude-opus-5.5",
        monthlyRequests: 25000,
        avgInputTokens: 1200,
        avgOutputTokens: 1500,
        taskType: "chat",
        quality: "good_enough",
        repeatedPrefixPct: 45,
        alreadyCachedPct: 0,
        batchEligiblePct: 40,
      },
    ],
  },
  {
    id: "docs",
    label: "Document processing",
    text: "Nightly contract summarisation on Gemini Pro processing 50,000 PDFs/month, 8,000 input tokens and 400 output tokens, 100% batch eligible.",
    lines: [
      {
        id: "ex-docs-1",
        label: "Contract summarisation",
        provider: "google",
        modelId: "gemini-3-pro",
        monthlyRequests: 50000,
        avgInputTokens: 8000,
        avgOutputTokens: 400,
        taskType: "summarisation",
        quality: "good_enough",
        repeatedPrefixPct: 30,
        alreadyCachedPct: 0,
        batchEligiblePct: 100,
      },
    ],
  },
  {
    id: "rag",
    label: "RAG app",
    text: "Internal engineering docs RAG assistant running 80,000 queries/month on GPT-4o, 2,500 input tokens (60% repeated system context) and 300 output tokens.",
    lines: [
      {
        id: "ex-rag-1",
        label: "Engineering docs RAG",
        provider: "openai",
        modelId: "gpt-4o",
        monthlyRequests: 80000,
        avgInputTokens: 2500,
        avgOutputTokens: 300,
        taskType: "rag",
        quality: "good_enough",
        repeatedPrefixPct: 60,
        alreadyCachedPct: 0,
        batchEligiblePct: 0,
      },
    ],
  },
];

const DEFAULT_LINES: UIWorkloadLine[] = EXAMPLES[0].lines;

function sanitizeLine(raw: Partial<UIWorkloadLine>, idx: number): UIWorkloadLine {
  const validModel = MODELS.find((m) => m.id === raw.modelId) ?? MODELS[0];
  const repeatedPrefixPct = Math.min(95, Math.max(0, Number(raw.repeatedPrefixPct) || 0));
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `line-${idx + 1}`,
    label:
      typeof raw.label === "string" && raw.label.trim()
        ? raw.label.trim().slice(0, 80)
        : `Workload #${idx + 1}`,
    provider: validModel.provider,
    modelId: validModel.id,
    monthlyRequests: Math.min(100_000_000, Math.max(0, Math.round(Number(raw.monthlyRequests) || 0))),
    avgInputTokens: Math.min(2_000_000, Math.max(0, Math.round(Number(raw.avgInputTokens) || 0))),
    avgOutputTokens: Math.min(200_000, Math.max(0, Math.round(Number(raw.avgOutputTokens) || 0))),
    taskType: raw.taskType ?? "chat",
    quality: raw.quality ?? "good_enough",
    repeatedPrefixPct,
    alreadyCachedPct: Math.min(repeatedPrefixPct, Math.max(0, Number(raw.alreadyCachedPct) || 0)),
    batchEligiblePct: Math.min(100, Math.max(0, Number(raw.batchEligiblePct) || 0)),
    inferredFields: Array.isArray(raw.inferredFields) ? raw.inferredFields : undefined,
  };
}

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: n >= 1000 ? 0 : 2,
    maximumFractionDigits: n >= 1000 ? 0 : 2,
  }).format(n);
}

function formatCompact(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

const BG_MAP: Record<PanelView, string> = {
  panel1: "/bg-paper.jpg",
  panel2: "/bg-panel2.jpg",
  panel3: "/bg-panel3.jpg",
  panel4: "/bg-panel4.jpg",
};

const TASK_LABELS: Record<TaskType, string> = {
  chat: "Customer Support / Chat",
  classification: "Classification / Tagging",
  summarisation: "Document Summarisation",
  code: "Code / PR Review",
  rag: "RAG / Knowledge Q&A",
  agentic: "Agentic / Multi-step",
};

export default function HomePage() {
  const [view, setView] = useState<PanelView>("panel1");
  const [plainText, setPlainText] = useState(EXAMPLES[0].text);
  const [activeExample, setActiveExample] = useState<string>("support");
  const [lines, setLines] = useState<UIWorkloadLine[]>(DEFAULT_LINES);
  const [selectedLineIdx, setSelectedLineIdx] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [isParsing, setIsParsing] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<string | null>(null);
  const [reportTab, setReportTab] = useState<ReportTab>("comparison");
  const parseAbortRef = useRef<AbortController | null>(null);
  const parseSeqRef = useRef(0);

  // Cinematic guided demo state
  const [demoRunning, setDemoRunning] = useState(false);
  const [demoStep, setDemoStep] = useState<string>("");
  const [demoChecklistCount, setDemoChecklistCount] = useState(5);
  const [demoToast, setDemoToast] = useState<string | null>(null);
  const [panel3Skeleton, setPanel3Skeleton] = useState(false);
  const [chartReveal, setChartReveal] = useState(true);
  const [demoCallout, setDemoCallout] = useState<{ title: string; detail: string } | null>(null);
  const [demoVideoOpen, setDemoVideoOpen] = useState(false);
  const [videoScene, setVideoScene] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const demoTimersRef = useRef<number[]>([]);
  const analyzeCardRef = useRef<HTMLDivElement | null>(null);
  const demoTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const demoParseBtnRef = useRef<HTMLButtonElement | null>(null);
  const demoChecklistRef = useRef<HTMLDivElement | null>(null);
  const demoExtractedRef = useRef<HTMLDivElement | null>(null);
  const demoCalcBtnRef = useRef<HTMLButtonElement | null>(null);
  const demoChartRef = useRef<HTMLDivElement | null>(null);

  // Save & Share lead form
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("Eng Lead");
  const [spendBand, setSpendBand] = useState<"under_100" | "100_to_1k" | "1k_to_10k" | "over_10k">("100_to_1k");
  const [alertOnly, setAlertOnly] = useState(false);
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedReport, setSavedReport] = useState<{
    publicUrl: string;
    publicPath: string;
    storage: string;
    emailSent: boolean;
    emailNote: string | null;
  } | null>(null);

  // Load saved review state post-mount via microtask to avoid SSR/client hydration mismatch
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as {
          view?: PanelView;
          plainText?: string;
          activeExample?: string;
          lines?: UIWorkloadLine[];
          confirmed?: boolean;
          selectedLineIdx?: number;
        };
        if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
          setLines(parsed.lines.slice(0, WORKLOAD_LIMITS.MAX_LINES).map((item, idx) => sanitizeLine(item, idx)));
        }
        if (typeof parsed.plainText === "string") setPlainText(parsed.plainText);
        if (typeof parsed.activeExample === "string") setActiveExample(parsed.activeExample);
        if (typeof parsed.selectedLineIdx === "number") setSelectedLineIdx(parsed.selectedLineIdx);
        const isConfirmed = Boolean(parsed.confirmed);
        setConfirmed(isConfirmed);
        if (parsed.view) {
          if ((parsed.view === "panel3" || parsed.view === "panel4") && !isConfirmed) {
            setView("panel2");
          } else {
            setView(parsed.view);
          }
        }
      } catch {
        // ignore corrupted local storage
      } finally {
        if (active) setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || demoRunning) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ view, plainText, activeExample, lines, confirmed, selectedLineIdx })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [hydrated, view, plainText, activeExample, lines, confirmed, selectedLineIdx, demoRunning]);

  const report = useMemo(() => calculateCostReport(lines), [lines]);
  const safeLineIdx = Math.min(selectedLineIdx, Math.max(0, lines.length - 1));
  const currentLine = lines[safeLineIdx] ?? lines[0];
  const currentLineResult = report.lines[safeLineIdx] ?? report.lines[0];

  const validationError = useMemo(() => {
    for (let i = 0; i < lines.length; i += 1) {
      const l = lines[i];
      if (!l.label.trim()) return `Workload #${i + 1}: Name is required.`;
      if (l.monthlyRequests < WORKLOAD_LIMITS.MIN_REQUESTS)
        return `${l.label}: Monthly requests must be at least ${WORKLOAD_LIMITS.MIN_REQUESTS}.`;
      if (l.avgInputTokens < WORKLOAD_LIMITS.MIN_TOKENS)
        return `${l.label}: Avg input tokens must be at least ${WORKLOAD_LIMITS.MIN_TOKENS}.`;
      if (l.avgOutputTokens < WORKLOAD_LIMITS.MIN_TOKENS)
        return `${l.label}: Avg output tokens must be at least ${WORKLOAD_LIMITS.MIN_TOKENS}.`;
    }
    return null;
  }, [lines]);

  const reductionPct =
    report.currentMonthlySpend > 0
      ? Math.round((report.monthlySavings / report.currentMonthlySpend) * 100)
      : 0;

  const leverSum =
    report.leverTotals.downgrade +
      report.leverTotals.caching +
      report.leverTotals.batch +
      report.leverTotals.routing || 1;

  const leverBreakdown = [
    {
      label: "Model switch",
      detail: `${currentLineResult?.currentModel.name ?? "Current"} → ${currentLineResult?.recommendedModel.name ?? "Recommended"}`,
      amount: report.leverTotals.downgrade,
      pct: Math.round((report.leverTotals.downgrade / leverSum) * 100),
      color: "#1B5E3F",
    },
    {
      label: "Prompt caching",
      detail: "Repeated prefix caching",
      amount: report.leverTotals.caching,
      pct: Math.round((report.leverTotals.caching / leverSum) * 100),
      color: "#3A7D5C",
    },
    {
      label: "Batch processing",
      detail: "24h async batch discount",
      amount: report.leverTotals.batch,
      pct: Math.round((report.leverTotals.batch / leverSum) * 100),
      color: "#6FB08F",
    },
    {
      label: "Smart routing",
      detail: "40% context/ops split",
      amount: report.leverTotals.routing,
      pct: Math.round((report.leverTotals.routing / leverSum) * 100),
      color: "#8BC3A7",
    },
  ];

  // SVG Donut ring math (r=46 => circumference ≈ 289.03)
  const C = 289.03;
  const donutSlices = (() => {
    let offset = 0;
    return leverBreakdown.map((item) => {
      const len = (item.pct / 100) * C;
      const slice = { ...item, len, offset };
      offset += len;
      return slice;
    });
  })();

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const stateView = (e.state as { view?: PanelView } | null)?.view;
      const hash = window.location.hash.replace("#/", "") as PanelView;
      const target: PanelView =
        stateView && ["panel1", "panel2", "panel3", "panel4"].includes(stateView)
          ? stateView
          : ["panel1", "panel2", "panel3", "panel4"].includes(hash)
            ? hash
            : "panel1";
      if ((target === "panel3" || target === "panel4") && !confirmed) {
        setView("panel2");
        return;
      }
      setView(target);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [confirmed]);

  useEffect(() => {
    return () => {
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  useEffect(() => {
    if (!demoVideoOpen || !videoPlaying) return;
    const id = window.setInterval(() => {
      setVideoScene((prev) => (prev + 1) % 4);
    }, 3600);
    return () => window.clearInterval(id);
  }, [demoVideoOpen, videoPlaying]);

  function stopDemo() {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    setDemoRunning(false);
    setDemoStep("");
    setDemoChecklistCount(5);
    setDemoToast(null);
    setDemoCallout(null);
    setPanel3Skeleton(false);
    setChartReveal(true);
  }

  function queueDemo(fn: () => void, ms: number) {
    const id = window.setTimeout(fn, ms);
    demoTimersRef.current.push(id);
  }

  function startCinematicDemo() {
    stopDemo();
    setDemoVideoOpen(false);
    const demoText = EXAMPLES[0].text;
    setView("panel1");
    setActiveExample("support");
    setIntakeNotice(null);
    setPlainText("");
    setDemoRunning(true);
    setDemoStep("typing");
    setDemoChecklistCount(0);
    setDemoToast("Step 1/4 · Describing workload in plain English...");
    setDemoCallout({
      title: "1. Plain-English Input",
      detail: "Type or paste your models, monthly volume, and token sizes naturally.",
    });

    queueDemo(() => {
      (demoTextareaRef.current ?? analyzeCardRef.current)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 120);

    // Slower, readable typewriter effect (~2 chars per 30ms)
    let cursor = 0;
    const typeDuration = Math.ceil(demoText.length / 2) * 30;
    const stepType = () => {
      cursor = Math.min(demoText.length, cursor + 2);
      setPlainText(demoText.slice(0, cursor));
      if (cursor < demoText.length) {
        queueDemo(stepType, 30);
      }
    };
    queueDemo(stepType, 450);

    const tZoomParse = 480 + typeDuration + 450;
    queueDemo(() => {
      setDemoStep("zoom-parse");
      setDemoToast("Step 2/4 · Clicking Parse My Workload...");
      setDemoCallout({
        title: "2. AI Workload Parser",
        detail: "Extracts provider, model, requests, input/output tokens, caching & batching.",
      });
      demoParseBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, tZoomParse);

    queueDemo(() => {
      setDemoStep("click-parse");
    }, tZoomParse + 1150);

    const tPanel2 = tZoomParse + 1600;
    queueDemo(() => {
      setLines(EXAMPLES[0].lines);
      setSelectedLineIdx(0);
      setView("panel2");
      setDemoStep("extracting");
      setDemoChecklistCount(1);
      setDemoToast("Step 2/4 · Extracting workload parameters...");
      queueDemo(() => {
        demoChecklistRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 80);
    }, tPanel2);

    [2, 3, 4, 5].forEach((count, i) => {
      queueDemo(() => {
        setDemoChecklistCount(count);
        if (count === 3) {
          demoExtractedRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        if (count === 5) {
          setDemoToast("✓ Extraction complete — ready for your review!");
        }
      }, tPanel2 + (i + 1) * 650);
    });

    const tZoomCalc = tPanel2 + 5 * 650 + 600;
    queueDemo(() => {
      setDemoStep("zoom-calc");
      setDemoToast("Step 3/4 · Calculating 5-lever savings...");
      setDemoCallout({
        title: "3. 5-Lever Cost Engine",
        detail: "Applies Model Switch → Caching → 24h Batch → 40% Routing → Meterline -20%.",
      });
      demoCalcBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, tZoomCalc);

    queueDemo(() => {
      setDemoStep("click-calc");
      setDemoToast("✦ Running 18-model optimization...");
    }, tZoomCalc + 1150);

    const tPanel3 = tZoomCalc + 1650;
    queueDemo(() => {
      setConfirmed(true);
      setView("panel3");
      setPanel3Skeleton(true);
      setChartReveal(false);
      setDemoStep("skeleton");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, tPanel3);

    queueDemo(() => {
      setPanel3Skeleton(false);
      setDemoStep("reveal");
      setDemoToast("Step 4/4 · Optimization report ready!");
      setDemoCallout({
        title: "4. Actionable Savings Report",
        detail: "Inspect lever breakdown, top 3 models, and export/share PII-free links.",
      });
      queueDemo(() => {
        setChartReveal(true);
        demoChartRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 100);
    }, tPanel3 + 1100);

    // Open centered Walkthrough Modal after letting the animated chart finish
    queueDemo(() => {
      setDemoRunning(false);
      setDemoStep("");
      setDemoToast(null);
      setDemoCallout(null);
      setVideoScene(0);
      setVideoPlaying(true);
      setDemoVideoOpen(true);
    }, tPanel3 + 3100);
  }

  function navigateToView(next: PanelView) {
    setView(next);
    if (typeof window !== "undefined") {
      const targetHash = next === "panel1" ? window.location.pathname : `#/${next}`;
      if (window.location.hash !== (next === "panel1" ? "" : `#/${next}`)) {
        window.history.pushState({ view: next }, "", targetHash);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function goView(next: PanelView) {
    if (demoRunning) stopDemo();
    if ((next === "panel3" || next === "panel4") && (!confirmed || validationError)) {
      setIntakeNotice(validationError || "Please review and confirm your workload before viewing financial results.");
      navigateToView("panel2");
      return;
    }
    navigateToView(next);
    if (next === "panel3") {
      setChartReveal(false);
      window.setTimeout(() => setChartReveal(true), 60);
    }
  }

  function handleSelectExample(exId: string) {
    const found = EXAMPLES.find((e) => e.id === exId);
    if (!found) return;
    setActiveExample(found.id);
    setPlainText(found.text);
    setLines(found.lines);
    setSelectedLineIdx(0);
    setConfirmed(false);
    setIntakeNotice(null);
  }

  function cancelParsing() {
    parseAbortRef.current?.abort();
    parseAbortRef.current = null;
    parseSeqRef.current += 1;
    setIsParsing(false);
    setIntakeNotice("Parsing cancelled. You can edit your workload manually below.");
  }

  async function handleParseWorkload() {
    const trimmed = plainText.trim();
    if (!trimmed) {
      setIntakeNotice("Please describe your workload first, or pick an example.");
      return;
    }
    parseAbortRef.current?.abort();
    const controller = new AbortController();
    parseAbortRef.current = controller;
    const seq = ++parseSeqRef.current;

    setConfirmed(false);
    setIsParsing(true);
    setIntakeNotice(null);
    navigateToView("panel2");

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({ description: trimmed }),
      });
      if (seq !== parseSeqRef.current) return;
      const data = (await res.json()) as {
        fallback?: boolean;
        error?: string;
        lines?: Partial<UIWorkloadLine>[];
      };
      if (seq !== parseSeqRef.current) return;
      if (!res.ok || data.fallback || !Array.isArray(data.lines) || data.lines.length === 0) {
        setIntakeNotice(
          data.error || "Could not auto-parse with AI. Review and adjust your values below."
        );
      } else {
        setLines(data.lines.slice(0, WORKLOAD_LIMITS.MAX_LINES).map((l, idx) => sanitizeLine(l, idx)));
        setSelectedLineIdx(0);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (seq !== parseSeqRef.current) return;
      setIntakeNotice("Network error while parsing. Review and edit your values manually below.");
    } finally {
      if (seq === parseSeqRef.current) {
        setIsParsing(false);
      }
    }
  }

  function updateLine(idx: number, patch: Partial<UIWorkloadLine>) {
    setConfirmed(false);
    setLines((prev) =>
      prev.map((item, i) => (i === idx ? sanitizeLine({ ...item, ...patch }, i) : item))
    );
  }

  function addWorkloadLine() {
    if (lines.length >= WORKLOAD_LIMITS.MAX_LINES) return;
    setConfirmed(false);
    const nextIdx = lines.length;
    setLines((prev) => [
      ...prev,
      sanitizeLine(
        {
          id: `line-${Date.now()}`,
          label: `Workload #${nextIdx + 1}`,
          modelId: "gpt-4o",
          monthlyRequests: 10000,
          avgInputTokens: 1000,
          avgOutputTokens: 250,
          taskType: "chat",
          quality: "good_enough",
          repeatedPrefixPct: 40,
          batchEligiblePct: 0,
        },
        nextIdx
      ),
    ]);
    setSelectedLineIdx(nextIdx);
  }

  function removeWorkloadLine(idx: number) {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, i) => i !== idx));
    setSelectedLineIdx((prev) => Math.max(0, Math.min(prev, lines.length - 2)));
  }

  async function handleSaveReport(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    if (!email.trim() || !email.includes("@")) {
      setSaveError("Please enter a valid email address.");
      return;
    }
    setIsSavingReport(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          companyName: companyName.trim(),
          role: role.trim(),
          spendBand,
          alertOnly,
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
        error?: string;
        publicUrl?: string;
        publicPath?: string;
        storage?: string;
        emailSent?: boolean;
        emailNote?: string | null;
      };
      if (!res.ok || !data.publicUrl || !data.publicPath) {
        setSaveError(data.error || "Could not save report. Please try again.");
      } else {
        setSavedReport({
          publicUrl: data.publicUrl,
          publicPath: data.publicPath,
          storage: data.storage ?? "memory",
          emailSent: Boolean(data.emailSent),
          emailNote: data.emailNote ?? null,
        });
      }
    } catch {
      setSaveError("Network error while saving report. Please try again.");
    } finally {
      setIsSavingReport(false);
    }
  }

  const isAppHeader = view === "panel3" || view === "panel4";
  const isInferred = (field: InferableField) =>
    Boolean(currentLine?.inferredFields?.includes(field));

  const totalMonthlyTokens = lines.reduce(
    (sum, l) => sum + l.monthlyRequests * (l.avgInputTokens + l.avgOutputTokens),
    0
  );

  return (
    <div
      className="min-h-screen flex flex-col bg-[#FBF9F2] bg-cover bg-bottom md:bg-fixed transition-[background-image] duration-300"
      style={{ backgroundImage: `url('${BG_MAP[view]}')` }}
    >
      {/* Top Navigation */}
      <header className="border-b border-[#D8D4C8] bg-[#FBF9F2]/98 backdrop-blur-sm sticky top-0 z-30 print:hidden">
        <div className="mx-auto w-full sm:w-[92%] max-w-[1680px] px-3 sm:px-4 h-[64px] sm:h-[76px] flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => goView("panel1")}
              className="flex items-center gap-2 sm:gap-3 text-left cursor-pointer"
            >
              <svg viewBox="0 0 32 32" fill="none" className="h-8 w-8 sm:h-10 sm:w-10 shrink-0">
                <rect width="32" height="32" rx="6" fill="#B44314" />
                <path d="M6 9H15.5V12H12.2V23H9.2V12H6V9Z" fill="#FDFDF8" />
                <path d="M16.5 9H26V12H22.8V23H19.8V12H16.5V9Z" fill="#FDFDF8" />
              </svg>
              <div>
                <span className="font-bold tracking-tight text-[#1A1C19] block leading-none text-lg sm:text-2xl">
                  TokenTrim
                </span>
                <span className="font-mono text-[9px] sm:text-[10px] tracking-widest text-[#5C5E58] uppercase">
                  BY METERLINE
                </span>
              </div>
            </button>
            {view === "panel1" && (
              <span className="hidden lg:inline-block font-mono text-xs tracking-wider border border-[#C5CBBF] bg-[#EEF1EA] px-3.5 py-1.5 rounded text-[#2E4F3E] font-medium whitespace-nowrap">
                LLM COST OPTIMIZER
              </span>
            )}
          </div>

          <nav className="hidden lg:flex items-center gap-7 xl:gap-10 text-[15.5px] font-medium text-[#374151] whitespace-nowrap">
            <button type="button" onClick={() => goView("panel1")} className="hover:text-[#111827] cursor-pointer">
              How it Works
            </button>
            <button type="button" onClick={() => goView("panel2")} className="hover:text-[#111827] cursor-pointer">
              Review Workload
            </button>
            <button type="button" onClick={() => goView("panel3")} className="hover:text-[#111827] cursor-pointer">
              Cost Report
            </button>
            <button type="button" onClick={() => goView("panel4")} className="hover:text-[#111827] cursor-pointer">
              Share &amp; Export
            </button>
          </nav>

          {!isAppHeader ? (
            <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
              {view === "panel1" && (
                <button
                  type="button"
                  onClick={startCinematicDemo}
                  className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D5D0C3] bg-white hover:border-[#111827] px-2.5 py-1.5 sm:px-5 sm:py-2.5 text-xs sm:text-[15px] font-medium text-[#111827] whitespace-nowrap cursor-pointer"
                >
                  &#9654; See Demo
                </button>
              )}
              <button
                type="button"
                onClick={() => goView("panel2")}
                className="rounded-md bg-[#B44314] hover:bg-[#9A3412] px-3 py-1.5 sm:px-6 sm:py-2.5 text-xs sm:text-[15px] font-semibold text-white whitespace-nowrap transition cursor-pointer"
              >
                Get Started &rarr;
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => goView("panel1")}
                className="inline-flex items-center gap-2 rounded-md border border-[#D5D0C3] bg-white hover:border-[#111827] px-4 py-2 text-[14.5px] font-medium text-[#1A1C19] cursor-pointer"
              >
                <svg viewBox="0 0 20 20" fill="none" className="w-4 h-4 text-[#B44314]" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="3" width="6" height="6" rx="1" />
                  <rect x="11" y="3" width="6" height="6" rx="1" />
                  <rect x="3" y="11" width="6" height="6" rx="1" />
                  <rect x="11" y="11" width="6" height="6" rx="1" />
                </svg>
                Dashboard
              </button>
              <div className="h-10 w-10 rounded-full bg-[#ECE8DD] border border-[#D5D0C3] flex items-center justify-center font-semibold text-[#1A1C19] text-sm">
                M
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="flex-1 mx-auto w-[92%] max-w-[1680px] px-4 py-7 sm:py-9">
        {/* Stepper Bar (Panels 2, 3, 4) */}
        {view !== "panel1" && (
          <div className="mb-6 sm:mb-8 print:hidden">
            <div className="flex items-center justify-center gap-2 sm:gap-7 text-xs sm:text-sm font-medium">
              {(
                [
                  { id: "panel1" as PanelView, n: 1, label: "Describe" },
                  { id: "panel2" as PanelView, n: 2, label: "Review" },
                  { id: "panel3" as PanelView, n: 3, label: "Results" },
                ] as const
              ).map((step, i) => {
                const activeStep = view === "panel2" ? 2 : 3;
                const done = step.n < activeStep;
                const active = step.n === activeStep;
                return (
                  <div key={step.id} className="flex items-center gap-2 sm:gap-7">
                    <button
                      type="button"
                      onClick={() => goView(step.id)}
                      className="flex items-center gap-1.5 sm:gap-2.5 cursor-pointer"
                    >
                      <span
                        className={`h-7 w-7 sm:h-8 sm:w-8 rounded-full font-mono text-xs sm:text-sm font-bold flex items-center justify-center ${
                          done || active
                            ? "bg-[#1B5E3F] text-white"
                            : "border border-[#D1D3CB] bg-white text-[#6B7280]"
                        }`}
                      >
                        {done ? "✓" : step.n}
                      </span>
                      <span className={active ? "font-bold text-[#1A1C19]" : "text-[#4B5563]"}>
                        {step.label}
                      </span>
                    </button>
                    {i < 2 && <span className="w-6 sm:w-28 h-px bg-[#D1D3CB]" />}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PANEL 1: HERO + 3-SHEET PAPERCLIP REPORT + ANALYZE CARD */}
        {view === "panel1" && (
          <section>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pb-4">
              <div className="lg:col-span-6 space-y-7">
                <h1 className="font-serif-display text-5xl lg:text-[66px] 2xl:text-[78px] font-bold tracking-tight text-[#1A1C19] leading-[1.03]">
                  Cut your LLM
                  <br />
                  API bill by{" "}
                  <span className="relative inline-block text-[#B44314]">
                    70–95%.
                    <svg viewBox="0 0 240 16" fill="none" className="absolute -bottom-2.5 left-0 w-full h-4">
                      <path d="M3 11.5C68 3.5 168 2.5 236 8.5" stroke="#B44314" strokeWidth="4.5" strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>
                <p className="text-[19px] 2xl:text-[21px] text-[#2D302C] leading-[1.58] max-w-[620px]">
                  Paste your workload in plain English. Get a data-backed optimization plan with model recommendations, cost breakdown and actionable savings.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-1">
                  <div className="flex items-start gap-3.5">
                    <div className="h-11 w-11 rounded-lg bg-[#F7ECE3] border border-[#EAD4C0] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-[#B44314]" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                      </svg>
                    </div>
                    <div>
                      <strong className="block text-[#1A1C19] font-bold text-[15px] leading-tight">Optimize costs</strong>
                      <span className="text-[#4B5563] text-[13.5px]">without quality loss</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5">
                    <div className="h-11 w-11 rounded-lg bg-[#F7ECE3] border border-[#EAD4C0] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-[#B44314]" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 2L2 7l10 5 10-5-10-5z" />
                        <path d="M2 17l10 5 10-5" />
                        <path d="M2 12l10 5 10-5" />
                      </svg>
                    </div>
                    <div>
                      <strong className="block text-[#1A1C19] font-bold text-[15px] leading-tight">Data-driven</strong>
                      <span className="text-[#4B5563] text-[13.5px]">recommendations</span>
                    </div>
                  </div>
                  <div className="flex items-start gap-3.5">
                    <div className="h-11 w-11 rounded-lg bg-[#F7ECE3] border border-[#EAD4C0] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-[#B44314]" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 3v18h18" />
                        <rect x="7" y="13" width="3" height="5" />
                        <rect x="12" y="9" width="3" height="9" />
                        <rect x="17" y="5" width="3" height="13" />
                      </svg>
                    </div>
                    <div>
                      <strong className="block text-[#1A1C19] font-bold text-[15px] leading-tight">Actionable savings</strong>
                      <span className="text-[#4B5563] text-[13.5px]">for your team</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Live 3-Sheet Stacked Paperclip Report Preview */}
              <div className="lg:col-span-6 flex justify-center lg:justify-end">
                <div className="relative w-full max-w-[620px] py-4 sm:py-5 px-1 sm:pr-3 group">
                  <div className="sheet-shadow absolute inset-x-1 sm:inset-x-0 top-4 sm:top-5 bottom-4 sm:bottom-5 bg-[#EAE4D4] border border-[#C9C3B3] rounded -rotate-2 -translate-x-1 sm:-rotate-6 sm:-translate-x-4 translate-y-2 sm:translate-y-3 transition-transform duration-300 group-hover:-rotate-5" />
                  <div className="sheet-shadow absolute inset-x-1 sm:inset-x-0 top-4 sm:top-5 bottom-4 sm:bottom-5 bg-[#F3EFE2] border border-[#D2CCC0] rounded -rotate-1 sm:-rotate-2 -translate-x-0.5 sm:-translate-x-2 translate-y-1 sm:translate-y-1.5 transition-transform duration-300 group-hover:-rotate-1" />

                  <div className="paper-card rounded-md p-5 sm:p-10 rotate-1 sm:rotate-2 relative z-10 transition-transform duration-300 group-hover:rotate-1">
                    <svg viewBox="0 0 36 74" fill="none" className="w-9 h-18 absolute -top-7 right-12 z-20 drop-shadow-sm">
                      <path
                        d="M24 20V50C24 56.6 18.6 62 12 62C5.4 62 2 56.6 2 50V15C2 7.3 8.3 1 16 1C23.7 1 30 7.3 30 15V43C30 47.4 26.4 51 22 51C17.6 51 14 47.4 14 43V17"
                        stroke="#A64B17"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M24 20V50C24 56.6 18.6 62 12 62C5.4 62 2 56.6 2 50V15C2 7.3 8.3 1 16 1"
                        stroke="#D97B43"
                        strokeWidth="1"
                        strokeLinecap="round"
                        opacity="0.65"
                      />
                    </svg>

                    <div className="pb-3.5 border-b border-[#E5E0D4] flex items-center justify-between gap-2">
                      <h2 className="font-serif-display text-[30px] font-bold text-[#1A1C19] leading-none">
                        Optimization Report
                      </h2>
                      <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#F5F2E9] border border-[#D5D0C3] text-[#5C5E58]">
                        SAMPLE
                      </span>
                    </div>
                    <p className="font-mono text-xs uppercase tracking-wider text-[#5C5E58] mt-4">
                      ILLUSTRATIVE SAVINGS PREVIEW
                    </p>
                    <div className="flex items-center justify-between mt-1.5 pb-5 border-b border-[#E2DDD0]">
                      <div className="flex items-baseline gap-2">
                        <span className="text-5xl sm:text-[54px] font-extrabold tracking-tight tabular-nums text-[#1B5E3F] leading-none">
                          $8,232
                        </span>
                        <span className="text-[20px] font-medium text-[#4B5563]">/ year</span>
                      </div>
                      <span className="rounded-md bg-[#FBEAE0] border border-[#F3C6AA] px-3.5 py-1.5 font-mono text-base font-bold text-[#B44314]">
                        &darr; 98%
                      </span>
                    </div>

                    <div className="mt-5 space-y-3 text-[15px]">
                      {[
                        { label: "Model switch", pct: 78 },
                        { label: "Prompt caching", pct: 12 },
                        { label: "Batch processing", pct: 7 },
                        { label: "Smart routing", pct: 3 },
                      ].map((item) => (
                        <div key={item.label} className="grid grid-cols-12 items-center gap-3">
                          <span className="col-span-5 text-[#2D302C] font-medium">{item.label}</span>
                          <div className="col-span-5 h-3 bg-[#EAE6DA] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#3A7D5C] rounded-full"
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                          <span className="col-span-2 text-right font-mono font-bold text-[#1A1C19]">
                            {item.pct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Inline Analyze Card */}
            <div
              ref={analyzeCardRef}
              className={`max-w-[1480px] mx-auto -mt-2 relative z-20 paper-card rounded-xl p-7 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-9 items-center transition-all duration-500 ${
                demoStep === "typing" ? "demo-zoom-soft" : ""
              }`}
            >
              <div className="lg:col-span-8 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="text-[#B44314] text-2xl leading-none mt-0.5">&#10022;</span>
                    <div>
                      <h2 className="font-serif-display text-[25px] font-bold text-[#1A1C19] leading-tight">
                        Analyze your AI workload
                      </h2>
                      <p className="text-[14.5px] text-[#4B5563] mt-0.5">
                        Tell us about your use case, models, request volumes, or just describe what you&apos;re building.
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#6B7280] shrink-0">
                    {plainText.length}/{MAX_INTAKE_CHARS}
                  </span>
                </div>

                <textarea
                  ref={demoTextareaRef}
                  rows={3}
                  maxLength={MAX_INTAKE_CHARS}
                  value={plainText}
                  onChange={(e) => {
                    setPlainText(e.target.value);
                    setActiveExample("");
                  }}
                  placeholder="Describe your models, monthly requests, and avg input/output tokens..."
                  className="w-full rounded-lg border border-[#D5D0C3] bg-white p-4 text-[15.5px] leading-relaxed text-[#1A1C19] shadow-xs focus:border-[#B44314] focus:ring-2 focus:ring-[#B44314]/15 focus:outline-none transition"
                />

                <div className="flex flex-wrap items-center gap-2.5 text-sm">
                  <span className="text-[#4B5563] font-semibold">&#128161; Try an example:</span>
                  {EXAMPLES.map((ex) => {
                    const active = activeExample === ex.id;
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleSelectExample(ex.id)}
                        className={`rounded-md border px-3.5 py-1.5 text-[13.5px] font-medium transition cursor-pointer ${
                          active
                            ? "border-[#B44314] bg-[#FBEAE0] text-[#9A3412]"
                            : "border-[#D5D0C3] bg-[#F5F2E9] hover:border-[#1A1C19]"
                        }`}
                      >
                        {ex.label}
                      </button>
                    );
                  })}
                </div>

                {intakeNotice && (
                  <p className="text-sm text-[#B44314] font-medium">{intakeNotice}</p>
                )}

                <div className="flex flex-wrap justify-center sm:justify-start gap-3.5 pt-1">
                  <button
                    ref={demoParseBtnRef}
                    type="button"
                    onClick={handleParseWorkload}
                    disabled={isParsing}
                    className={`rounded-lg bg-[#B44314] hover:bg-[#9A3412] disabled:opacity-60 px-8 py-3 text-[15.5px] font-semibold text-white shadow-sm hover:shadow transition cursor-pointer ${
                      demoStep === "zoom-parse" ? "demo-spotlight" : ""
                    } ${demoStep === "click-parse" ? "demo-click-press" : ""}`}
                  >
                    &#10022; {isParsing ? "Parsing Workload..." : "Parse My Workload →"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIntakeNotice(null);
                      goView("panel2");
                    }}
                    className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-7 py-3 text-[15.5px] font-semibold text-[#1A1C19] shadow-xs transition cursor-pointer"
                  >
                    &#9998; Enter Manually
                  </button>
                </div>
              </div>

              <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#E2DDD0] pt-5 lg:pt-0 lg:pl-8">
                <div className="relative space-y-6 text-sm">
                  <div className="absolute left-3.5 top-3.5 bottom-5 w-px bg-[#D8D4C8]" aria-hidden="true" />
                  <div className="relative flex gap-4">
                    <span className="relative z-10 h-7 w-7 shrink-0 rounded-full bg-[#1B5E3F] text-white font-mono text-xs font-bold flex items-center justify-center shadow-xs">
                      1
                    </span>
                    <div>
                      <strong className="text-[#1A1C19] text-[15px] block">Describe your workload</strong>
                      <span className="text-[#4B5563] text-[13.5px]">Paste in plain English or use an example.</span>
                    </div>
                  </div>
                  <div className="relative flex gap-4">
                    <span className="relative z-10 h-7 w-7 shrink-0 rounded-full border border-[#C9C3B3] bg-white text-[#374151] font-mono text-xs font-bold flex items-center justify-center">
                      2
                    </span>
                    <div>
                      <strong className="text-[#1A1C19] text-[15px] block">Review &amp; confirm</strong>
                      <span className="text-[#4B5563] text-[13.5px]">We extract key details and you can edit them.</span>
                    </div>
                  </div>
                  <div className="relative flex gap-4">
                    <span className="relative z-10 h-7 w-7 shrink-0 rounded-full border border-[#C9C3B3] bg-white text-[#374151] font-mono text-xs font-bold flex items-center justify-center">
                      3
                    </span>
                    <div>
                      <strong className="text-[#1A1C19] text-[15px] block">Get your optimization plan</strong>
                      <span className="text-[#4B5563] text-[13.5px]">See potential savings, model recommendations and next steps.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* PANEL 2: STEP 2 — REVIEW YOUR INFERRED WORKLOAD */}
        {view === "panel2" && (
          <section className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-4 space-y-5 pt-2">
              <span className="inline-block font-mono text-xs uppercase tracking-wider border border-[#C5CBBF] bg-[#EEF1EA] px-3.5 py-1 rounded text-[#2E4F3E] font-semibold">
                LLM COST OPTIMIZER
              </span>
              <h2 className="font-serif-display text-4xl xl:text-[46px] font-bold tracking-tight leading-[1.08] text-[#1A1C19]">
                Turn your
                <br />
                LLM workload
                <br />
                into <em className="text-[#B44314] italic font-bold">real savings.</em>
              </h2>
              <p className="text-[16px] text-[#374151] leading-relaxed">
                We parse your workload with AI, extract key usage details, and build a personalized cost optimization plan in seconds.
              </p>
              <ul className="space-y-3 text-[15.5px] text-[#1A1C19] pt-1">
                <li className="flex items-center gap-3">
                  <span className="h-5 w-5 rounded-full border border-[#1B5E3F] text-[#1B5E3F] text-xs font-bold flex items-center justify-center">&#10003;</span>
                  Plain-English workload input
                </li>
                <li className="flex items-center gap-3">
                  <span className="h-5 w-5 rounded-full border border-[#1B5E3F] text-[#1B5E3F] text-xs font-bold flex items-center justify-center">&#10003;</span>
                  AI-powered extraction
                </li>
                <li className="flex items-center gap-3">
                  <span className="h-5 w-5 rounded-full border border-[#1B5E3F] text-[#1B5E3F] text-xs font-bold flex items-center justify-center">&#10003;</span>
                  Editable, verified values
                </li>
                <li className="flex items-center gap-3">
                  <span className="h-5 w-5 rounded-full border border-[#1B5E3F] text-[#1B5E3F] text-xs font-bold flex items-center justify-center">&#10003;</span>
                  Actionable cost savings
                </li>
              </ul>
            </div>

            <div className="lg:col-span-8 paper-card rounded-xl p-7 sm:p-9 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2DDD0] pb-5">
                <div className="flex items-start gap-3.5">
                  <div className="h-10 w-10 rounded-lg bg-[#FFF7ED] border border-[#F3C6AA] flex items-center justify-center shrink-0 text-[#B44314] font-bold text-lg">
                    &#128203;
                  </div>
                  <div>
                    <h2 className="font-serif-display text-[28px] font-bold text-[#1A1C19] leading-tight">
                      Review your inferred workload
                    </h2>
                    <p className="text-[14.5px] text-[#4B5563] mt-0.5">
                      Review or edit the extracted details below before calculating your optimization plan.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {lines.map((l, idx) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setSelectedLineIdx(idx)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        idx === safeLineIdx
                          ? "border-[#1B5E3F] bg-[#ECFDF5] text-[#1B5E3F]"
                          : "border-[#D5D0C3] bg-white text-[#4B5563]"
                      }`}
                    >
                      {l.label || `Workload #${idx + 1}`}
                    </button>
                  ))}
                  {lines.length < WORKLOAD_LIMITS.MAX_LINES && (
                    <button
                      type="button"
                      onClick={addWorkloadLine}
                      className="rounded-md border border-dashed border-[#B44314] px-3 py-1.5 text-xs font-semibold text-[#B44314] cursor-pointer"
                    >
                      + Add workload
                    </button>
                  )}
                </div>
              </div>

              {intakeNotice && (
                <div className="rounded-lg bg-[#FFF7ED] border border-[#F3C6AA] px-4 py-3 text-sm text-[#9A3412]">
                  {intakeNotice}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                {/* Left sub-card: Parsing Checklist */}
                <div
                  ref={demoChecklistRef}
                  className="md:col-span-5 rounded-xl border border-[#D8D4C8] bg-[#FAF8F2]/80 p-6 flex flex-col justify-between space-y-5"
                >
                  <div className="text-center space-y-3 pt-2">
                    <div className="relative mx-auto h-16 w-16 flex items-center justify-center">
                      <div
                        className={`absolute inset-0 rounded-full border-[3px] border-[#EAE4D4] ${
                          isParsing ? "border-t-[#B44314] spin-ring" : "border-[#1B5E3F]"
                        }`}
                      />
                      <span className={`text-2xl ${isParsing ? "text-[#B44314]" : "text-[#1B5E3F]"}`}>
                        {isParsing ? "✦" : "✓"}
                      </span>
                    </div>
                    <h3 className="font-serif-display font-bold text-xl text-[#1A1C19]">
                      {isParsing ? "Parsing your workload..." : "Workload ready"}
                    </h3>
                    <p className="text-[13.5px] text-[#4B5563]">
                      {isParsing
                        ? "Analyzing your description to extract usage, tokens, caching and batching signals."
                        : "Usage, token ratios, caching, and batching signals are ready for review."}
                    </p>
                  </div>

                  <ul className="space-y-3 text-[14px] text-[#374151]">
                    {[
                      "Understanding use case",
                      "Extracting usage and token volumes",
                      "Detecting caching and batching",
                      "Estimating cost inputs",
                      "Ready for your review",
                    ].map((label, idx) => {
                      const activeStep = isParsing ? 2 : demoRunning ? demoChecklistCount : 5;
                      const done = idx + 1 <= activeStep;
                      const current = idx + 1 === activeStep + 1;
                      return (
                        <li
                          key={label}
                          className={`flex items-center gap-3 transition-all duration-300 ${
                            done || current ? "font-medium text-[#1A1C19]" : "text-[#6B7280]"
                          }`}
                        >
                          <span
                            className={`h-5 w-5 shrink-0 rounded-full text-[11px] font-bold flex items-center justify-center transition-all ${
                              done
                                ? "bg-[#1B5E3F] text-white"
                                : current
                                  ? "border-2 border-[#B44314] border-t-transparent spin-ring"
                                  : "border border-[#D5D0C3] bg-white"
                            }`}
                          >
                            {done ? "✓" : ""}
                          </span>
                          {label}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Right sub-card: Extracted Workload Details */}
                <div
                  ref={demoExtractedRef}
                  className={`md:col-span-7 rounded-xl border border-[#D8D4C8] bg-white p-6 space-y-4 relative transition-all duration-500 ${
                    demoStep === "extracting" ? "demo-zoom-soft" : ""
                  }`}
                >
                  <span
                    className="hidden md:flex absolute -left-4 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full border border-[#D8D4C8] bg-[#FAF8F2] items-center justify-center font-mono text-xs font-bold text-[#B44314] shadow-xs"
                    aria-hidden="true"
                  >
                    &raquo;
                  </span>
                  <div className="flex items-center justify-between border-b border-[#E5E0D4] pb-3">
                    <strong className="font-serif-display text-lg text-[#1A1C19] flex items-center gap-2">
                      <span className="text-[#B44314]">&#9776;</span> Extracted workload details
                    </strong>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleParseWorkload}
                        disabled={isParsing}
                        className="rounded-md border border-[#D5D0C3] bg-[#FAF8F2] hover:border-[#1A1C19] px-3 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        &#8635; Re-parse
                      </button>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeWorkloadLine(safeLineIdx)}
                          className="rounded-md border border-[#D5D0C3] bg-[#FAF8F2] hover:border-[#B44314] hover:text-[#B44314] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {currentLine && (
                    <div className="space-y-3 text-[14px]">
                      <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2.5">
                        <label className="sm:col-span-5 text-[#374151] font-medium">Workload name</label>
                        <input
                          type="text"
                          value={currentLine.label}
                          onChange={(e) => updateLine(safeLineIdx, { label: e.target.value })}
                          className="sm:col-span-5 rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                        />
                        <span className="sm:col-span-2 w-fit sm:w-auto text-center rounded bg-[#F5F2E9] border border-[#D5D0C3] px-2 py-1 font-mono text-[10px] font-semibold text-[#5C5E58]">
                          {lines.length} LINE{lines.length > 1 ? "S" : ""}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2.5">
                        <label className="sm:col-span-5 text-[#374151] font-medium">Current provider &amp; model</label>
                        <div className="sm:col-span-5 grid grid-cols-2 gap-1.5">
                          <select
                            value={currentLine.provider}
                            onChange={(e) => {
                              const prov = e.target.value as ProviderId;
                              const firstModel = MODELS.find((m) => m.provider === prov) ?? MODELS[0];
                              updateLine(safeLineIdx, { provider: prov, modelId: firstModel.id });
                            }}
                            className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 text-[13px]"
                          >
                            {PROVIDERS.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                          <select
                            value={currentLine.modelId}
                            onChange={(e) => updateLine(safeLineIdx, { modelId: e.target.value })}
                            className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 text-[13px]"
                          >
                            {MODELS.filter((m) => m.provider === currentLine.provider).map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <span className="sm:col-span-2 w-fit sm:w-auto text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("modelId") ? "INFERRED" : "MODEL"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2.5">
                        <label className="sm:col-span-5 text-[#374151] font-medium">Workload type</label>
                        <select
                          value={currentLine.taskType}
                          onChange={(e) => updateLine(safeLineIdx, { taskType: e.target.value as TaskType })}
                          className="sm:col-span-5 rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                        >
                          {(Object.keys(TASK_LABELS) as TaskType[]).map((t) => (
                            <option key={t} value={t}>
                              {TASK_LABELS[t]}
                            </option>
                          ))}
                        </select>
                        <span className="sm:col-span-2 w-fit sm:w-auto text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("taskType") ? "INFERRED" : "TASK"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2.5">
                        <label className="sm:col-span-5 text-[#374151] font-medium">Monthly requests</label>
                        <input
                          type="number"
                          min={0}
                          value={currentLine.monthlyRequests}
                          onChange={(e) => updateLine(safeLineIdx, { monthlyRequests: Number(e.target.value) })}
                          className="sm:col-span-5 rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 font-mono tabular-nums text-[14px]"
                        />
                        <span className="sm:col-span-2 w-fit sm:w-auto text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("monthlyRequests") ? "INFERRED" : "VOL"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2.5">
                        <label className="sm:col-span-5 text-[#374151] font-medium">Avg. input / output tokens</label>
                        <div className="sm:col-span-5 grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            min={0}
                            value={currentLine.avgInputTokens}
                            onChange={(e) => updateLine(safeLineIdx, { avgInputTokens: Number(e.target.value) })}
                            className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                            title="Avg input tokens per request"
                          />
                          <input
                            type="number"
                            min={0}
                            value={currentLine.avgOutputTokens}
                            onChange={(e) => updateLine(safeLineIdx, { avgOutputTokens: Number(e.target.value) })}
                            className="rounded-md border border-[#1B5E3F] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                            title="Avg output tokens per request"
                          />
                        </div>
                        <span className="sm:col-span-2 w-fit sm:w-auto text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          TOKENS
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2.5">
                        <label className="sm:col-span-5 text-[#374151] font-medium">Repeated prefix / Batch %</label>
                        <div className="sm:col-span-5 grid grid-cols-2 gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={95}
                            value={currentLine.repeatedPrefixPct}
                            onChange={(e) => updateLine(safeLineIdx, { repeatedPrefixPct: Number(e.target.value) })}
                            className="rounded-md border border-[#1B5E3F] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                            title="Repeated prefix % (cacheable)"
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={currentLine.batchEligiblePct}
                            onChange={(e) => updateLine(safeLineIdx, { batchEligiblePct: Number(e.target.value) })}
                            className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                            title="24h batch eligible %"
                          />
                        </div>
                        <span className="sm:col-span-2 w-fit sm:w-auto text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          LEVERS
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2.5">
                        <label className="sm:col-span-5 text-[#374151] font-medium">Quality tolerance</label>
                        <select
                          value={currentLine.quality}
                          onChange={(e) => updateLine(safeLineIdx, { quality: e.target.value as QualityTier })}
                          className="sm:col-span-5 rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                        >
                          <option value="frontier">Frontier (Max capability)</option>
                          <option value="good_enough">Balanced (Good enough)</option>
                          <option value="cheapest">Cheapest (High throughput)</option>
                        </select>
                        <span className="sm:col-span-2 w-fit sm:w-auto text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          TIER
                        </span>
                      </div>
                    </div>
                  )}

                  {validationError ? (
                    <div className="rounded-lg bg-[#FFF7ED] border border-[#B44314]/40 px-4 py-2.5 text-[13.5px] text-[#9A3412] flex items-center gap-2.5">
                      <span className="font-bold">!</span>
                      <span>{validationError}</span>
                    </div>
                  ) : (
                    <div className="rounded-lg bg-[#ECFDF5] border border-[#1B5E3F]/25 px-4 py-2.5 text-[13.5px] text-[#1B5E3F] flex items-center gap-2.5">
                      <span className="h-5 w-5 rounded-full bg-[#1B5E3F] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        &#10003;
                      </span>
                      <span>
                        <strong>All values look valid.</strong> Confirm below to reveal your cost optimization report.
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => goView("panel1")}
                    className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-6 py-2.5 text-[15px] font-medium cursor-pointer"
                  >
                    &larr; Back
                  </button>
                  {isParsing && (
                    <button
                      type="button"
                      onClick={cancelParsing}
                      className="rounded-lg border border-[#B44314]/50 bg-[#FFF7ED] hover:bg-[#FBEAE0] px-4 py-2.5 text-sm font-semibold text-[#9A3412] cursor-pointer"
                    >
                      Cancel Parsing
                    </button>
                  )}
                </div>
                <button
                  ref={demoCalcBtnRef}
                  type="button"
                  disabled={isParsing || Boolean(validationError)}
                  onClick={() => {
                    setConfirmed(true);
                    navigateToView("panel3");
                    setChartReveal(false);
                    window.setTimeout(() => setChartReveal(true), 60);
                  }}
                  className={`rounded-lg bg-[#B44314] hover:bg-[#9A3412] disabled:opacity-50 px-8 py-3 text-[15.5px] font-semibold text-white shadow-sm cursor-pointer transition ${
                    demoStep === "zoom-calc" ? "demo-spotlight" : ""
                  } ${demoStep === "click-calc" ? "demo-click-press" : ""}`}
                >
                  Confirm &amp; Calculate Savings &rarr;
                </button>
              </div>
            </div>
          </section>
        )}

        {/* PANEL 3: STEP 3 — FULL OPTIMIZATION REPORT + DONUT CHART */}
        {view === "panel3" && panel3Skeleton && (
          <section className="w-full paper-card rounded-xl p-8 sm:p-10 space-y-7 animate-pulse">
            <div className="flex justify-between items-start gap-4">
              <div className="space-y-3">
                <div className="h-3 w-44 bg-[#E5E0D4] rounded" />
                <div className="h-12 w-96 bg-[#E5E0D4] rounded" />
                <div className="h-4 w-72 bg-[#EEEAE0] rounded" />
              </div>
              <div className="flex gap-4">
                <div className="h-20 w-36 bg-[#ECFDF5] border border-[#D8D4C8] rounded-xl" />
                <div className="h-20 w-36 bg-white border border-[#D8D4C8] rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="h-24 bg-white border border-[#D8D4C8] rounded-xl" />
              <div className="h-24 bg-white border border-[#D8D4C8] rounded-xl" />
              <div className="h-24 bg-[#ECFDF5] border border-[#D8D4C8] rounded-xl" />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
              <div className="lg:col-span-6 h-64 bg-white border border-[#D8D4C8] rounded-xl" />
              <div className="lg:col-span-6 h-64 bg-white border border-[#D8D4C8] rounded-xl" />
            </div>
          </section>
        )}

        {view === "panel3" && !panel3Skeleton && (
          <section className="w-full paper-card rounded-xl p-5 sm:p-10 space-y-6 sm:space-y-7 animate-demo-pop">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-widest text-[#B44314] font-semibold">
                  YOUR OPTIMIZATION REPORT
                </p>
                <h2 className="font-serif-display text-3xl sm:text-[52px] font-bold text-[#1A1C19] mt-1 leading-tight">
                  Save{" "}
                  <span className="text-[#1B5E3F] font-sans font-extrabold tracking-tight tabular-nums">
                    {formatUsd(report.annualSavings)}
                  </span>{" "}
                  per year
                </h2>
                <p className="text-sm sm:text-[16px] text-[#4B5563] mt-1">
                  A {reductionPct}% reduction in your LLM costs, with comparable quality.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex gap-3 sm:gap-4 w-full sm:w-auto">
                <div className="rounded-xl bg-[#ECFDF5] border border-[#1B5E3F]/25 px-3.5 py-2.5 sm:px-6 sm:py-3.5 flex items-center gap-2.5 sm:gap-3.5">
                  <span className="text-xl sm:text-2xl text-[#1B5E3F]">&#127807;</span>
                  <div>
                    <span className="text-[#374151] block text-[11px] sm:text-xs font-medium">Cost reduction</span>
                    <strong className="font-sans text-2xl sm:text-3xl font-extrabold text-[#1B5E3F]">{reductionPct}%</strong>
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-[#D5D0C3] px-3.5 py-2.5 sm:px-6 sm:py-3.5 flex items-center gap-2.5 sm:gap-3.5">
                  <span className="text-xl sm:text-2xl text-[#1B5E3F]">&#9643;&#9641;</span>
                  <div>
                    <span className="text-[#374151] block text-[11px] sm:text-xs font-medium">Confidence</span>
                    <strong className="text-xl sm:text-2xl font-bold text-[#1A1C19]">
                      {report.savingsTier === "high_savings" ? "High" : "Solid"}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
              <div className="md:col-span-3 rounded-xl border border-[#D5D0C3] bg-white p-5">
                <span className="text-sm text-[#4B5563] block">Current monthly cost</span>
                <strong className="font-sans text-3xl font-extrabold tabular-nums text-[#1A1C19] mt-1 block">
                  {formatUsd(report.currentMonthlySpend)}
                </strong>
              </div>
              <div className="hidden md:flex md:col-span-1 justify-center text-2xl text-[#4B5563] font-bold">
                &rarr;
              </div>
              <div className="md:col-span-3 rounded-xl border border-[#D5D0C3] bg-white p-5">
                <span className="text-sm text-[#4B5563] block">Optimized monthly cost</span>
                <strong className="font-sans text-3xl font-extrabold tabular-nums text-[#1B5E3F] mt-1 block">
                  {formatUsd(report.optimizedMonthlySpend)}
                </strong>
              </div>
              <div className="md:col-span-4 rounded-xl border border-[#1B5E3F]/30 bg-[#ECFDF5] p-5 relative">
                <span className="text-sm text-[#1A1C19] font-medium block">Annual savings</span>
                <strong className="font-sans text-3xl font-extrabold tabular-nums text-[#1B5E3F] mt-1 inline-block border-b-2 border-[#B44314]/60 pb-0.5">
                  {formatUsd(report.annualSavings)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
              <div
                ref={demoChartRef}
                className="lg:col-span-6 rounded-xl border border-[#D5D0C3] bg-white p-6 space-y-5"
              >
                <h3 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                  Savings by optimization lever
                </h3>
                <div className="flex flex-col sm:flex-row items-center gap-7">
                  <svg viewBox="0 0 120 120" className="w-44 h-44 shrink-0">
                    <circle cx="60" cy="60" r="46" fill="none" stroke="#EEEFE9" strokeWidth="15" />
                    {donutSlices.map((s) => (
                      <circle
                        key={s.label}
                        cx="60"
                        cy="60"
                        r="46"
                        fill="none"
                        stroke={s.color}
                        strokeWidth="15"
                        strokeDasharray={`${chartReveal ? s.len : 0} ${C}`}
                        strokeDashoffset={-s.offset}
                        transform="rotate(-90 60 60)"
                        className="transition-all duration-700 ease-out"
                      />
                    ))}
                    <text x="60" y="56" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontSize="18" fontWeight="800" fill="#1B5E3F">
                      {chartReveal ? `${reductionPct}%` : "0%"}
                    </text>
                    <text x="60" y="69" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontSize="8" fill="#4B5563">
                      Total
                    </text>
                    <text x="60" y="79" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontSize="8" fill="#4B5563">
                      Reduction
                    </text>
                  </svg>

                  <div className="flex-1 w-full space-y-3 text-[14.5px]">
                    {leverBreakdown.map((item) => (
                      <div key={item.label}>
                        <div className="flex justify-between mb-1">
                          <span>{item.label}</span>
                          <strong className="font-mono">
                            {formatUsd(item.amount)}/mo ({item.pct}%)
                          </strong>
                        </div>
                        <div className="h-2.5 bg-[#EEEFE9] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700 ease-out"
                            style={{
                              width: chartReveal ? `${Math.max(3, item.pct)}%` : "0%",
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-xl border border-[#D5D0C3] bg-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Recommended model setup
                  </h3>
                  {report.lines.length > 1 && (
                    <span className="font-mono text-xs text-[#6B7280]">
                      Showing: {currentLineResult?.label}
                    </span>
                  )}
                </div>
                <div className="space-y-3 text-[14.5px]">
                  {(currentLineResult?.topThreeOptions ?? []).map((opt, idx) => {
                    const base = currentLineResult?.currentMonthlyCost || 1;
                    const optPct = Math.max(0, Math.round(((base - opt.monthlyCost) / base) * 100));
                    const isBest = idx === 0;
                    return (
                      <div
                        key={opt.modelId}
                        className={`rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 relative ${
                          isBest
                            ? "border-2 border-[#1B5E3F] bg-[#ECFDF5]/60"
                            : "border border-[#D5D0C3] bg-[#FDFDF8]"
                        }`}
                      >
                        {isBest && (
                          <span className="absolute -top-2.5 right-4 rounded-full bg-[#1B5E3F] text-white text-[10.5px] font-semibold px-2.5 py-0.5">
                            &#9733; Best choice
                          </span>
                        )}
                        <div>
                          <strong className="text-base text-[#1A1C19] block">{opt.name}</strong>
                          <span className="text-[#4B5563] text-xs">
                            {opt.providerName} &middot; {opt.tradeOff}
                          </span>
                        </div>
                        <div className="flex items-center gap-6 shrink-0">
                          <div className="text-right">
                            <span className="text-xs text-[#6B7280] block">Est. cost / month</span>
                            <strong className="font-mono text-base">{formatUsd(opt.monthlyCost)}</strong>
                          </div>
                          <span className="font-mono text-[#1B5E3F] font-bold text-base">
                            &darr; {optPct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#ECFDF5] border border-[#1B5E3F]/25 p-5">
              <div className="max-w-3xl text-[15px] text-[#1A1C19]">
                <strong className="text-base block mb-0.5">
                  Independent savings: {formatUsd(report.monthlySavings)}/mo ({formatUsd(report.annualSavings)}/yr)
                </strong>
                <span>
                  {currentLineResult?.reason ??
                    "Apply model downgrade, prompt caching, 24h batching, and quality-safe routing."}
                </span>
                <span className="block text-xs text-[#1B5E3F] font-semibold mt-1">
                  + Optional Meterline Gateway (-20%): saves an extra {formatUsd(report.meterlineMonthlySavings)}/mo &rarr;{" "}
                  {formatUsd(report.withMeterlineMonthlySpend)}/mo ({formatUsd(report.withMeterlineAnnualSavings)}/yr total).
                </span>
              </div>
              <div className="flex flex-wrap gap-3 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => goView("panel1")}
                  className="w-full sm:w-auto rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-5 py-3 text-[15px] font-semibold cursor-pointer"
                >
                  &#9998; Try It Yourself
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportTab("comparison");
                    goView("panel4");
                  }}
                  className="w-full sm:w-auto rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-5 py-3 text-[15px] font-semibold cursor-pointer"
                >
                  Model Comparison
                </button>
                <button
                  type="button"
                  onClick={() => goView("panel4")}
                  className="w-full sm:w-auto rounded-lg bg-[#B44314] hover:bg-[#9A3412] px-8 py-3 text-[15.5px] font-semibold text-white shadow-sm cursor-pointer"
                >
                  Save &amp; Share Report &rarr;
                </button>
              </div>
            </div>

            <div className="border-t border-[#E2DDD0] pt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#4B5563]">
              <strong className="text-[#1A1C19]">&#9432; Assumptions &amp; Details</strong>
              <span>{lines.length} workload line{lines.length > 1 ? "s" : ""}</span>
              <span>{formatCompact(totalMonthlyTokens)} monthly tokens</span>
              <span>5 sequential optimization levers</span>
              <span>40% context-ops routing split</span>
            </div>
          </section>
        )}

        {/* PANEL 4: SAVE, SHARE & GET THE REPORT SPLIT VIEW */}
        {view === "panel4" && (
          <section className="w-full grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
            {/* Left: 3-Sheet Stacked Paperclip Report Sheet */}
            <div className="lg:col-span-8 relative py-2 pl-2">
              <div className="sheet-shadow absolute inset-x-0 top-2 bottom-2 bg-[#EAE4D4] border border-[#C9C3B3] rounded-md -rotate-2 -translate-x-2 translate-y-2 print:hidden" />
              <div className="sheet-shadow absolute inset-x-0 top-2 bottom-2 bg-[#F3EFE2] border border-[#D2CCC0] rounded-md rotate-1 translate-x-1 translate-y-1 print:hidden" />

              <div className="paper-card rounded-md p-8 sm:p-10 relative z-10 space-y-6">
                <svg viewBox="0 0 36 74" fill="none" className="w-8 h-16 absolute -top-6 left-12 z-20 drop-shadow-sm print:hidden">
                  <path
                    d="M24 20V50C24 56.6 18.6 62 12 62C5.4 62 2 56.6 2 50V15C2 7.3 8.3 1 16 1C23.7 1 30 7.3 30 15V43C30 47.4 26.4 51 22 51C17.6 51 14 47.4 14 43V17"
                    stroke="#A64B17"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </svg>

                <span className="inline-block font-mono text-xs uppercase tracking-wider bg-[#FFF7ED] text-[#B44314] px-3.5 py-1 rounded-full font-semibold">
                  YOUR OPTIMIZATION REPORT
                </span>
                <div className="hidden sm:flex items-center gap-2 absolute top-8 right-9 -rotate-12">
                  <svg viewBox="0 0 42 20" fill="none" className="w-10 h-5 text-[#B44314]/45">
                    <path d="M2 5C9 2 16 8 23 5C30 2 35 7 40 5" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M2 10C9 7 16 13 23 10C30 7 35 12 40 10" stroke="currentColor" strokeWidth="1.5" />
                    <path d="M2 15C9 12 16 18 23 15C30 12 35 17 40 15" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                  <span className="border-2 border-[#B44314]/65 text-[#B44314] font-mono text-xs font-bold px-3.5 py-1 rounded-xs bg-[#FDFCF7]">
                    OPTIMIZED
                  </span>
                </div>

                <div>
                  <h2 className="font-serif-display text-4xl sm:text-[44px] font-bold text-[#1A1C19] leading-tight">
                    Save{" "}
                    <span className="text-[#1B5E3F] font-sans font-extrabold tracking-tight tabular-nums">
                      {formatUsd(report.annualSavings)}
                    </span>{" "}
                    per year
                  </h2>
                  <p className="text-[15px] text-[#4B5563] mt-1">
                    A {reductionPct}% reduction in your LLM costs, with comparable quality.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-sm">
                  <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5">
                    <span className="text-[#6B7280] block text-xs">Current monthly cost</span>
                    <strong className="font-sans text-2xl font-extrabold">{formatUsd(report.currentMonthlySpend)}</strong>
                  </div>
                  <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5">
                    <span className="text-[#6B7280] block text-xs">Optimized monthly cost</span>
                    <strong className="font-sans text-2xl font-extrabold text-[#1B5E3F]">
                      {formatUsd(report.optimizedMonthlySpend)}
                    </strong>
                  </div>
                  <div className="rounded-lg border border-[#1B5E3F]/30 bg-[#ECFDF5] p-3.5">
                    <span className="text-[#1B5E3F] block text-xs">Annual savings</span>
                    <strong className="font-sans text-2xl font-extrabold text-[#1B5E3F]">
                      {formatUsd(report.annualSavings)}
                    </strong>
                  </div>
                  <div className="rounded-lg border border-[#D5D0C3] bg-[#ECFDF5] p-3.5">
                    <span className="text-[#1B5E3F] block text-xs">Potential reduction</span>
                    <strong className="font-sans text-2xl font-extrabold text-[#1B5E3F]">{reductionPct}%</strong>
                  </div>
                </div>

                {/* Interactive Tabs Content */}
                {reportTab === "comparison" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="rounded-lg border border-[#D8D4C8] bg-white p-5 space-y-2.5 text-[13.5px]">
                      <strong className="font-serif-display text-base text-[#1A1C19] block">
                        Savings by optimization lever
                      </strong>
                      {leverBreakdown.map((item) => (
                        <div key={item.label} className="grid grid-cols-12 items-center gap-2">
                          <span className="col-span-5">{item.label}</span>
                          <div className="col-span-5 h-2 bg-[#EEEFE9] rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.max(4, item.pct)}%`, backgroundColor: item.color }}
                            />
                          </div>
                          <strong className="col-span-2 text-right font-mono">{item.pct}%</strong>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-lg border border-[#D8D4C8] bg-white p-5 space-y-3 text-[13.5px]">
                      <strong className="font-serif-display text-base text-[#1A1C19] block">
                        Recommended model setup
                      </strong>
                      {report.lines.map((line) => (
                        <div key={line.id} className="flex justify-between items-center border-b border-[#EEEFE9] last:border-0 pb-2 last:pb-0 gap-2">
                          <span className="truncate">{line.label}</span>
                          <strong className="shrink-0">{line.recommendedModel.name}</strong>
                          <span className="font-mono font-bold shrink-0">{formatUsd(line.optimizedMonthlyCost)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {reportTab === "assumptions" && (
                  <div className="rounded-lg border border-[#D8D4C8] bg-white p-5 text-[13.5px] space-y-2 text-[#374151]">
                    <strong className="font-serif-display text-base text-[#1A1C19] block">Calculation Assumptions</strong>
                    <p>&bull; Sequential waterfall order: Model Downgrade &rarr; Prompt Caching &rarr; 24h Batching &rarr; 40% Context-Ops Routing &rarr; Meterline -20% Gateway.</p>
                    <p>&bull; Prompt caching applies a 75% discount on cacheable repeated input tokens not already cached.</p>
                    <p>&bull; 24h Batching applies a 50% discount on eligible async workloads.</p>
                  </div>
                )}

                {reportTab === "breakdown" && (
                  <div className="rounded-lg border border-[#D8D4C8] bg-white p-5 text-[13.5px] space-y-2">
                    <strong className="font-serif-display text-base text-[#1A1C19] block">Dollar Breakdown by Lever</strong>
                    {leverBreakdown.map((item) => (
                      <div key={item.label} className="flex justify-between border-b border-[#EEEFE9] last:border-0 pb-1.5 last:pb-0">
                        <span>{item.label} <span className="text-[#6B7280]">({item.detail})</span></span>
                        <strong className="font-mono text-[#1B5E3F]">{formatUsd(item.amount)}/mo</strong>
                      </div>
                    ))}
                  </div>
                )}

                {reportTab === "workload" && (
                  <div className="rounded-lg border border-[#D8D4C8] bg-white p-5 text-[13.5px] space-y-2">
                    <strong className="font-serif-display text-base text-[#1A1C19] block">Workload Summary</strong>
                    {lines.map((l) => (
                      <div key={l.id} className="flex flex-wrap justify-between border-b border-[#EEEFE9] last:border-0 pb-1.5 last:pb-0 gap-2">
                        <strong>{l.label}</strong>
                        <span className="font-mono text-xs text-[#4B5563]">
                          {l.monthlyRequests.toLocaleString()} req/mo &middot; {l.avgInputTokens} in / {l.avgOutputTokens} out &middot; {l.repeatedPrefixPct}% cache &middot; {l.batchEligiblePct}% batch
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-lg bg-[#ECFDF5] border border-[#1B5E3F]/25 p-4 text-[14px] text-[#1A1C19]">
                  <strong>Our recommendation:</strong>{" "}
                  {currentLineResult?.reason ??
                    "Switch primary traffic to the recommended model tier with prompt caching and 24h batching."}
                </div>

                <div className="border-t border-[#D8D4C8] pt-4 flex flex-wrap gap-8 text-sm font-medium text-[#4B5563] print:hidden">
                  {(
                    [
                      { id: "comparison" as ReportTab, label: "Model Comparison" },
                      { id: "assumptions" as ReportTab, label: "Assumptions" },
                      { id: "breakdown" as ReportTab, label: "Detailed Breakdown" },
                      { id: "workload" as ReportTab, label: "Workload Summary" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setReportTab(t.id)}
                      className={`pb-1.5 cursor-pointer ${
                        reportTab === t.id
                          ? "text-[#1A1C19] font-semibold border-b-2 border-[#B44314]"
                          : "hover:text-[#1A1C19]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Save & Share Lead Form */}
            <div className="lg:col-span-4 paper-card rounded-xl p-8 space-y-5 print:hidden">
              <div>
                <h3 className="font-serif-display text-2xl font-bold text-[#1A1C19]">
                  &#9992; Save, Share &amp; Get the Report
                </h3>
                <p className="text-[14.5px] text-[#4B5563] mt-1">
                  Keep a copy of your optimization report and share it with your team.
                </p>
              </div>

              <form onSubmit={handleSaveReport} className="space-y-4 text-[14px]">
                <div>
                  <label className="block font-medium text-[#374151] mb-1.5">Email address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="founder@company.com"
                    className="w-full h-11 rounded-md border border-[#1B5E3F] bg-white px-3.5 text-[15px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[#374151] mb-1.5">Company (optional)</label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme AI"
                      className="w-full h-11 rounded-md border border-[#D5D0C3] bg-white px-3.5 text-[15px]"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#374151] mb-1.5">Your role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full rounded-md border border-[#D5D0C3] bg-white px-3.5 py-2.5 text-[15px]"
                    >
                      <option>Eng Lead</option>
                      <option>Founder</option>
                      <option>ML Engineer</option>
                      <option>Student</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-[#374151] mb-1.5">Monthly LLM spending (USD)</label>
                  <select
                    value={spendBand}
                    onChange={(e) => setSpendBand(e.target.value as typeof spendBand)}
                    className="w-full rounded-md border border-[#D5D0C3] bg-white px-3.5 py-2.5 text-[15px]"
                  >
                    <option value="under_100">Under $100 / mo</option>
                    <option value="100_to_1k">$100 – $1,000 / mo</option>
                    <option value="1k_to_10k">$1,000 – $10,000 / mo</option>
                    <option value="over_10k">$10,000+ / mo</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs text-[#4B5563] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertOnly}
                    onChange={(e) => setAlertOnly(e.target.checked)}
                    className="rounded border-[#D5D0C3]"
                  />
                  Also alert me when a cheaper model drops for my workload
                </label>

                {saveError && <p className="text-xs text-[#B44314] font-medium">{saveError}</p>}

                <button
                  type="submit"
                  disabled={isSavingReport}
                  className="w-full rounded-lg bg-[#B44314] hover:bg-[#9A3412] disabled:opacity-60 py-3 text-[15.5px] font-semibold text-white shadow-sm cursor-pointer"
                >
                  {isSavingReport ? "Generating Share Link..." : "Generate Shareable Link →"}
                </button>
              </form>

              {savedReport && (
                <div className="rounded-lg bg-[#ECFDF5] border border-[#1B5E3F]/25 p-4 space-y-2.5 text-[13px]">
                  <span className="font-semibold text-[#1B5E3F] block">
                    Public report saved ({savedReport.storage}) — email &amp; company stripped
                  </span>
                  <div className="flex items-center justify-between gap-2 bg-white border border-[#D5D0C3] rounded-md px-3 py-2 font-mono text-xs">
                    <span className="truncate">{savedReport.publicUrl}</span>
                    <CopyShareButton urlPath={savedReport.publicPath} />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <Link href={savedReport.publicPath} className="font-semibold text-[#B44314] underline">
                      Open Public Report &rarr;
                    </Link>
                    <span className="text-[#4B5563]">
                      {savedReport.emailSent ? "Email sent" : savedReport.emailNote ?? "Link ready"}
                    </span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] py-2.5 text-sm font-medium cursor-pointer"
                >
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] py-2.5 text-sm font-medium cursor-pointer"
                >
                  Print Report
                </button>
              </div>

              <div className="rounded-lg border border-[#D5D0C3] bg-[#EEEFE9] p-3.5 text-xs text-[#4B5563]">
                <strong className="text-[#1A1C19] block">Your data is private</strong>
                Public share links strip email and company name automatically.
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-[#D8D4C8] bg-[#FBF9F2]/90 py-3.5 print:hidden">
        <div className="mx-auto w-[92%] max-w-[1680px] px-4 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#6B7280]">
          <span>TOKENTRIM // 6 PROVIDERS · 18 MODELS · 5 SEQUENTIAL LEVERS</span>
          <span>BUILT FOR METERLINE</span>
        </div>
      </footer>

      {/* Flowing Demo Callout + Arrow Banner */}
      {demoRunning && (
        <>
          {demoCallout && (
            <div className="fixed top-17 sm:top-22 left-1/2 -translate-x-1/2 z-50 max-w-xl w-[94%] sm:w-[90%] rounded-xl border border-[#B44314]/35 bg-[#FDFCF7]/98 px-4 py-3 sm:px-6 sm:py-4 shadow-2xl animate-demo-pop print:hidden">
              <div className="flex items-start gap-3.5">
                <span className="h-8 w-8 rounded-full bg-[#B44314] text-white font-mono text-sm font-bold flex items-center justify-center shrink-0 animate-float-arrow">
                  &darr;
                </span>
                <div>
                  <strong className="font-serif-display text-lg text-[#1A1C19] block leading-tight">
                    {demoCallout.title}
                  </strong>
                  <span className="text-sm text-[#374151]">{demoCallout.detail}</span>
                </div>
              </div>
            </div>
          )}
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border border-[#B44314]/30 bg-[#1A1C19] text-[#FDFDF8] px-5 py-3 shadow-2xl animate-demo-pop print:hidden">
            <span className="h-2.5 w-2.5 rounded-full bg-[#3A7D5C] animate-pulse" />
            <span className="text-sm font-medium">{demoToast || "Running guided demo..."}</span>
            <button
              type="button"
              onClick={stopDemo}
              className="ml-2 rounded border border-white/25 px-2.5 py-1 text-xs font-mono hover:bg-white/10 cursor-pointer"
            >
              Skip
            </button>
          </div>
        </>
      )}

      {/* Centered Walkthrough Video Modal (after demo showcase) */}
      {demoVideoOpen && (
        <div className="fixed inset-0 z-50 bg-[#1A1C19]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto paper-card rounded-2xl p-5 sm:p-8 relative space-y-4 sm:space-y-5 animate-demo-pop">
            <div className="flex items-start justify-between gap-4 border-b border-[#E2DDD0] pb-4">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#B44314] font-semibold">
                  GUIDED PRODUCT WALKTHROUGH
                </span>
                <h3 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#1A1C19]">
                  How TokenTrim Cuts Your LLM Bill
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDemoVideoOpen(false)}
                aria-label="Close walkthrough"
                className="h-9 w-9 rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] flex items-center justify-center text-lg font-bold text-[#1A1C19] cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Animated Scene Stage */}
            <div className="rounded-xl border border-[#D8D4C8] bg-[#FAF8F2] p-6 min-h-[240px] flex flex-col justify-between space-y-4">
              {videoScene === 0 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">SCENE 1 OF 4</span>
                    <span>PLAIN-ENGLISH WORKLOAD INPUT</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Describe your stack naturally — no spreadsheet needed
                  </h4>
                  <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5 text-sm text-[#374151]">
                    &ldquo;We run 40k support chats/mo on GPT-4 (2,000 in / 500 out) + a 200k nightly tagging job.&rdquo;
                  </div>
                  <p className="text-sm text-[#B44314] font-medium">
                    &rarr; Clicks Parse My Workload to extract models, volumes &amp; caching signals.
                  </p>
                </div>
              )}
              {videoScene === 1 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">SCENE 2 OF 4</span>
                    <span>AI EXTRACTION &amp; EDITABLE REVIEW</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Every inferred number is transparent and editable
                  </h4>
                  <div className="grid grid-cols-3 gap-3 text-xs font-mono">
                    <div className="rounded border border-[#D5D0C3] bg-white p-3"><strong>40,000</strong><span className="block text-[#6B7280]">Monthly reqs</span></div>
                    <div className="rounded border border-[#1B5E3F] bg-[#ECFDF5] p-3"><strong>60%</strong><span className="block text-[#1B5E3F]">Cacheable prefix</span></div>
                    <div className="rounded border border-[#D5D0C3] bg-white p-3"><strong>100%</strong><span className="block text-[#6B7280]">Nightly batch</span></div>
                  </div>
                  <p className="text-sm text-[#B44314] font-medium">
                    &rarr; Adjust any parameter live before running the deterministic cost engine.
                  </p>
                </div>
              )}
              {videoScene === 2 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">SCENE 3 OF 4</span>
                    <span>5-LEVER WATERFALL ENGINE</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Zero hallucinated math — 5 sequential cost levers
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">1. Model Switch</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">2. Prompt Caching</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">3. 24h Batch</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">4. 40% Routing</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-[#ECFDF5] border border-[#1B5E3F] text-[#1B5E3F] px-2.5 py-1">5. Meterline -20%</span>
                  </div>
                  <p className="text-sm text-[#1B5E3F] font-semibold">
                    &rarr; Cuts {formatUsd(report.currentMonthlySpend)}/mo down to {formatUsd(report.optimizedMonthlySpend)}/mo ({formatUsd(report.annualSavings)}/yr saved).
                  </p>
                </div>
              )}
              {videoScene === 3 && (
                <div className="space-y-3 animate-demo-pop">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#1B5E3F]">
                    <span className="px-2 py-0.5 rounded bg-[#ECFDF5] border border-[#1B5E3F]/30">SCENE 4 OF 4</span>
                    <span>SAVE, EMAIL &amp; SHARE PII-FREE</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Share clean reports with your team in one click
                  </h4>
                  <p className="text-sm text-[#374151]">
                    Public links (<code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-[#D5D0C3]">/report/[id]</code>) automatically strip email &amp; company name, and generate a dynamic 1200&times;630 OpenGraph preview card.
                  </p>
                  <p className="text-sm text-[#B44314] font-medium">
                    &rarr; Close this walkthrough to explore your live report &amp; share it!
                  </p>
                </div>
              )}

              {/* Scene Progress Dots */}
              <div className="flex items-center justify-between pt-2 border-t border-[#E5E0D4]">
                <div className="flex items-center gap-2">
                  {[0, 1, 2, 3].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setVideoScene(idx);
                        setVideoPlaying(false);
                      }}
                      className={`h-2.5 rounded-full transition-all cursor-pointer ${
                        videoScene === idx ? "w-8 bg-[#B44314]" : "w-2.5 bg-[#D5D0C3]"
                      }`}
                      aria-label={`Scene ${idx + 1}`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setVideoPlaying((p) => !p)}
                  className="text-xs font-mono text-[#4B5563] hover:text-[#1A1C19] cursor-pointer"
                >
                  {videoPlaying ? "Pause" : "Play"}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDemoVideoOpen(false);
                  startCinematicDemo();
                }}
                className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-4 py-2 text-sm font-medium cursor-pointer"
              >
                &#8635; Replay Demo
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDemoVideoOpen(false);
                    goView("panel1");
                  }}
                  className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-4 py-2 text-sm font-semibold cursor-pointer"
                >
                  Try It Yourself
                </button>
                <button
                  type="button"
                  onClick={() => setDemoVideoOpen(false)}
                  className="rounded-lg bg-[#B44314] hover:bg-[#9A3412] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Got It, Explore Report &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
