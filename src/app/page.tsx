"use client";

import { PlanChecks, StageGuide } from "@/components/PlanChecks";
import { UsageImport } from "@/components/UsageImport";
import { UsageCheck } from "@/components/UsageCheck";
import { Market } from "@/components/Market";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CopyShareButton } from "@/components/CopyShareButton";
import {
  MODELS, CATALOG_DATE, rateFor, getModelById,
  PROVIDERS,
  ProviderId,
  QualityTier,
  TaskType,
  WORKLOAD_LIMITS,
} from "@/lib/pricing";
import { calculateCostReport, constraintIssue, draftIssue, describePercent, costChange, hasRepeatedJob, WorkloadLineInput } from "@/lib/cost-engine";
import { InferableField, MAX_INTAKE_CHARS } from "@/lib/intake";

type PanelView = "panel1" | "panel2" | "panel3" | "panel4";
const panelUrl = (view: PanelView) => window.location.pathname + window.location.search + (view === "panel1" ? "" : `#/${view}`);
const receiptKey = "tokentrim.receipt.v4";
const addressPanel = () => {
  const match = /^#\/(panel[1-4])$/.exec(window.location.hash);
  return match ? match[1] as PanelView : null;
};
function alignAddress(view:PanelView) {
  if (window.location.hash !== (view === "panel1" ? "" : `#/${view}`))
    window.history.replaceState({ ...window.history.state, view }, "", panelUrl(view));
}
function reveal(id:string) {
  const node=document.getElementById(id);
  if (!node) return;
  node.focus({preventScroll:true});
  node.scrollIntoView({block:"center",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
}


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
    text: "We run a customer support chatbot with around 40,000 chats per month using GPT-4o. Each request has about 2,000 input tokens and 500 output tokens. We also run a nightly tagging job on 200,000 items for classification.",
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
    text: "Nightly contract summarisation on Gemini Neon processing 50,000 PDFs/month, 8,000 input tokens and 400 output tokens, 100% batch eligible.",
    lines: [
      {
        id: "ex-docs-1",
        label: "Contract summarisation",
        provider: "google",
        modelId: "gemini-4-neon",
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

for (const example of EXAMPLES) {
  for (const line of example.lines) {
    line.inferredFields = ["quality","alreadyCachedPct","alreadyBatchedPct","routingPct",
      ...(example.id !== "rag" ? ["repeatedPrefixPct" as const]:[]),
      ...(!["docs"].includes(example.id) ? ["batchEligiblePct" as const]:[]),
      ...(line.id === "ex-support-2" ? ["modelId" as const,"avgInputTokens" as const,"avgOutputTokens" as const]:[])];
    line.alreadyBatchedPct = 0;
    line.routingPct = line.taskType === "chat" || line.taskType === "rag" ? 40 : 0;
  }
}
const DEFAULT_LINES: UIWorkloadLine[] = EXAMPLES[0].lines;

const BLANK_MANUAL_LINE = (): UIWorkloadLine => ({
  id: `manual-${crypto.randomUUID()}`,
  label: "Primary AI workload",
  provider: "openai",
  modelId: "gpt-4o",
  monthlyRequests: 0,
  avgInputTokens: 0,
  avgOutputTokens: 0,
  taskType: "chat",
  quality: "good_enough",
  repeatedPrefixPct: 0,
  alreadyCachedPct: 0,
  batchEligiblePct: 0,
  alreadyBatchedPct: 0,
  routingPct: 0,
});

function sanitizeLine(raw: Partial<UIWorkloadLine>, idx: number): UIWorkloadLine {
  const modelId = raw.modelId;
  const validModel = MODELS.find((m) => m.id === modelId) ?? MODELS[0];
  const batchEligiblePct = Number(raw.batchEligiblePct) || 0;
  const repeatedPrefixPct = Number(raw.repeatedPrefixPct) || 0;
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : `line-${idx + 1}`,
    label:
      typeof raw.label === "string"
        ? raw.label.slice(0, 80)
        : `Workload #${idx + 1}`,
    provider: validModel.provider,
    modelId: validModel.id,
    scope: raw.scope === "direct" || raw.scope === "current" ? raw.scope : "all",
    monthlyRequests: Number(raw.monthlyRequests) || 0,
    avgInputTokens: Number(raw.avgInputTokens) || 0,
    avgOutputTokens: Number(raw.avgOutputTokens) || 0,
    taskType: raw.taskType && Object.hasOwn(TASK_LABELS, raw.taskType) ? raw.taskType : "chat",
    quality: raw.quality && ["cheapest", "good_enough", "frontier"].includes(raw.quality) ? raw.quality : "good_enough",
    repeatedPrefixPct,
    alreadyCachedPct: Number(raw.alreadyCachedPct) || 0,
    batchEligiblePct,
    alreadyBatchedPct: Number(raw.alreadyBatchedPct) || 0,
    routingPct: Number(raw.routingPct) || 0,
    inferredFields: Array.isArray(raw.inferredFields) ? raw.inferredFields : undefined,
  };
}

function formatUsd(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function formatCompact(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}

const sample = calculateCostReport(DEFAULT_LINES);
const sampleLevers = sample.leverTotals;
const samplePercent = (v:number) => Math.round(1000 * v / Math.max(.01,sample.monthlySavings)) / 10;
const BG_MAP: Record<PanelView, string> = {
  panel1: "/bg-paper.jpg",
  panel2: "/bg-panel2.jpg",
  panel3: "/bg-panel3.jpg",
  panel4: "/bg-panel4.jpg",
};

const TASK_LABELS: Record<TaskType, string> = {
  chat: "Support / Chat",
  classification: "Classification",
  summarisation: "Summarisation",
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
  const [storageWarning,setStorageWarning] = useState(false);
  const [edited,setEdited] = useState(false);
  const [undoDraft,setUndoDraft] = useState<{lines:UIWorkloadLine[];plainText:string;activeExample:string;selectedLineIdx:number}|null>(null);
  const parseAbortRef = useRef<AbortController | null>(null);
  const saveSeqRef = useRef(0);
  const requestKey = useRef<string | null>(null);
  const exitDemoRef = useRef<HTMLButtonElement>(null);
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
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<"" | "under_100" | "100_to_1k" | "1k_to_10k" | "over_10k">("");
  const [showComparisonOnPanel3, setShowComparisonOnPanel3] = useState(false);
  const demoSnapshotRef = useRef<{
    view: PanelView;
    notice: string | null;
    plainText: string;
    activeExample: string;
    lines: UIWorkloadLine[];
    confirmed: boolean;
    selectedLineIdx: number;
  } | null>(null);
  const [reviewRequested, setReviewRequested] = useState(false);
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

  const draftKey = JSON.stringify([CATALOG_DATE,lines.map(l=>[l.id,l.label,l.modelId,l.monthlyRequests,l.avgInputTokens,l.avgOutputTokens,l.taskType,l.quality,l.repeatedPrefixPct,l.alreadyCachedPct??0,l.batchEligiblePct,l.alreadyBatchedPct??0,l.routingPct??0,l.scope??"all"])]);
  const restoredSave = useRef(false);
  // One receipt per browsing tab. Never put the email or company in browser storage.
  useEffect(()=>{
    if (!hydrated || restoredSave.current || demoRunning || demoVideoOpen) return;
    restoredSave.current=true;
    try {
      const receipt=JSON.parse(sessionStorage.getItem(receiptKey) || "null");
      if (!confirmed || receipt?.draft!==draftKey) return;
      if (typeof receipt.retry==="string" && /^[0-9a-f-]{36}$/i.test(receipt.retry)) requestKey.current=receipt.retry;
      if (typeof receipt.path==="string" && /^\/report\/[a-f0-9]{32}$/.test(receipt.path))
        queueMicrotask(()=>setSavedReport({publicPath:receipt.path,publicUrl:window.location.origin+receipt.path,
          storage:"supabase",emailSent:false,emailNote:"Link restored in this tab. Check your original email for delivery."}));
    } catch { /* Browsers may block session storage. */ }
  },[hydrated,confirmed,draftKey,demoRunning,demoVideoOpen]);

  // Load saved review state post-mount via microtask to avoid SSR/client hydration mismatch
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) { alignAddress("panel1"); return; }
        const parsed = JSON.parse(raw) as {
          edited?: boolean;
          catalogDate?: string;
          view?: PanelView;
          plainText?: string;
          activeExample?: string;
          lines?: UIWorkloadLine[];
          confirmed?: boolean;
          selectedLineIdx?: number;
        };
        if (!Array.isArray(parsed.lines) || !parsed.lines.length ||
            parsed.lines.some(l => !l || typeof l !== "object")) return;
        const restored = parsed.lines.slice(0, WORKLOAD_LIMITS.MAX_LINES).map(sanitizeLine);
        const ids = new Set<string>();
        const catalogChanged = parsed.catalogDate !== CATALOG_DATE;
        let unknown = false;
        let needsReview = catalogChanged || restored.length !== parsed.lines.length;
        restored.forEach((line, i) => {
          const old = parsed.lines![i];
          if (!MODELS.some(m=>m.id===old.modelId)) {
            unknown = true;
            line.monthlyRequests = 0;
            needsReview = true;
          }
          if (ids.has(line.id)) line.id = crypto.randomUUID();
          ids.add(line.id);
          if (["id", "label", "modelId", "quality", "taskType", "monthlyRequests", "avgInputTokens",
               "avgOutputTokens", "batchEligiblePct", "repeatedPrefixPct", "alreadyCachedPct",
               "alreadyBatchedPct", "routingPct"].some(key =>
            old[key as keyof UIWorkloadLine] !== line[key as keyof UIWorkloadLine]) ||
            (old.scope ?? "all") !== line.scope || !line.label.trim() || !line.monthlyRequests || !line.avgInputTokens || !line.avgOutputTokens) {
            needsReview = true;
          }
        });
        if (restored.some(draftIssue) || restored.some(constraintIssue) || hasRepeatedJob(restored)) needsReview = true;
        setEdited(parsed.edited ?? !parsed.activeExample);
        setLines(restored);
        if (typeof parsed.plainText === "string") setPlainText(parsed.plainText.slice(0,MAX_INTAKE_CHARS));
        if (typeof parsed.activeExample === "string") setActiveExample(parsed.activeExample);
        if (Number.isInteger(parsed.selectedLineIdx)) setSelectedLineIdx(Math.max(0, Math.min(restored.length-1, parsed.selectedLineIdx!)));
        const isConfirmed = parsed.confirmed === true && !needsReview;
        setConfirmed(isConfirmed);
        if (unknown) setIntakeNotice("An earlier model is unavailable. Choose the correct model and re-enter its monthly requests.");
        else if (catalogChanged) setIntakeNotice("Prices have changed. Check the saved workload before confirming.");
        const target = addressPanel() ?? parsed.view;
        if (target && ["panel1","panel2","panel3","panel4"].includes(target)) {
          const resolved = (target === "panel3" || target === "panel4") && !isConfirmed ? "panel2" : target;
          alignAddress(resolved);
          setView(resolved);
        }
      } catch {
        setStorageWarning(true);
      } finally {
        if (active) setHydrated(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || demoRunning || demoVideoOpen) return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ edited, catalogDate: CATALOG_DATE, view, plainText, activeExample, lines, confirmed, selectedLineIdx })
      );
    } catch {
      queueMicrotask(()=>setStorageWarning(true));
    }
  }, [hydrated, edited, view, plainText, activeExample, lines, confirmed, selectedLineIdx, demoRunning, demoVideoOpen]);


  const safeLineIdx = Math.min(selectedLineIdx, Math.max(0, lines.length - 1));
  const currentLine = lines[safeLineIdx] ?? lines[0];


  const validationError = useMemo(() => {
    if (hasRepeatedJob(lines)) return "This job is already counted. Use the scenario controls on Results to compare assumptions, or give genuinely separate jobs different names.";
    for (let i = 0; i < lines.length; i += 1) {
      const l = lines[i];
      const issue = draftIssue(l) || constraintIssue(l);
      if (issue) return `Job ${i+1} — ${issue}`;
      if (!l.label.trim()) return `Workload #${i + 1}: Name is required.`;
    }
    return null;
  }, [lines]);

  const report = useMemo(() => calculateCostReport(confirmed && !validationError ? lines : []), [confirmed, lines, validationError]);
  const currentLineResult = report.lines[safeLineIdx] ?? report.lines[0];
  const selectedModel = getModelById(currentLine.modelId);
  const selectedRate = rateFor(selectedModel,currentLine.avgInputTokens);
  const net = costChange(report.currentMonthlySpend, report.optimizedMonthlySpend);
  const changeLabel = net.increase ? "increase" : net.monthly ? "savings" : "change";
  const amountTone = net.increase ? "text-[#B44314]" : net.monthly ? "text-[#1B5E3F]" : "text-[#374151]";
  const summaryTone = net.increase ? "bg-[#FFF7ED] border-[#B44314]/30" : net.monthly ? "bg-[#ECFDF5] border-[#1B5E3F]/25" : "bg-[#F5F4EF] border-[#D5D0C3]";
  const changePct = describePercent(report.currentMonthlySpend,report.optimizedMonthlySpend);
  const upgrade = report.lines.some(line=>line.qualityWarning && line.optimizedMonthlyCost > line.currentMonthlyCost);
  const { downgrade, caching, batch, routing } = report.leverTotals;
  const leverSum = Math.abs(downgrade) + caching + batch + routing || 1;
  const effect = (value: number) =>
    `${value < 0 ? "+" : value > 0 ? "−" : ""}${formatUsd(Math.abs(value))}`;

  const leverBreakdown = [
    {
      label: "Model switch",
      detail: lines.length > 1 ? "Across all workloads" : `${currentLineResult?.currentModel.name ?? "Current"} → ${currentLineResult?.recommendedModel.name ?? "Recommended"}`,
      amount: report.leverTotals.downgrade,
      pct: Math.round((Math.abs(downgrade) / leverSum) * 1000) / 10,
      color: downgrade < 0 ? "#B44314" : "#1B5E3F",
    },
    {
      label: "Prompt caching",
      detail: "Repeated prefix caching",
      amount: report.leverTotals.caching,
      pct: Math.round((report.leverTotals.caching / leverSum) * 1000) / 10,
      color: "#3A7D5C",
    },
    {
      label: "Batch processing",
      detail: "24h async batch discount",
      amount: report.leverTotals.batch,
      pct: Math.round((report.leverTotals.batch / leverSum) * 1000) / 10,
      color: "#6FB08F",
    },
    {
      label: "Smart routing",
      detail: "Easy non-batch operations",
      amount: report.leverTotals.routing,
      pct: Math.round((report.leverTotals.routing / leverSum) * 1000) / 10,
      color: "#8BC3A7",
    },
  ];

  // SVG Donut ring math (r=46 => circumference ≈ 289.03)
  const C = 289.03;
  const donutSlices = (() => {
    let offset = 0;
    return leverBreakdown.map((item) => {
      const len = Math.abs(item.amount) / leverSum * C;
      const slice = { ...item, len, offset };
      offset += len;
      return slice;
    });
  })();

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      if (demoSnapshotRef.current) {
        alignAddress(demoSnapshotRef.current.view);
        exitDemoRef.current?.click();
        return;
      }
      if (parseAbortRef.current) cancelParsing();
      const stateView = addressPanel() ?? (e.state as { view?: PanelView } | null)?.view;
      const hash = window.location.hash.replace("#/", "") as PanelView;
      const target: PanelView =
        stateView && ["panel1", "panel2", "panel3", "panel4"].includes(stateView)
          ? stateView
          : ["panel1", "panel2", "panel3", "panel4"].includes(hash)
            ? hash
            : "panel1";
      if ((target === "panel3" || target === "panel4") && !confirmed) {
        alignAddress("panel2");
        setView("panel2");
        return;
      }
      setView(target);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [confirmed]);

  useEffect(() => {
    if (!demoVideoOpen && !demoRunning) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") exitDemoRef.current?.click();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [demoVideoOpen, demoRunning]);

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

  useEffect(()=>{
    if (demoVideoOpen || demoRunning) exitDemoRef.current?.focus({preventScroll:true});
  },[demoVideoOpen,demoRunning]);
  function restoreDemoSnapshot() {
    const snap = demoSnapshotRef.current;
    if (!snap) return;
    demoSnapshotRef.current = null;
    setView(snap.view);
    requestAnimationFrame(()=>document.getElementById("see-demo")?.focus({preventScroll:true}));
    window.scrollTo({ top: 0, behavior: "instant" });
    setIntakeNotice(snap.notice);
    setPlainText(snap.plainText);
    setActiveExample(snap.activeExample);
    setLines(snap.lines);
    setConfirmed(snap.confirmed);
    setSelectedLineIdx(snap.selectedLineIdx);
  }

  function stopDemo(restoreUserDraft = false) {
    setDemoVideoOpen(false);
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];
    setDemoRunning(false);
    setDemoStep("");
    setDemoChecklistCount(5);
    setDemoToast(null);
    setDemoCallout(null);
    setPanel3Skeleton(false);
    setChartReveal(true);
    if (restoreUserDraft) {
      restoreDemoSnapshot();
    }
  }

  function queueDemo(fn: () => void, ms: number) {
    const id = window.setTimeout(fn, ms);
    demoTimersRef.current.push(id);
  }

  function startCinematicDemo() {
    stopDemo(false);
    if (!demoSnapshotRef.current) {
      demoSnapshotRef.current = {
        view,
        notice: intakeNotice,
        plainText,
        activeExample,
        lines,
        confirmed,
        selectedLineIdx,
      };
    }
    setDemoVideoOpen(false);
    const demoText = EXAMPLES[0].text;
    setView("panel1");
    setConfirmed(false);
    setActiveExample("support");
    setIntakeNotice(null);
    setPlainText("");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLines(DEFAULT_LINES);setSelectedLineIdx(0);setConfirmed(true);setView("panel3");
      setVideoScene(0);setVideoPlaying(false);setDemoVideoOpen(true);
      return;
    }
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
      setDemoToast("Step 3/4 · Calculating the sample report...");
      setDemoCallout({
        title: "3. 5-Lever Cost Engine",
        detail: "Applies Model Switch → Caching → 24h Batch → Optional routing → Meterline -20%.",
      });
      demoCalcBtnRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, tZoomCalc);

    queueDemo(() => {
      setDemoStep("click-calc");
      setDemoToast(`✦ Comparing ${MODELS.filter(m=>!m.baselineOnly).length} candidate prices...`);
    }, tZoomCalc + 1150);

    const tPanel3 = tZoomCalc + 1650;
    queueDemo(() => {
      setConfirmed(true);
      setView("panel3");
      setPanel3Skeleton(true);
      setChartReveal(false);
      setDemoStep("skeleton");
      window.scrollTo({ top: 0, behavior: "instant" });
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
      setVideoScene(3);
      setVideoPlaying(false);
      setDemoVideoOpen(true);
    }, tPanel3 + 3100);
  }

  function navigateToView(next: PanelView) {
    setView(next);
    if (typeof window !== "undefined") {
      if (next!==view) requestAnimationFrame(()=>{
        document.getElementById("audit-panel")?.focus({preventScroll:true});
      });
      const targetHash = panelUrl(next);
      if (window.location.hash !== (next === "panel1" ? "" : `#/${next}`)) {
        window.history.pushState({ view: next }, "", targetHash);
      }
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function goView(next: PanelView) {
    if (isParsing && next !== "panel2") cancelParsing();
    if (demoRunning) stopDemo(false);
    if ((next === "panel3" || next === "panel4") && (!confirmed || validationError)) {
      setIntakeNotice(validationError || "Please review and confirm your workload before viewing financial results.");
      return;
    }
    navigateToView(next);
    if (next === "panel3") {
      setChartReveal(false);
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.setTimeout(() => setChartReveal(true), reduced ? 0 : 60);
    }
  }

  function resetConfirmation() {
    setConfirmed(false);
    setReviewRequested(false);
    setAlertOnly(false);
  }

  function invalidateReport() {
    requestKey.current = null;
    try { sessionStorage.removeItem(receiptKey); } catch { /* session storage unavailable */ }
    saveSeqRef.current += 1;
    setIsSavingReport(false);
    setSavedReport(null);
    setSaveError(null);
  }

  function handleNewAudit() {
    const hasWork = confirmed || plainText !== EXAMPLES[0].text || lines !== DEFAULT_LINES || Boolean(savedReport);
    if (
      hasWork &&
      typeof window !== "undefined" &&
      !window.confirm("Start a new audit and discard your current workload edits?")
    ) {
      return;
    }
    if (demoRunning) stopDemo(false);
    demoSnapshotRef.current = null;
    cancelParsing();
    setEmail("");
    setCompanyName("");
    setRole("");
    setSpendBand("");
    setEdited(false);
    setUndoDraft(null);
    setActiveExample("");
    setPlainText("");
    setLines([BLANK_MANUAL_LINE()]);
    setSelectedLineIdx(0);
    resetConfirmation();
    invalidateReport();
    setIntakeNotice(null);
    setShowComparisonOnPanel3(false);
    navigateToView("panel1");
  }

  function rememberDraft() {
    if (edited || confirmed || (!activeExample && plainText.trim())) setUndoDraft({lines,plainText,activeExample,selectedLineIdx});
  }

  function handleSelectExample(exId: string) {
    const found = EXAMPLES.find((e) => e.id === exId);
    if (!found) return;
    rememberDraft();
    setEdited(false);
    setActiveExample(found.id);
    setPlainText(found.text);
    setLines(found.lines);
    setSelectedLineIdx(0);
    resetConfirmation();
    invalidateReport();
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
    if (trimmed && edited && !window.confirm("Re-read the description? If it succeeds it will replace your manual edits. You can undo this on Review.")) return;
    if (!trimmed) {
      setIntakeNotice("Please describe your workload first, or pick an example.");
      return;
    }
    parseAbortRef.current?.abort();
    const controller = new AbortController();
    parseAbortRef.current = controller;
    const seq = ++parseSeqRef.current;
    const timeout = window.setTimeout(() => controller.abort(), 22000);

    invalidateReport();
    resetConfirmation();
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
        rememberDraft();
        setEdited(true);
        setLines(data.lines.slice(0, WORKLOAD_LIMITS.MAX_LINES).map((l, idx) => sanitizeLine({ ...l, routingPct: l.routingPct ?? 0 }, idx)));
        setActiveExample("");
        setSelectedLineIdx(0);
      }
    } catch (err) {
      if (seq !== parseSeqRef.current) return;
      if (err instanceof DOMException && err.name === "AbortError") {
        setIntakeNotice("Parsing timed out. Enter your workload manually below.");
        return;
      }
      setIntakeNotice("Network error while parsing. Review and edit your values manually below.");
    } finally {
      window.clearTimeout(timeout);
      if (seq === parseSeqRef.current) {
        parseAbortRef.current = null;
        setIsParsing(false);
      }
    }
  }

  function updateLine(idx: number, patch: Partial<UIWorkloadLine>) {
    setEdited(true);
    if (patch.taskType && !["chat","code","rag","agentic"].includes(patch.taskType)) patch.routingPct = 0;
    resetConfirmation();
    invalidateReport();
    setLines((prev) =>
      prev.map((item, i) => (i === idx ? sanitizeLine({
        ...item,
        ...patch,
        inferredFields: item.inferredFields?.filter((field) => !(field in patch)),
      }, i) : item))
    );
  }

  function addWorkloadLine() {
    if (lines.length >= WORKLOAD_LIMITS.MAX_LINES) return;
    resetConfirmation();
    invalidateReport();
    setEdited(true);
    const nextIdx = lines.length;
    setLines((prev) => [...prev, { ...BLANK_MANUAL_LINE(), label: `Workload #${nextIdx + 1}` }]);
    setSelectedLineIdx(nextIdx);
  }

  function removeWorkloadLine(idx: number) {
    if (lines.length <= 1) return;
    resetConfirmation();
    invalidateReport();
    setEdited(true);
    setLines((prev) => prev.filter((_, i) => i !== idx));
    setSelectedLineIdx(prev => Math.max(0, Math.min(prev > idx ? prev - 1 : prev, lines.length - 2)));
  }

  async function handleSaveReport(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmed || validationError || isSavingReport || savedReport) return;
    setSaveError(null);
    const seq = ++saveSeqRef.current;
    if (!email.trim() || !email.includes("@")) {
      setSaveError("Please enter a valid email address.");
      return;
    }
    setIsSavingReport(true);
    try {
      requestKey.current ??= crypto.randomUUID();
      const remember = (path?:string) => {
        try { sessionStorage.setItem(receiptKey, JSON.stringify({draft:draftKey,retry:requestKey.current,path})); }
        catch { setStorageWarning(true); }
      };
      remember();
      const res = await fetch("/api/reports", {
        method: "POST",
        signal: AbortSignal.timeout(25000),
        headers: { "Content-Type": "application/json", "Idempotency-Key": requestKey.current },
        body: JSON.stringify({
          email: email.trim(),
          companyName: companyName.trim(),
          role: role.trim(),
          spendBand,
          alertOnly,
          reviewRequested: report.savingsTier === "high_savings" && reviewRequested,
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
            alreadyBatchedPct: l.alreadyBatchedPct ?? 0,
            routingPct: l.routingPct ?? 0,
            scope: l.scope ?? "all",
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
      if (seq !== saveSeqRef.current) return;
      if (!res.ok || !data.publicUrl || !data.publicPath) {
        setSaveError(data.error || "Could not save report. Please try again.");
      } else {
        if (data.storage === "supabase") remember(data.publicPath);
        setSavedReport({
          publicUrl: data.publicUrl,
          publicPath: data.publicPath,
          storage: data.storage ?? "memory",
          emailSent: Boolean(data.emailSent),
          emailNote: data.emailNote ?? null,
        });
      }
    } catch {
      if (seq !== saveSeqRef.current) return;
      setSaveError("Save status unknown. Retry with the same details to recover the existing link if the first save reached storage.");
    } finally {
      if (seq === saveSeqRef.current) setIsSavingReport(false);
    }
  }

  const isAppHeader = view !== "panel1";
  const fieldNames: Record<InferableField, string> = {
    modelId: "model", taskType: "task", quality: "quality floor", monthlyRequests: "monthly requests",
    avgInputTokens: "input tokens", avgOutputTokens: "output tokens", repeatedPrefixPct: "repeated prefix",
    alreadyCachedPct: "already cached", batchEligiblePct: "batch eligibility",
    alreadyBatchedPct: "already batched", routingPct: "separable work",
  };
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
      <header inert={demoRunning || demoVideoOpen} data-home={view==="panel1"} className="border-b border-[#D8D4C8] bg-[#FBF9F2]/98 backdrop-blur-sm sticky top-0 z-30 print:hidden">
        <div className="mx-auto w-full sm:w-[92%] max-w-[1680px] px-3 sm:px-4 h-[64px] sm:h-[76px] flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-4">
            <div className="brand-lockup flex items-center gap-2 sm:gap-3 text-left">
              <Image
                src="/logo.svg"
                alt=""
                width={40}
                height={40}
                className="h-8 w-8 sm:h-10 sm:w-10 shrink-0 rounded-md"
              />
              <div>
                <span className="font-bold tracking-tight text-[#1A1C19] block leading-none text-lg sm:text-2xl">
                  TokenTrim
                </span>
                <span className="font-mono text-[9px] sm:text-[10px] tracking-widest text-[#5C5E58] uppercase">
                  BY METERLINE
                </span>
              </div>
            </div>
            {view === "panel1" && (
              <span className="hidden lg:inline-block font-mono text-xs tracking-wider border border-[#C5CBBF] bg-[#EEF1EA] px-3.5 py-1.5 rounded text-[#2E4F3E] font-medium whitespace-nowrap">
                LLM COST OPTIMIZER
              </span>
            )}
          </div>

          {view === "panel1" && (
            <nav aria-label="Primary" className="flex items-center gap-7 xl:gap-10 text-[15.5px] font-medium text-[#374151] whitespace-nowrap">
              <button
                type="button"
                onClick={() => reveal("how-it-works")}
                className="hover:text-[#111827] cursor-pointer"
              >
                How It Works
              </button>
              <button
                type="button"
                onClick={() => reveal("example-presets")}
                className="hover:text-[#111827] cursor-pointer"
              >
                Examples
              </button>
            </nav>
          )}

          {!isAppHeader ? (
            <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
              <button
                type="button"
                id="see-demo" onClick={startCinematicDemo}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D5D0C3] bg-white hover:border-[#111827] px-2.5 py-1.5 sm:px-5 sm:py-2.5 text-xs sm:text-[15px] font-medium text-[#111827] whitespace-nowrap cursor-pointer"
              >
                &#9654; See Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!confirmed && !edited && !activeExample && plainText.trim() && !currentLine.monthlyRequests) {
                    reveal("description-entry");
                  } else goView("panel2");
                }}
                className="rounded-md bg-[#B44314] hover:bg-[#9A3412] px-3 py-1.5 sm:px-6 sm:py-2.5 text-xs sm:text-[15px] font-semibold text-white whitespace-nowrap transition cursor-pointer"
              >
                {edited || confirmed ? "Resume audit" : !activeExample && plainText.trim() ? "Edit input" : "Get Started"} &rarr;
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleNewAudit}
                className="inline-flex items-center gap-2 rounded-md border border-[#D5D0C3] bg-white hover:border-[#111827] px-3.5 py-2 text-xs sm:text-[14.5px] font-medium text-[#1A1C19] transition-colors duration-200 cursor-pointer"
              >
                + New Audit
              </button>
            </div>
          )}
        </div>
      </header>

      <main id="audit-panel" tabIndex={-1} aria-label={({panel1:"Describe",panel2:"Review",panel3:"Results",panel4:"Share"})[view]} inert={demoRunning || demoVideoOpen} className="flex-1 mx-auto w-[92%] max-w-[1680px] px-4 py-7 sm:py-9">
        {storageWarning && <p role="alert" className="p-3 bg-orange-50 mb-3 print:hidden">Browser storage is unavailable or damaged. Keep a copy before refreshing.</p>}
        {undoDraft && !demoRunning && !demoVideoOpen && (view==="panel1" || view==="panel2") &&
          <p className="text-center p-2 bg-amber-50 mb-3 print:hidden">Replaced a draft. <button className="underline" onClick={()=>{
            cancelParsing();invalidateReport();resetConfirmation();setIntakeNotice(null);
            setPlainText(undoDraft.plainText);setActiveExample(undoDraft.activeExample);setLines(undoDraft.lines);
            setSelectedLineIdx(undoDraft.selectedLineIdx);setEdited(true);setUndoDraft(null);goView(undoDraft.lines.some(l=>l.monthlyRequests) ? "panel2" : "panel1");
          }}>Undo replacement</button></p>}
        {/* Unified 4-Step Progress Indicator (Panels 2, 3, 4) */}
        {view !== "panel1" && (
          <nav aria-label="Audit progress" className="mb-6 sm:mb-8 print:hidden space-y-2">
            <div className="flex items-center justify-center gap-1.5 sm:gap-5 text-xs sm:text-sm font-medium flex-wrap">
              {(
                [
                  { id: "panel1" as PanelView, n: 1, label: "Describe" },
                  { id: "panel2" as PanelView, n: 2, label: "Review" },
                  { id: "panel3" as PanelView, n: 3, label: "Results" },
                  { id: "panel4" as PanelView, n: 4, label: "Share" },
                ] as const
              ).map((step, i) => {
                const activeStep = view === "panel2" ? 2 : view === "panel3" ? 3 : 4;
                const done = step.n < activeStep;
                const active = step.n === activeStep;
                const locked =
                  (step.id === "panel3" || step.id === "panel4") &&
                  (!confirmed || Boolean(validationError));
                const lockedReason = "Confirm your workload in Review to unlock Results and Share.";
                return (
                  <div key={step.id} className="flex items-center gap-1.5 sm:gap-5">
                    <button
                      type="button"
                      disabled={locked || active}
                      aria-disabled={locked || undefined}
                      aria-current={active ? "step" : undefined}
                      title={locked ? lockedReason : undefined}
                      onClick={() => goView(step.id)}
                      className={`flex items-center gap-1.5 sm:gap-2 transition-all duration-200 rounded-full px-2 py-1 ${
                        locked
                          ? "opacity-45 cursor-not-allowed" : active ? "cursor-default"
                          : "cursor-pointer hover:bg-[#ECE8DD]/60"
                      }`}
                    >
                      <span
                        className={`h-7 w-7 sm:h-8 sm:w-8 rounded-full font-mono text-xs sm:text-sm font-bold flex items-center justify-center transition-colors duration-200 ${
                          active
                            ? "bg-[#1B5E3F] text-white ring-2 ring-[#1B5E3F]/25"
                            : done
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
                    {i < 3 && <span className="w-4 sm:w-14 h-px bg-[#D1D3CB]" aria-hidden="true" />}
                  </div>
                );
              })}
            </div>
            {(!confirmed || Boolean(validationError)) && (
              <p className="text-center text-xs text-[#5C5E58]">
                Results &amp; Share unlock after you review and confirm your workload below.
              </p>
            )}
          </nav>
        )}

        {/* PANEL 1: HERO + 3-SHEET PAPERCLIP REPORT + ANALYZE CARD */}
        {view === "panel1" && (
          <section>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pb-8 lg:pb-4">
              <div className="lg:col-span-6 space-y-4 lg:space-y-7">
                <h1 className="font-serif-display text-5xl lg:text-[62px] 2xl:text-[74px] font-bold tracking-tight text-[#1A1C19] leading-[1.04]">
                  Find out how much
                  <br />
                  your LLM costs{" "}
                  <span className="relative inline-block text-[#B44314]">
                    could drop.
                    <svg viewBox="0 0 240 16" fill="none" className="absolute -bottom-2.5 left-0 w-full h-4">
                      <path d="M3 11.5C68 3.5 168 2.5 236 8.5" stroke="#B44314" strokeWidth="4.5" strokeLinecap="round" />
                    </svg>
                  </span>
                </h1>
                <p className="text-base lg:text-[19px] 2xl:text-[21px] text-[#2D302C] leading-[1.58] max-w-[620px]">
                  Paste your workload in plain English. Get a data-backed optimization plan with model recommendations, cost breakdown and actionable savings.
                </p>
                <div className="hidden lg:grid grid-cols-3 gap-6 pt-1">
                  <div className="flex items-start gap-3.5">
                    <div className="h-11 w-11 rounded-lg bg-[#F7ECE3] border border-[#EAD4C0] flex items-center justify-center shrink-0">
                      <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-[#B44314]" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                      </svg>
                    </div>
                    <div>
                      <strong className="block text-[#1A1C19] font-bold text-[15px] leading-tight">Optimize costs</strong>
                      <span className="text-[#4B5563] text-[13.5px]">with estimated quality tiers</span>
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
              <div className="lg:col-span-6 hidden lg:flex justify-center lg:justify-end">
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
                      <span className="whitespace-nowrap shrink-0 font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#F5F2E9] border border-[#D5D0C3] text-[#5C5E58]">
                        SAMPLE
                      </span>
                    </div>
                    <p className="font-mono text-xs uppercase tracking-wider text-[#5C5E58] mt-4">
                      SUPPORT + TAGGING EXAMPLE
                    </p>
                    <div className="flex items-center justify-between mt-1.5 pb-5 border-b border-[#E2DDD0]">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-3xl sm:text-[43px] font-extrabold tracking-tight tabular-nums text-[#1B5E3F] leading-none">
                          {formatUsd(sample.annualSavings)}
                        </span>
                        <span className="text-[20px] font-medium text-[#4B5563]">/ year</span>
                      </div>
                      <span className="rounded-md bg-[#FBEAE0] border border-[#F3C6AA] px-3.5 py-1.5 font-mono text-base font-bold text-[#B44314]">
                        &darr; {Math.round(sample.monthlySavings*100/sample.currentMonthlySpend)}%
                      </span>
                    </div>

                    <div className="mt-5 space-y-3 text-[15px]">
                      {[
                        { label: "Model switch", pct: samplePercent(sampleLevers.downgrade) },
                        { label: "Prompt caching", pct: samplePercent(sampleLevers.caching) },
                        { label: "Batch processing", pct: samplePercent(sampleLevers.batch) },
                        { label: "Smart routing", pct: samplePercent(sampleLevers.routing) },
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
                  id="description-entry" aria-label="Workload description"
                  ref={demoTextareaRef}
                  rows={3}
                  maxLength={MAX_INTAKE_CHARS}
                  value={plainText}
                  onChange={(e) => {
                    if (edited || confirmed) rememberDraft();
                    setEdited(false);
                    setPlainText(e.target.value);
                    setActiveExample("");
                    if (edited || confirmed || activeExample || lines.length > 1 || currentLine.monthlyRequests ||
                        currentLine.avgInputTokens || currentLine.avgOutputTokens) {
                      setLines([BLANK_MANUAL_LINE()]);
                      setSelectedLineIdx(0);
                    }
                    resetConfirmation();
                    setIntakeNotice(null);
                    invalidateReport();
                  }}
                  placeholder="Describe your models, monthly requests, and avg input/output tokens..."
                  className="w-full rounded-lg border border-[#D5D0C3] bg-white p-4 text-[15.5px] leading-relaxed text-[#1A1C19] shadow-xs focus:border-[#B44314] focus:ring-2 focus:ring-[#B44314]/15 focus:outline-none transition"
                />

                <p className="text-sm text-[#415247]">{activeExample && !edited ? "Example selected. Get Started uses sample values. " : ""}Parsing sends this description to Google Gemini. Leave out confidential details. Manual entry stays in your browser until you save.</p>
                <div id="example-presets" tabIndex={-1} role="region" aria-label="example presets" className="flex flex-wrap items-center gap-2.5 text-sm">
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
                      if (edited || confirmed) { goView("panel2"); return; }
                      setIntakeNotice(null);
                      resetConfirmation();
                      invalidateReport();
                      if (activeExample) setPlainText("");
                      setActiveExample("");
                      setLines([BLANK_MANUAL_LINE()]);
                      setSelectedLineIdx(0);
                      goView("panel2");
                    }}
                    className="rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-7 py-3 text-[15.5px] font-semibold text-[#1A1C19] shadow-xs transition cursor-pointer"
                  >
                    &#9998; {edited || confirmed ? "Resume review" : "Enter Manually"}
                  </button>
                </div>
              </div>

              <div id="how-it-works" tabIndex={-1} role="region" aria-label="how it works" className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-[#E2DDD0] pt-5 lg:pt-0 lg:pl-8">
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
          <section className="review-sheet w-full mx-auto">
            <div className="paper-card rounded-xl p-7 sm:p-9 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2DDD0] pb-5">
                <div className="flex items-start gap-3.5">
                  <div className="h-10 w-10 rounded-lg bg-[#FFF7ED] border border-[#F3C6AA] flex items-center justify-center shrink-0 text-[#B44314] font-bold text-lg">
                    &#128203;
                  </div>
                  <div>
                    <h2 className="font-serif-display text-[28px] font-bold text-[#1A1C19] leading-tight">
                      Review your workload
                    </h2>
                    <p className="text-[14.5px] text-[#4B5563] mt-0.5">
                      Check the model, volumes and assumptions for each job before calculating.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {lines.map((l, idx) => (
                    <button
                      key={l.id}
                      type="button"
                      aria-pressed={idx === safeLineIdx} onClick={() => setSelectedLineIdx(idx)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        idx === safeLineIdx
                          ? "border-[#1B5E3F] bg-[#ECFDF5] text-[#1B5E3F]"
                          : "border-[#D5D0C3] bg-white text-[#4B5563]"
                      }`}
                    >
                      {idx+1}. {l.label || "Untitled job"}
                    </button>
                  ))}
                  {lines.length < WORKLOAD_LIMITS.MAX_LINES && (
                    <button
                      type="button"
                      disabled={isParsing} onClick={addWorkloadLine}
                      className="rounded-md border border-dashed border-[#B44314] px-3 py-1.5 text-xs font-semibold text-[#B44314] cursor-pointer"
                    >
                      + Add workload
                    </button>
                  )}
                </div>
              </div>

              {intakeNotice && (
                <div role="status" className="rounded-lg bg-[#FFF7ED] border border-[#F3C6AA] px-4 py-3 text-sm text-[#9A3412]">
                  {intakeNotice}
                </div>
              )}

              <div className="review-layout grid gap-5 items-start">
                {/* Left sub-card: Parsing Checklist */}
                <div
                  ref={demoChecklistRef}
                  data-compact={!isParsing && !demoRunning} className="review-status rounded-xl border border-[#D8D4C8] bg-[#FAF8F2]/80 p-6 flex flex-col gap-3 space-y-5"
                >
                  <div className="text-center space-y-3 pt-2">
                    <div className="relative mx-auto h-16 w-16 flex items-center justify-center">
                      <div
                        className={`absolute inset-0 rounded-full border-[3px] border-[#EAE4D4] ${
                          isParsing ? "border-t-[#B44314] spin-ring" : "border-[#1B5E3F]"
                        }`}
                      />
                      <span className={`text-2xl ${isParsing ? "text-[#B44314]" : "text-[#1B5E3F]"}`}>
                        {isParsing ? "✦" : validationError || intakeNotice ? "✎" : "✓"}
                      </span>
                    </div>
                    <h3 className="font-serif-display font-bold text-xl text-[#1A1C19]">
                      {isParsing ? "Parsing your workload..." : validationError || intakeNotice ? "Review manually" : "Workload ready"}
                    </h3>
                    <p className="text-[13.5px] text-[#4B5563]">
                      {isParsing
                        ? "Analyzing your description to extract usage, tokens, caching and batching signals."
                        : validationError || intakeNotice ? "Check the model and enter your real request and token counts." : "Usage, token ratios, caching, and batching signals are ready for review."}
                    </p>
                  </div>

                  {!isParsing && !demoRunning && (
                    <ul className="hidden md:block space-y-3 border-t border-[#D5D0C3] pt-4 text-sm text-[#45544B]">
                      <li><strong>1. Check the baseline.</strong> Use the rate and host from your invoice.</li>
                      <li><strong>2. Protect quality.</strong> Keep easy work at 0% if every request needs the same tier.</li>
                      <li><strong>3. Check discounts.</strong> Enter the share already cached or batched today.</li>
                    </ul>
                  )}
                  <ul hidden={!demoRunning} className="space-y-3 text-[14px] text-[#374151]">
                    {[
                      "Understanding use case",
                      "Extracting usage and token volumes",
                      "Detecting caching and batching",
                      "Estimating cost inputs",
                      "Ready for your review",
                    ].map((label, idx) => {
                      const activeStep = demoRunning ? demoChecklistCount : 0;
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
                  inert={isParsing}
                  ref={demoExtractedRef}
                  className={`review-editor rounded-xl border border-[#D8D4C8] bg-white p-6 space-y-4 relative transition-all duration-500 ${
                    demoStep === "extracting" ? "demo-zoom-soft" : ""
                  }`}
                >
                  <span
                    className="hidden lg:flex absolute -left-4 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full border border-[#D8D4C8] bg-[#FAF8F2] items-center justify-center font-mono text-xs font-bold text-[#B44314] shadow-xs"
                    aria-hidden="true"
                  >
                    &raquo;
                  </span>
                  <div className="flex flex-wrap gap-2 items-center justify-between border-b border-[#E5E0D4] pb-3">
                    <strong className="font-serif-display text-lg text-[#1A1C19] flex items-center gap-2">
                      <span className="text-[#B44314]">&#9776;</span> Workload details
                    </strong>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleParseWorkload}
                        hidden={!plainText.trim()} disabled={isParsing || !plainText.trim()}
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
                    <div className="review-fields space-y-4 text-[14px]">
                      {Boolean(currentLine.inferredFields?.length) && (
                        <p className="text-sm text-[#9A3412]" role="status">
                          Check these estimates — {currentLine.inferredFields?.map((field) => fieldNames[field]).join(", ")}.
                        </p>
                      )}
                      <div className="review-row">
                        <label htmlFor="job-name" className="text-[#374151] font-medium">Workload name</label>
                        <input
                          type="text"
                          maxLength={80} id="job-name" aria-label="Workload name" value={currentLine.label}
                          onChange={(e) => updateLine(safeLineIdx, { label: e.target.value })}
                          className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                        />
                        <span className="w-fit text-center rounded bg-[#F5F2E9] border border-[#D5D0C3] px-2 py-1 font-mono text-[10px] font-semibold text-[#5C5E58]">
                          {lines.length} LINE{lines.length > 1 ? "S" : ""}
                        </span>
                      </div>

                      <div className="review-row">
                        <label htmlFor="current-provider" className="text-[#374151] font-medium">Current provider &amp; model</label>
                        <div className="grid gap-1.5 [&>select]:w-full [&>select]:min-w-0">
                          <select
                            id="current-provider" aria-label="Current provider" value={currentLine.provider}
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
                            aria-label="Current model" value={currentLine.modelId}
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
                        <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("modelId") ? "INFERRED" : "MODEL"}
                        </span>
                      </div>
                      <div className="rounded-lg border border-[#D9E1D7] bg-[#F6F8F3] p-3 text-xs text-[#33463A] space-y-2">
                        <div><a className="font-semibold underline" target="_blank" rel="noopener noreferrer" href={selectedModel.source}>{selectedModel.providerName} rates</a> · {CATALOG_DATE}</div>
                        <p>${selectedRate.input} input · ${selectedRate.output} output per million tokens {selectedRate.long && "(long prompt rate)"} · {selectedModel.context.toLocaleString("en-US")} context</p>
                        {selectedModel.baselineOnly && <p>Existing bills only. This price is excluded from new recommendations.</p>}
                        {selectedModel.offPeak && <p>Deferred traffic assumes the off-peak window. Set eligibility to zero if that schedule is impossible.</p>}
                        <label className="block font-semibold">Compare against
                          <select aria-label="Comparison scope" className="mt-1 block rounded border border-[#B5BDB1] p-2 font-normal w-full bg-white text-sm" value={currentLine.scope ?? "all"}
                            onChange={e=>updateLine(safeLineIdx,{scope:e.target.value as WorkloadLineInput["scope"]})}>
                            <option value="all">All reviewed plans</option><option value="direct">Exclude OpenRouter</option><option value="current">Same provider and host</option>
                          </select>
                        </label>
                      </div>

                      <div className="review-row">
                        <label htmlFor="job-task" className="text-[#374151] font-medium">Workload type</label>
                        <select
                          id="job-task" aria-label="Task type" value={currentLine.taskType}
                          onChange={(e) => updateLine(safeLineIdx, { taskType: e.target.value as TaskType })}
                          className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                        >
                          {(Object.keys(TASK_LABELS) as TaskType[]).map((t) => (
                            <option key={t} value={t}>
                              {TASK_LABELS[t]}
                            </option>
                          ))}
                        </select>
                        <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("taskType") ? "INFERRED" : "TASK"}
                        </span>
                      </div>

                      <UsageImport key={"usage-"+currentLine.id+"-"+currentLine.modelId}
                        model={selectedModel} apply={patch => updateLine(safeLineIdx,patch)} />
                      <UsageCheck key={currentLine.id+":"+currentLine.modelId} provider={currentLine.provider} apply={usage=>updateLine(safeLineIdx,{avgInputTokens:usage.input,avgOutputTokens:usage.output})} />
                      <div className="review-row">
                        <label htmlFor="job-volume" className="text-[#374151] font-medium">Monthly requests</label>
                        <input
                          type="number"
                          min={1}
                          id="job-volume" aria-label="Monthly requests" value={currentLine.monthlyRequests || ""}
                          onChange={(e) => updateLine(safeLineIdx, { monthlyRequests: Number(e.target.value) })}
                          className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 font-mono tabular-nums text-[14px]"
                        />
                        <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("monthlyRequests") ? "INFERRED" : "VOL"}
                        </span>
                      </div>

                      <div className="review-row">
                        <div className="text-[#374151] font-medium">Tokens per request</div>
                        <div className="measure-group token-pair">
                          <label><span>Input</span>
                            <input
                              type="number"
                              min={1}
                              aria-label="Input tokens per request" value={currentLine.avgInputTokens || ""}
                              onChange={(e) => updateLine(safeLineIdx, { avgInputTokens: Number(e.target.value) })}
                              className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                              title="Avg input tokens per request"
                            />
                          </label>
                          <label><span>Output</span>
                            <input
                              type="number"
                              min={1}
                              aria-label="Output tokens per request" value={currentLine.avgOutputTokens || ""}
                              onChange={(e) => updateLine(safeLineIdx, { avgOutputTokens: Number(e.target.value) })}
                              className="rounded-md border border-[#1B5E3F] bg-[#FDFDF8] px-2.5 py-2 font-mono tabular-nums text-[14px]"
                              title="Avg output tokens per request"
                            />
                          </label>
                        </div>
                        <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("avgInputTokens") || isInferred("avgOutputTokens") ? "INFERRED" : "TOKENS"}
                        </span>
                      </div>

                      <p className="text-xs text-[#46524B]">Count cached tokens within input and billable reasoning within output, once. Include all model calls for multi-step jobs. Check standard USD rates against your host, region and invoice.</p>
                      <div className="review-row">
                        <div className="text-[#374151] font-medium">Discount assumptions</div>
                        <div className="measure-group discount-trio">
                          <label><span>Repeated prefix %</span>
                            <input
                              type="number"
                              step="any" min={0}
                              max={95}
                              value={currentLine.repeatedPrefixPct}
                              onChange={(e) => updateLine(safeLineIdx, { repeatedPrefixPct: Number(e.target.value) })}
                              className="rounded-md border border-[#1B5E3F] bg-[#FDFDF8] px-2 py-2 font-mono tabular-nums text-[13px]"
                              title="Repeated prefix % (cacheable)"
                              aria-label="Repeated prefix percent"
                            />
                          </label>
                          <label><span>Already cached %</span>
                            <input
                              type="number"
                              step="any" min={0}
                              max={currentLine.repeatedPrefixPct}
                              value={currentLine.alreadyCachedPct ?? 0}
                              onChange={(e) => updateLine(safeLineIdx, { alreadyCachedPct: Number(e.target.value) })}
                              className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 font-mono tabular-nums text-[13px]"
                              title="Already cached % today (avoids double-counting)"
                              aria-label="Already cached percent"
                            />
                          </label>
                          <label><span>Batch eligible %</span>
                            <input
                              type="number"
                              step="any" min={0}
                              max={100}
                              value={currentLine.batchEligiblePct}
                              onChange={(e) => updateLine(safeLineIdx, { batchEligiblePct: Number(e.target.value) })}
                              className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-2 py-2 font-mono tabular-nums text-[13px]"
                              title="24h batch eligible %"
                              aria-label="Batch eligible percent"
                            />
                          </label>
                        </div>
                        <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("repeatedPrefixPct") || isInferred("alreadyCachedPct") || isInferred("batchEligiblePct") ? "INFERRED" : "LEVERS"}
                        </span>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2 rounded-md bg-[#F5F4EF] p-3 text-[13px]">
                        <label className="min-w-0 font-medium">Already batched %
                          <input type="number" step="any" min={0} max={currentLine.batchEligiblePct}
                            aria-label="Already batched percent"
                            value={currentLine.alreadyBatchedPct ?? 0}
                            onChange={e => updateLine(safeLineIdx, { alreadyBatchedPct: Number(e.target.value) })}
                            className="block w-full rounded-md border border-[#D5D0C3] bg-white px-2 py-1.5 font-mono" />
                          <span className="block font-normal text-xs mt-1">Of all requests, how many receive batch rates today? Limited to eligible traffic.</span>
                        </label>
                        {["chat","code","rag","agentic"].includes(currentLine.taskType) && currentLine.batchEligiblePct < 100 && (
                          <label className="min-w-0 font-medium">Easy non-batch work %
                            <input type="number" step="any" min={0} max={99} aria-label="Routing percent"
                              value={currentLine.routingPct ?? 0}
                              onChange={e => updateLine(safeLineIdx, { routingPct: Number(e.target.value) })}
                              className="block w-full rounded-md border border-[#D5D0C3] bg-white px-2 py-1.5 font-mono" />
                            <span className="block font-normal text-xs mt-1">Only separate operations may use a cheaper model. Use 0 for a strict floor on every step.</span>
                          </label>
                        )}
                      </div>

                      <div className="review-row">
                        <label htmlFor="job-quality" className="text-[#374151] font-medium">Minimum quality</label>
                        <select
                          id="job-quality" aria-label="Quality floor" value={currentLine.quality}
                          onChange={(e) => updateLine(safeLineIdx, { quality: e.target.value as QualityTier })}
                          className="rounded-md border border-[#D5D0C3] bg-[#FDFDF8] px-3 py-2 text-[14px]"
                        >
                          <option value="frontier">Frontier</option>
                          <option value="good_enough">Balanced</option>
                          <option value="cheapest">Cheapest</option>
                        </select>
                        <span className="w-fit text-center rounded bg-[#FFF7ED] border border-[#F3C6AA] px-2 py-1 font-mono text-[10px] font-semibold text-[#B44314]">
                          {isInferred("quality") ? "INFERRED" : "TIER"}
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
                  Confirm &amp; Calculate Costs &rarr;
                </button>
              </div>
            </div>
          </section>
        )}

        {/* PANEL 3: STEP 3 — FULL OPTIMIZATION REPORT + DONUT CHART */}
        {view === "panel3" && panel3Skeleton && (
          <section className="w-full paper-card rounded-xl p-8 sm:p-10 space-y-7 animate-pulse">
            <div className="flex flex-wrap justify-between items-start gap-4">
              <div className="min-w-0 space-y-3">
                <div className="h-3 w-44 bg-[#E5E0D4] rounded" />
                <div className="h-12 w-96 max-w-full bg-[#E5E0D4] rounded" />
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
                  {report.optimizedMonthlySpend > report.currentMonthlySpend ? (
                    <>
                      {upgrade ? "Quality upgrade" : "Estimated increase"}{" "}
                      <span className="text-[#B44314] font-sans font-extrabold tracking-tight tabular-nums">
                        +{formatUsd(report.optimizedMonthlySpend - report.currentMonthlySpend)}
                      </span>{" "}
                      / mo
                    </>
                  ) : net.monthly === 0 ? (
                    "No estimated cost change"
                  ) : (
                    <>
                      Save{" "}
                      <span className="text-[#1B5E3F] font-sans font-extrabold tracking-tight tabular-nums">
                        {formatUsd(net.annual)}
                      </span>{" "}
                      per year
                    </>
                  )}
                </h2>
                <p className="text-sm sm:text-[16px] text-[#4B5563] mt-1">
                  {report.optimizedMonthlySpend > report.currentMonthlySpend
                    ? upgrade ? "Some jobs need a higher quality tier. Check the cost of each job." : "The selected plans cost more. Keep your current setup unless you need these restrictions."
                    : net.monthly === 0 ? "The current and proposed bills are equal before the optional Meterline discount."
                    : `Estimated ${changePct} reduction. Validate model quality on your own tasks.`}
                </p>
              </div>
              <div className="grid grid-cols-2 sm:flex gap-3 sm:gap-4 w-full sm:w-auto">
                <div className={`rounded-xl ${summaryTone} border  px-3.5 py-2.5 sm:px-6 sm:py-3.5 flex items-center gap-2.5 sm:gap-3.5`}>
                  <span className={`text-xl sm:text-2xl ${amountTone}`}>{net.increase ? "↑" : net.monthly ? "↓" : "="}</span>
                  <div>
                    <span className="text-[#374151] block text-[11px] sm:text-xs font-medium">Cost {net.increase ? "increase" : net.monthly ? "reduction" : "change"}</span>
                    <strong className={`font-sans text-2xl sm:text-3xl font-extrabold ${amountTone}`}>{changePct}</strong>
                  </div>
                </div>
                <div className="rounded-xl bg-white border border-[#D5D0C3] px-3.5 py-2.5 sm:px-6 sm:py-3.5 flex items-center gap-2.5 sm:gap-3.5">
                  <span className="text-xl sm:text-2xl text-[#1B5E3F]">&#9643;&#9641;</span>
                  <div>
                    <span className="text-[#374151] block text-[11px] sm:text-xs font-medium">Workloads</span>
                    <strong className="text-xl sm:text-2xl font-bold text-[#1A1C19]">
                      {report.lines.length}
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
                <span className="text-sm text-[#4B5563] block">{net.increase ? "Proposed monthly cost" : "Optimized monthly cost"}</span>
                <strong className={`font-sans text-3xl font-extrabold tabular-nums ${amountTone} mt-1 block`}>
                  {formatUsd(report.optimizedMonthlySpend)}
                </strong>
              </div>
              <div className={`md:col-span-4 rounded-xl border  ${summaryTone} p-5 relative`}>
                <span className="text-sm text-[#1A1C19] font-medium block">Annual {changeLabel}</span>
                <strong className={`font-sans text-3xl font-extrabold tabular-nums ${amountTone} mt-1 inline-block border-b-2 border-[#B44314]/60 pb-0.5`}>
                  {formatUsd(net.annual)}
                </strong>
              </div>
            </div>

            <div className="plan-breakdown grid grid-cols-1 lg:grid-cols-12 gap-7">
              <div
                ref={demoChartRef}
                className="cost-contributions lg:col-span-6 rounded-xl border border-[#D5D0C3] bg-white p-6 space-y-5"
              >
                <h3 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                  What changes your bill
                </h3>
                <p className="text-sm text-[#46524B]">The center shows the net bill change. Bars show each change’s share of total dollar movement.</p>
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
                    <text x="60" y="56" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontSize="18" fontWeight="800" fill={net.increase ? "#B44314" : "#1B5E3F"}>
                      {chartReveal ? changePct : "0%"}
                    </text>
                    <text x="60" y="69" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontSize="8" fill="#4B5563">
                      Total
                    </text>
                    <text x="60" y="79" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontSize="8" fill="#4B5563">
                      {net.increase ? "Increase" : net.monthly ? "Reduction" : "Change"}
                    </text>
                  </svg>

                  <div className="flex-1 w-full space-y-3 text-[14.5px]">
                    {leverBreakdown.map((item) => (
                      <div key={item.label}>
                        <div className="flex flex-wrap justify-between gap-x-2 mb-1">
                          <span>{item.label}</span>
                          <strong className="font-mono">
                            {effect(item.amount)}/mo ({item.pct}%)
                          </strong>
                        </div>
                        <div className="h-2.5 bg-[#EEEFE9] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-700 ease-out"
                            style={{
                              width: chartReveal ? `${item.pct}%` : "0%",
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="recommendation-panel lg:col-span-6 rounded-xl border border-[#D5D0C3] bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Recommended model setup
                  </h3>
                  {report.lines.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {report.lines.map((l, idx) => (
                        <button
                          key={l.id}
                          type="button"
                          aria-pressed={idx === safeLineIdx} onClick={() => setSelectedLineIdx(idx)}
                          className={`rounded-md px-2.5 py-1 text-xs font-mono transition cursor-pointer ${
                            idx === safeLineIdx
                              ? "bg-[#1B5E3F] text-white font-semibold"
                              : "border border-[#D5D0C3] bg-[#FDFDF8] text-[#4B5563] hover:border-[#1A1C19]"
                          }`}
                        >
                          {idx+1}. {l.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <p className="text-sm text-[#46524B]">{currentLineResult?.eligibleCount} eligible plans · Prices checked {CATALOG_DATE}. Quality tiers are estimates. Test representative prompts before switching.</p>
                <button
                  type="button"
                  aria-pressed={showComparisonOnPanel3}
                  onClick={() => {
                    setShowComparisonOnPanel3((prev) => !prev);
                    if (!showComparisonOnPanel3) requestAnimationFrame(()=>reveal("model-comparison"));
                  }}
                  className="w-full sm:w-auto rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-5 py-3 text-[15px] font-semibold transition-colors duration-200 cursor-pointer"
                >
                  {showComparisonOnPanel3 ? "Show model cards" : "Model Comparison"}
                </button>
            {showComparisonOnPanel3 && currentLineResult && (
              <div id="model-comparison" tabIndex={-1} className="min-w-0 space-y-3 transition-all duration-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif-display text-lg font-bold text-[#1A1C19]">
                    Top {Math.min(3,currentLineResult.eligibleCount)} Eligible Models &mdash; {currentLineResult.label}
                  </h3>
                  <span className="font-mono text-xs text-[#6B7280]">
                    Current: {currentLineResult.currentModel.name} ({formatUsd(currentLineResult.currentMonthlyCost)}/mo)
                  </span>
                </div>
                <div className="comparison-body">
                  <table aria-label="Model prices and trade-offs" className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#D8D4C8] font-mono text-[#6B7280]">
                        <th className="py-2 pr-3">Model</th>
                        <th className="py-2 pr-3">Provider</th>
                        <th className="py-2 pr-3">Tier</th>
                        <th className="py-2 pr-3">Monthly cost</th>
                        <th className="py-2">Trade-off</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentLineResult.topThreeOptions.map((opt) => (
                        <tr key={opt.modelId} className="border-b border-dashed border-[#E2DDD0] last:border-0">
                          <td className="py-2.5 pr-3 font-semibold text-[#1A1C19]">{opt.name}</td>
                          <td className="py-2.5 pr-3 text-[#4B5563]"><span className="compact-label">Provider · </span>{opt.providerName}</td>
                          <td className="py-2.5 pr-3 text-sm"><span className="compact-label">Quality · </span>{opt.qualityTier.replace("_"," ")}</td>
                          <td className="py-2.5 pr-3 font-mono font-bold text-[#1B5E3F] tabular-nums">
                            {formatUsd(opt.monthlyCost)}/mo
                            {opt.routedTo && <span className="block font-normal text-xs">With {opt.routedTo}</span>}
                          </td>
                          <td className="py-2.5 text-[#4B5563]"><span className="compact-label">Trade-off · </span>{opt.tradeOff}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
                <div hidden={showComparisonOnPanel3} className="space-y-3 text-[14.5px]">
                  {(currentLineResult?.topThreeOptions ?? []).map((opt) => {
                    const base = currentLineResult?.currentMonthlyCost ?? 0;
                    const option = costChange(base, opt.monthlyCost);
                    const isBest = opt.modelId === currentLineResult?.recommendedModel.id;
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
                            Lowest eligible cost
                          </span>
                        )}
                        <div>
                          <strong className="text-base text-[#1A1C19] block"><a className="underline underline-offset-2" href={opt.source} target="_blank" rel="noopener noreferrer">{opt.name}</a></strong>
                          <span className="text-[#4B5563] text-xs">
                            {opt.providerName} &middot; {opt.qualityTier.replace("_", " ")} &middot; {opt.tradeOff}
                          </span>
                        </div>
                        <div className="flex items-center gap-6 shrink-0">
                          <div className="text-right">
                            <span className="text-xs text-[#6B7280] block">Plan / month</span>
                            <strong className="font-mono text-base">{formatUsd(opt.monthlyCost)}</strong>
                            {opt.routedTo && <span className="block text-xs">Before routing {formatUsd(opt.beforeRoutingCost ?? opt.monthlyCost)} · with {opt.routedTo}</span>}
                          </div>
                          <span className={`font-mono font-bold text-base ${option.increase ? "text-[#B44314]" : "text-[#1B5E3F]"}`}>
                            {option.pct === null ? "—" : `${option.increase ? "↑" : option.monthly ? "↓" : ""} ${describePercent(base,opt.monthlyCost)}`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {currentLineResult && !demoRunning && (
              <PlanChecks line={currentLine} result={currentLineResult} report={report}
                inferredCount={currentLine.inferredFields?.length ?? 0} />
            )}

            <div className={`flex flex-wrap items-center justify-between gap-4 rounded-xl ${summaryTone} border  p-5`}>
              <div className="max-w-3xl text-[15px] text-[#1A1C19]">
                <strong className="text-base block mb-0.5">
                  Estimated {changeLabel} across all workloads of {formatUsd(net.monthly)}/mo ({formatUsd(net.annual)}/yr)
                </strong>
                {currentLineResult && (
                  <div>
                    <strong>{currentLineResult.label} · {formatUsd(currentLineResult.optimizedMonthlyCost)}/mo {currentLineResult.routingSplitNote ? "after routing" : "estimated"}</strong>
                    <p>
                      {currentLineResult.currentModel.name} at {formatUsd(currentLineResult.currentMonthlyCost)}/mo
                      {" → "}{currentLineResult.recommendedModel.name} · {effect(currentLineResult.currentMonthlyCost - currentLineResult.optimizedMonthlyCost)}/mo net
                    </p>
                    <p>{currentLineResult.reason}</p>
                    <details className="mt-2 max-w-full text-sm">
                      <summary className="cursor-pointer font-semibold text-[#175139]">How this job was priced</summary>
                      <p className="mt-2">{currentLine.monthlyRequests.toLocaleString("en-US")} requests × ({currentLine.avgInputTokens.toLocaleString("en-US")} input + {currentLine.avgOutputTokens.toLocaleString("en-US")} output tokens), at the prices below per million.</p>
                      {[currentLineResult.currentModel,currentLineResult.recommendedModel].map((m,i)=>{
                        const r=rateFor(m,currentLine.avgInputTokens);
                        return <p key={i} className="mt-1"><a href={m.source} target="_blank" rel="noopener noreferrer" className="underline">{i?"Proposed":"Current"} · {m.name}</a> — ${r.input} in, ${r.output} out, ${r.read} cached input. {m.batchDiscount ? (m.stack ? "Deferred and cache discounts combine." : "No cache discount on the batch share.") : "No extra batch discount."}</p>;
                      })}
                    </details>
                    {currentLineResult.cacheNote && <p>{currentLineResult.cacheNote}</p>}
                    {currentLineResult.recommendedModel.offPeak && <p>Any deferred discount assumes scheduling in DeepSeek’s off-peak window.</p>}
                    {currentLineResult.routingSplitNote && <p>{currentLineResult.routingSplitNote}</p>}
                  </div>
                )}
                <span className="block text-xs text-[#1B5E3F] font-semibold mt-1">
                  Optional Meterline estimate · 20% off the combined proposed bill saves {formatUsd(report.meterlineMonthlySavings)}/mo &rarr;{" "}
                  {formatUsd(report.withMeterlineMonthlySpend)}/mo. Excluded from the headline.
                </span>
              </div>
              <div className="flex flex-wrap gap-3 w-full lg:w-auto">
                <button
                  type="button"
                  onClick={() => goView("panel2")}
                  className="w-full sm:w-auto rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-5 py-3 text-[15px] font-semibold cursor-pointer"
                >
                  &#9998; Edit Workload
                </button>
                {!savedReport && !isSavingReport && report.savingsTier === "high_savings" && (
                  <button type="button" className="rounded-lg border px-4 py-3 cursor-pointer"
                    onClick={() => { invalidateReport(); setReviewRequested(true); goView("panel4"); }}>
                    Request a Meterline call
                  </button>
                )}
                {!savedReport && !isSavingReport && report.savingsTier === "already_efficient" && (
                  <button type="button" className="rounded-lg border px-4 py-3 cursor-pointer"
                    onClick={() => { invalidateReport(); setAlertOnly(true); goView("panel4"); }}>
                    Already lean or saving under $50/mo · Join price-drop waitlist
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => goView("panel4")}
                  className="w-full sm:w-auto rounded-lg bg-[#B44314] hover:bg-[#9A3412] px-8 py-3 text-[15.5px] font-semibold text-white shadow-sm transition-colors duration-200 cursor-pointer"
                >
                  Save &amp; Share Report &rarr;
                </button>
              </div>
            </div>



            {currentLineResult && <Market line={currentLine} />}

            <div className="border-t border-[#E2DDD0] pt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#4B5563]">
              <strong className="text-[#1A1C19]">&#9432; Assumptions &amp; Details</strong>
              <span>{lines.length} workload line{lines.length > 1 ? "s" : ""}</span>
              <span>{formatCompact(totalMonthlyTokens)} monthly tokens</span>
              <span>5 sequential optimization levers</span>
              <span>Routing applies only to separable work</span>
            </div>
          </section>
        )}

        {/* PANEL 4: SAVE, SHARE & GET THE REPORT SPLIT VIEW */}
        {view === "panel4" && (
          <section id="share-sheet" className="w-full grid grid-cols-1 lg:grid-cols-12 gap-9 items-start">
            {/* Left: 3-Sheet Stacked Paperclip Report Sheet */}
            <div className="lg:col-span-8 relative py-2 pl-2">
              <div className="hidden sm:block sheet-shadow absolute inset-x-0 top-2 bottom-2 bg-[#EAE4D4] border border-[#C9C3B3] rounded-md -rotate-2 -translate-x-2 translate-y-2 print:hidden" />
              <div className="hidden sm:block sheet-shadow absolute inset-x-0 top-2 bottom-2 bg-[#F3EFE2] border border-[#D2CCC0] rounded-md rotate-1 translate-x-1 translate-y-1 print:hidden" />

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
                    {net.increase ? upgrade ? "QUALITY UPGRADE" : "COST INCREASE" : net.monthly ? "OPTIMIZED" : "REVIEWED"}
                  </span>
                </div>

                <div>
                  <h2 className="font-serif-display text-4xl sm:text-[44px] font-bold text-[#1A1C19] leading-tight">
                    {net.increase ? "Estimated increase of " : net.monthly ? "Save " : "Estimated change of "}
                    <span className={`font-sans font-extrabold tracking-tight tabular-nums ${net.increase ? "text-[#B44314]" : "text-[#1B5E3F]"}`}>
                      {formatUsd(net.annual)}
                    </span>{" "}
                    per year
                  </h2>
                  <p className="text-[15px] text-[#4B5563] mt-1">
                    Estimated {changePct} cost {net.increase ? "increase" : net.monthly ? "reduction" : "change"} across {lines.length} workload(s).
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-sm">
                  <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5">
                    <span className="text-[#6B7280] block text-xs">Current monthly cost</span>
                    <strong className="font-sans text-2xl font-extrabold">{formatUsd(report.currentMonthlySpend)}</strong>
                  </div>
                  <div className="rounded-lg border border-[#D5D0C3] bg-white p-3.5">
                    <span className="text-[#6B7280] block text-xs">{net.increase ? "Proposed monthly cost" : "Optimized monthly cost"}</span>
                    <strong className={`font-sans text-2xl font-extrabold ${amountTone}`}>
                      {formatUsd(report.optimizedMonthlySpend)}
                    </strong>
                  </div>
                  <div className={`rounded-lg border  ${summaryTone} p-3.5`}>
                    <span className={`${amountTone} block text-xs`}>Annual {changeLabel}</span>
                    <strong className={`font-sans text-2xl font-extrabold ${amountTone}`}>
                      {formatUsd(net.annual)}
                    </strong>
                  </div>
                  <div className={`rounded-lg border  ${summaryTone} p-3.5`}>
                    <span className={`${amountTone} block text-xs`}>Cost {net.increase ? "increase" : net.monthly ? "reduction" : "change"}</span>
                    <strong className={`font-sans text-2xl font-extrabold ${amountTone}`}>{changePct}</strong>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-serif-display text-xl font-bold">How the monthly bill changes</h3>
                  {leverBreakdown.map(item=><div key={item.label} className="flex justify-between gap-3 text-sm">
                    <span>{item.label}</span><strong>{effect(item.amount)}/mo</strong>
                  </div>)}
                  <p className="text-sm">Optional Meterline price after 20% off the proposed bill: {formatUsd(report.withMeterlineMonthlySpend)}/mo. Excluded from the headline.</p>
                </div>
                <div className="space-y-3">
                  {report.lines.map((line,i)=>{
                    const job=lines[i];
                    return <article key={line.id} className="border border-[#D5D0C3] bg-white rounded-lg p-4 space-y-2 text-sm break-inside-avoid">
                      <h3 className="font-semibold">Job {i+1}<span className="print:hidden"> · {line.label}</span></h3>
                      <p>{job.monthlyRequests.toLocaleString("en-US")} requests/mo · {job.avgInputTokens} input / {job.avgOutputTokens} output tokens per request</p>
                      <p>{TASK_LABELS[job.taskType]} · {job.quality.replace("_"," ")} · {job.scope==="current"?"same host and provider":job.scope==="direct"?"excluding OpenRouter":"all reviewed hosts"}</p>
                      <p>{job.repeatedPrefixPct}% prefix ({job.alreadyCachedPct??0}% cached) · {job.batchEligiblePct}% batch eligible ({job.alreadyBatchedPct??0}% already batched)</p>
                      <p><strong>{line.currentModel.name} {formatUsd(line.currentMonthlyCost)} → {line.recommendedModel.name} {formatUsd(line.optimizedMonthlyCost)}</strong> ({effect(line.currentMonthlyCost-line.optimizedMonthlyCost)}/mo)</p>
                      <p>{line.reason}</p>
                      {line.routingSplitNote && <p>{line.routingSplitNote}</p>}
                      {line.cacheNote && <p>{line.cacheNote}</p>}
                      {line.topThreeOptions.length>1 && <div className="pt-2 border-t border-[#D5D0C3]">
                        Other eligible plans
                        {line.topThreeOptions.slice(1).map(opt=><p key={opt.modelId}>{opt.name}{opt.routedTo ? ` + ${opt.routedTo}` : ""} · {opt.qualityTier.replace("_"," ")} · {formatUsd(opt.monthlyCost)}/mo</p>)}
                      </div>}
                    </article>;
                  })}
                </div>
                <p className="text-xs">Rates dated {CATALOG_DATE}. Each plan applies a model choice, additional cache hits, eligible deferred work and optional routing in order. Validate quality, cache fees and service availability before switching. Only explicitly separable work may use a lower tier.</p>
              </div>
            </div>

            {/* Right: Save & Share Lead Form */}
            <div className="order-first lg:order-last lg:col-span-4 paper-card rounded-xl p-5 sm:p-8 space-y-5 print:hidden">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => goView("panel3")}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#D5D0C3] bg-white hover:border-[#1A1C19] px-3 py-1.5 text-xs font-semibold text-[#1A1C19] transition-colors duration-200 cursor-pointer"
                >
                  &larr; Back to Results
                </button>

              </div>
              <div>
                <h3 className="font-serif-display text-2xl font-bold text-[#1A1C19]">
                  Save or share your report
                </h3>
                <p className="text-[14.5px] text-[#4B5563] mt-1">
                  Save a PDF without email. To share a link, enter your email below.
                </p>
              </div>

              <div className="pt-1 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full rounded-lg border border-[#D5D0C3] bg-white hover:border-[#1A1C19] py-2.5 text-sm font-medium cursor-pointer"
                >
                  Print or save all jobs as PDF
                </button>
              </div>
              <form onChange={invalidateReport} onSubmit={handleSaveReport} className="text-[14px]">
                <fieldset className="space-y-4 min-w-0 saved-fields" data-saved={!!savedReport} disabled={isSavingReport || !!savedReport}>
                <div hidden={!!savedReport}>
                  <label htmlFor="contact-email" className="block font-medium text-[#374151] mb-1.5">Email address *</label>
                  <input
                    maxLength={160} type="email"
                    required
                    id="contact-email" aria-label="Email address" value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="founder@company.com"
                    className="w-full h-11 rounded-md border border-[#1B5E3F] bg-white px-3.5 text-[15px]"
                  />
                </div>
                <div className="share-contact grid gap-3">
                  <div>
                    <label htmlFor="contact-company" className="block font-medium text-[#374151] mb-1.5">Company (optional)</label>
                    <input
                      type="text"
                      maxLength={120} id="contact-company" aria-label="Company name" value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme AI"
                      className="w-full h-11 rounded-md border border-[#D5D0C3] bg-white px-3.5 text-[15px]"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-role" className="block font-medium text-[#374151] mb-1.5">Role (optional)</label>
                    <select
                      id="contact-role" aria-label="Role" value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className="w-full rounded-md border border-[#D5D0C3] bg-white px-3.5 py-2.5 text-[15px]"
                    >
                      <option value="">Select role</option>
                      <option value="Eng Lead">Eng Lead</option>
                      <option value="Founder">Founder</option>
                      <option value="ML Engineer">ML Engineer</option>
                      <option value="Student">Student</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="contact-spend" className="block font-medium text-[#374151] mb-1.5">Monthly LLM spend (optional)</label>
                  <select
                    id="contact-spend" aria-label="Monthly spend" value={spendBand}
                    onChange={(e) => setSpendBand(e.target.value as typeof spendBand)}
                    className="w-full rounded-md border border-[#D5D0C3] bg-white px-3.5 py-2.5 text-[15px]"
                  >
                    <option value="">Select a range (USD)</option>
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
                  Join the price-drop alert waitlist
                </label>

                {report.savingsTier === "high_savings" && (
                  <label className="flex gap-2 text-sm">
                    <input type="checkbox" checked={reviewRequested}
                      onChange={(e) => setReviewRequested(e.target.checked)} />
                    Request a Meterline call by email when I save this report
                  </label>
                )}
                <p className="text-xs text-[#4B5563]">Anyone with the link can see models, usage volumes and cost estimates. Your email, company and workload names stay private.</p>
                {saveError && <p className="text-xs text-[#B44314] font-medium">{saveError}</p>}

                <button
                  type="submit"
                  disabled={isSavingReport || Boolean(savedReport)}
                  className="w-full rounded-lg bg-[#B44314] hover:bg-[#9A3412] disabled:opacity-60 py-3 text-[15.5px] font-semibold text-white shadow-sm cursor-pointer"
                >
                  {savedReport ? "Report saved" : isSavingReport ? "Generating Share Link..." : "Generate Shareable Link →"}
                </button>
                </fieldset>
              </form>

              {savedReport && (
                <div className="rounded-lg bg-[#ECFDF5] border border-[#1B5E3F]/25 p-4 space-y-2.5 text-[13px]">
                  <span className="font-semibold text-[#1B5E3F] block">
                    Public report saved ({savedReport.storage}) · contact details hidden
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#D5D0C3] rounded-md px-3 py-2 font-mono text-xs">
                    <span className="break-all select-all">{savedReport.publicUrl}</span>
                    <CopyShareButton url={savedReport.publicUrl} />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <Link href={savedReport.publicPath} className="font-semibold text-[#B44314] underline">
                      Open Public Report &rarr;
                    </Link>
                    <span className="text-[#4B5563]">
                      {savedReport.emailSent ? "Email accepted" : savedReport.emailNote ?? "Link ready"}
                    </span>
                  </div>
                </div>
              )}

              {savedReport && <button className="text-sm underline" type="button" onClick={()=>{
                invalidateReport();setEmail("");setCompanyName("");setRole("");setSpendBand("");setAlertOnly(false);setReviewRequested(false);
              }}>Create a separate link</button>}
            </div>
          </section>
        )}
        {!demoRunning && !demoVideoOpen && <StageGuide view={view} />}
      </main>

      <footer className="border-t border-[#D8D4C8] bg-[#FBF9F2]/90 py-3.5 print:hidden">
        <div className="mx-auto w-[92%] max-w-[1680px] px-4 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#6B7280]">
          <span>TOKENTRIM // {PROVIDERS.length} PROVIDERS · {MODELS.length} PRICE OPTIONS · 5 SEQUENTIAL LEVERS</span>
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
              ref={exitDemoRef} onClick={() => stopDemo(true)}
              className="ml-2 rounded border border-white/25 px-2.5 py-1 text-xs font-mono hover:bg-white/10 cursor-pointer"
            >
              Skip
            </button>
          </div>
        </>
      )}

      {/* Centered Walkthrough Video Modal (after demo showcase) */}
      {demoVideoOpen && (
        <div role="dialog" aria-modal="true" aria-label="Sample report walkthrough" className="fixed inset-0 z-50 bg-[#1A1C19]/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 print:hidden">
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
                ref={exitDemoRef} onClick={() => stopDemo(true)}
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
                    &ldquo;We run 40k support chats/mo on GPT-4o (2,000 in / 500 out) + a 200k nightly tagging job.&rdquo;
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                    <div className="rounded border border-[#D5D0C3] bg-white p-3"><strong>{DEFAULT_LINES[0].monthlyRequests.toLocaleString("en-US")}</strong><span className="block text-[#6B7280]">Monthly reqs</span></div>
                    <div className="rounded border border-[#1B5E3F] bg-[#ECFDF5] p-3"><strong>{DEFAULT_LINES[0].repeatedPrefixPct}%</strong><span className="block text-[#1B5E3F]">Cacheable prefix</span></div>
                    <div className="rounded border border-[#D5D0C3] bg-white p-3"><strong>{DEFAULT_LINES[1].batchEligiblePct}%</strong><span className="block text-[#6B7280]">Nightly batch</span></div>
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
                    <span>COST ESTIMATE</span>
                  </div>
                  <h4 className="font-serif-display text-xl font-bold text-[#1A1C19]">
                    Four independent changes and an optional discount
                  </h4>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">1. Model Switch</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">2. Prompt Caching</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">3. 24h Batch</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-white border border-[#D5D0C3] px-2.5 py-1">4. Optional routing</span>
                    <span>&rarr;</span>
                    <span className="rounded bg-[#ECFDF5] border border-[#1B5E3F] text-[#1B5E3F] px-2.5 py-1">5. Meterline -20%</span>
                  </div>
                  <p className="text-sm text-[#1B5E3F] font-semibold">
                    &rarr; Cuts {formatUsd(report.currentMonthlySpend)}/mo down to {formatUsd(report.optimizedMonthlySpend)}/mo ({formatUsd(net.annual)}/yr saved).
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
                    &rarr; Close the walkthrough to return to your own audit.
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
                  onClick={() => stopDemo(true)}
                  className="rounded-lg bg-[#B44314] hover:bg-[#9A3412] px-6 py-2.5 text-sm font-semibold text-white cursor-pointer"
                >
                  Return to my audit &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
