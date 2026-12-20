import { MODELS } from "@/lib/pricing";
import { DEFAULT_LINES, EXAMPLES, PanelView, UIWorkloadLine } from "@/lib/workload";
import { useCallback, useEffect, useRef, useState } from "react";

export interface DemoSnapshot {
  view: PanelView;
  notice: string | null;
  plainText: string;
  activeExample: string;
  lines: UIWorkloadLine[];
  confirmed: boolean;
  selectedLineIdx: number;
}

export function useDemo(params: {
  view: PanelView;
  setView: (v: PanelView) => void;
  intakeNotice: string | null;
  setIntakeNotice: (msg: string | null) => void;
  plainText: string;
  setPlainText: (txt: string) => void;
  activeExample: string;
  setActiveExample: (ex: string) => void;
  lines: UIWorkloadLine[];
  setLines: (lines: UIWorkloadLine[]) => void;
  confirmed: boolean;
  setConfirmed: (c: boolean) => void;
  selectedLineIdx: number;
  setSelectedLineIdx: (idx: number) => void;
}) {
  const {
    view,
    setView,
    intakeNotice,
    setIntakeNotice,
    plainText,
    setPlainText,
    activeExample,
    setActiveExample,
    lines,
    setLines,
    confirmed,
    setConfirmed,
    selectedLineIdx,
    setSelectedLineIdx,
  } = params;

  const [demoRunning, setDemoRunning] = useState(false);
  const [demoStep, setDemoStep] = useState("");
  const [demoChecklistCount, setDemoChecklistCount] = useState(5);
  const [demoToast, setDemoToast] = useState<string | null>(null);
  const [panel3Skeleton, setPanel3Skeleton] = useState(false);
  const [chartReveal, setChartReveal] = useState(true);
  const [demoCallout, setDemoCallout] = useState<{ title: string; detail: string } | null>(null);
  const [demoVideoOpen, setDemoVideoOpen] = useState(false);
  const [videoScene, setVideoScene] = useState(0);
  const [videoPlaying, setVideoPlaying] = useState(true);

  const demoTimersRef = useRef<number[]>([]);
  const demoSnapshotRef = useRef<DemoSnapshot | null>(null);
  const exitDemoRef = useRef<HTMLButtonElement>(null);
  const analyzeCardRef = useRef<HTMLDivElement | null>(null);
  const demoTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const demoParseBtnRef = useRef<HTMLButtonElement | null>(null);
  const demoChecklistRef = useRef<HTMLDivElement | null>(null);
  const demoExtractedRef = useRef<HTMLDivElement | null>(null);
  const demoCalcBtnRef = useRef<HTMLButtonElement | null>(null);
  const demoChartRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    if (demoVideoOpen || demoRunning) exitDemoRef.current?.focus({ preventScroll: true });
  }, [demoVideoOpen, demoRunning]);

  const restoreDemoSnapshot = useCallback(() => {
    const snap = demoSnapshotRef.current;
    if (!snap) return;
    demoSnapshotRef.current = null;
    setView(snap.view);
    requestAnimationFrame(() => document.getElementById("see-demo")?.focus({ preventScroll: true }));
    window.scrollTo({ top: 0, behavior: "instant" });
    setIntakeNotice(snap.notice);
    setPlainText(snap.plainText);
    setActiveExample(snap.activeExample);
    setLines(snap.lines);
    setConfirmed(snap.confirmed);
    setSelectedLineIdx(snap.selectedLineIdx);
  }, [
    setView,
    setIntakeNotice,
    setPlainText,
    setActiveExample,
    setLines,
    setConfirmed,
    setSelectedLineIdx,
  ]);

  const stopDemo = useCallback(
    (restoreUserDraft = false) => {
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
    },
    [restoreDemoSnapshot]
  );

  const clearDemoSnapshot = useCallback(() => {
    demoSnapshotRef.current = null;
  }, []);

  const queueDemo = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    demoTimersRef.current.push(id);
  }, []);

  const startCinematicDemo = useCallback(() => {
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
      setLines(DEFAULT_LINES);
      setSelectedLineIdx(0);
      setConfirmed(true);
      setView("panel3");
      setVideoScene(0);
      setVideoPlaying(false);
      setDemoVideoOpen(true);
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
      setDemoToast(`✦ Comparing ${MODELS.filter((m) => !m.baselineOnly).length} candidate prices...`);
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

    queueDemo(() => {
      setDemoRunning(false);
      setDemoStep("");
      setDemoToast(null);
      setDemoCallout(null);
      setVideoScene(3);
      setVideoPlaying(false);
      setDemoVideoOpen(true);
    }, tPanel3 + 3100);
  }, [
    stopDemo,
    view,
    intakeNotice,
    plainText,
    activeExample,
    lines,
    confirmed,
    selectedLineIdx,
    setView,
    setConfirmed,
    setActiveExample,
    setIntakeNotice,
    setPlainText,
    setLines,
    setSelectedLineIdx,
    queueDemo,
  ]);

  return {
    demoRunning,
    demoStep,
    demoChecklistCount,
    demoToast,
    panel3Skeleton,
    chartReveal,
    setChartReveal,
    demoCallout,
    demoVideoOpen,
    setDemoVideoOpen,
    videoScene,
    setVideoScene,
    videoPlaying,
    setVideoPlaying,
    exitDemoRef,
    analyzeCardRef,
    demoTextareaRef,
    demoParseBtnRef,
    demoChecklistRef,
    demoExtractedRef,
    demoCalcBtnRef,
    demoChartRef,
    startCinematicDemo,
    stopDemo,
    clearDemoSnapshot,
  };
}
