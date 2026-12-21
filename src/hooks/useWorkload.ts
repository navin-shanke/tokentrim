import { MAX_INTAKE_CHARS } from "@/lib/intake-limit";
import { CATALOG_DATE, MODELS, WORKLOAD_LIMITS } from "@/lib/pricing";
import {
  BLANK_MANUAL_LINE,
  DEFAULT_LINES,
  EXAMPLES,
  PanelView,
  STORAGE_KEY,
  UIWorkloadLine,
  sanitizeLine,
} from "@/lib/workload";
import { constraintIssue, draftIssue, hasRepeatedJob } from "@/lib/cost-engine";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addressPanel, alignAddress } from "./useNavigation";

export interface UndoDraft {
  lines: UIWorkloadLine[];
  plainText: string;
  activeExample: string;
  selectedLineIdx: number;
}

export function useWorkload() {
  const [plainText, setPlainText] = useState(EXAMPLES[0].text);
  const [activeExample, setActiveExample] = useState("support");
  const [lines, setLines] = useState<UIWorkloadLine[]>(DEFAULT_LINES);
  const [selectedLineIdx, setSelectedLineIdx] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [intakeNotice, setIntakeNotice] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState(false);
  const [edited, setEdited] = useState(false);
  const [undoDraft, setUndoDraft] = useState<UndoDraft | null>(null);

  const parseAbortRef = useRef<AbortController | null>(null);
  const parseSeqRef = useRef(0);

  const draftKey = useMemo(
    () =>
      JSON.stringify([
        CATALOG_DATE,
        lines.map((l) => [
          l.id,
          l.label,
          l.modelId,
          l.monthlyRequests,
          l.avgInputTokens,
          l.avgOutputTokens,
          l.exactInputTokens ?? null,
          l.exactOutputTokens ?? null,
          l.taskType,
          l.isCustomTask ? l.customTaskLabel ?? "" : "",
          Boolean(l.customTaskNeedsTarget),
          Boolean(l.sensitiveWorkload),
          l.quality,
          l.repeatedPrefixPct,
          l.alreadyCachedPct ?? 0,
          l.batchEligiblePct,
          l.alreadyBatchedPct ?? 0,
          l.routingPct ?? 0,
          l.scope ?? "all",
        ]),
      ]),
    [lines]
  );

  const validationError = useMemo(() => {
    if (hasRepeatedJob(lines)) {
      return "This job is already counted. Use the scenario controls on Results to compare assumptions, or give genuinely separate jobs different names.";
    }
    for (let i = 0; i < lines.length; i += 1) {
      const l = lines[i];
      if (l.customTaskNeedsTarget) {
        return `Job ${i + 1} — Select the closest supported workload category for model comparison.`;
      }
      const issue = draftIssue(l) || constraintIssue(l);
      if (issue) return `Job ${i + 1} — ${issue}`;
      if (!l.label.trim()) return `Workload #${i + 1}: Name is required.`;
    }
    return null;
  }, [lines]);

  const safeLineIdx = Math.min(selectedLineIdx, Math.max(0, lines.length - 1));
  const currentLine = lines[safeLineIdx] ?? lines[0];

  const loadPersistedState = useCallback(
    (onRestore: (view: PanelView, isConfirmed: boolean) => void) => {
      let active = true;
      queueMicrotask(() => {
        if (!active) return;
        try {
          const raw = window.localStorage.getItem(STORAGE_KEY);
          if (!raw) {
            alignAddress("panel1");
            return;
          }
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
          if (
            !Array.isArray(parsed.lines) ||
            !parsed.lines.length ||
            parsed.lines.some((l) => !l || typeof l !== "object")
          ) {
            return;
          }
          const restored = parsed.lines.slice(0, WORKLOAD_LIMITS.MAX_LINES).map(sanitizeLine);
          const ids = new Set<string>();
          const catalogChanged = parsed.catalogDate !== CATALOG_DATE;
          let unknown = false;
          let needsReview = catalogChanged || restored.length !== parsed.lines.length;
          restored.forEach((line, i) => {
            const old = parsed.lines![i];
            if (!MODELS.some((m) => m.id === old.modelId)) {
              unknown = true;
              line.monthlyRequests = 0;
              needsReview = true;
            }
            if (ids.has(line.id)) line.id = crypto.randomUUID();
            ids.add(line.id);
            if (
              [
                "id",
                "label",
                "modelId",
                "quality",
                "taskType",
                "monthlyRequests",
                "avgInputTokens",
                "avgOutputTokens",
                "batchEligiblePct",
                "repeatedPrefixPct",
                "alreadyCachedPct",
                "alreadyBatchedPct",
                "routingPct",
              ].some(
                (key) => old[key as keyof UIWorkloadLine] !== line[key as keyof UIWorkloadLine]
              ) ||
              (old.scope ?? "all") !== line.scope ||
              !line.label.trim() ||
              !line.monthlyRequests ||
              !line.avgInputTokens ||
              !line.avgOutputTokens
            ) {
              needsReview = true;
            }
          });
          if (restored.some(draftIssue) || restored.some(constraintIssue) || hasRepeatedJob(restored)) {
            needsReview = true;
          }
          setEdited(parsed.edited ?? !parsed.activeExample);
          setLines(restored);
          if (typeof parsed.plainText === "string") {
            setPlainText(parsed.plainText.slice(0, MAX_INTAKE_CHARS));
          }
          if (typeof parsed.activeExample === "string") setActiveExample(parsed.activeExample);
          if (Number.isInteger(parsed.selectedLineIdx)) {
            setSelectedLineIdx(Math.max(0, Math.min(restored.length - 1, parsed.selectedLineIdx!)));
          }
          const isConfirmed = parsed.confirmed === true && !needsReview;
          if (unknown) {
            setIntakeNotice(
              "An earlier model is unavailable. Choose the correct model and re-enter its monthly requests."
            );
          } else if (catalogChanged) {
            setIntakeNotice("Prices have changed. Check the saved workload before confirming.");
          }
          const target = addressPanel() ?? parsed.view;
          if (target && ["panel1", "panel2", "panel3", "panel4"].includes(target)) {
            const resolved =
              (target === "panel3" || target === "panel4") && !isConfirmed ? "panel2" : target;
            alignAddress(resolved);
            onRestore(resolved, isConfirmed);
          } else {
            onRestore("panel1", isConfirmed);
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
    },
    []
  );

  const persistState = useCallback(
    (view: PanelView, confirmed: boolean, paused: boolean) => {
      if (!hydrated || paused) return;
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            edited,
            catalogDate: CATALOG_DATE,
            view,
            plainText,
            activeExample,
            lines,
            confirmed,
            selectedLineIdx,
          })
        );
      } catch {
        queueMicrotask(() => setStorageWarning(true));
      }
    },
    [hydrated, edited, plainText, activeExample, lines, selectedLineIdx]
  );

  const cancelParsing = useCallback(() => {
    parseAbortRef.current?.abort();
    parseAbortRef.current = null;
    parseSeqRef.current += 1;
    setIsParsing(false);
    setIntakeNotice("Parsing cancelled. You can edit your workload manually below.");
  }, []);

  const rememberDraft = useCallback(() => {
    if (edited || (!activeExample && plainText.trim())) {
      setUndoDraft({ lines, plainText, activeExample, selectedLineIdx });
    }
  }, [edited, activeExample, plainText, lines, selectedLineIdx]);

  const selectExample = useCallback(
    (exId: string, onReset: () => void, wasConfirmed = false) => {
      const found = EXAMPLES.find((e) => e.id === exId);
      if (!found) return;
      if (wasConfirmed || edited || (!activeExample && plainText.trim())) {
        setUndoDraft({ lines, plainText, activeExample, selectedLineIdx });
      }
      setEdited(false);
      setActiveExample(found.id);
      setPlainText(found.text);
      setLines(found.lines);
      setSelectedLineIdx(0);
      onReset();
      setIntakeNotice(null);
    },
    [edited, activeExample, plainText, lines, selectedLineIdx]
  );

  const parseWorkload = useCallback(
    async (onStart: () => void, onBeforeReplace: () => void) => {
      const trimmed = plainText.trim();
      if (
        trimmed &&
        edited &&
        !window.confirm(
          "Re-read the description? If it succeeds it will replace your manual edits. You can undo this on Review."
        )
      ) {
        return;
      }
      if (!trimmed) {
        setIntakeNotice("Please describe your workload first, or pick an example.");
        return;
      }
      parseAbortRef.current?.abort();
      const controller = new AbortController();
      parseAbortRef.current = controller;
      const seq = ++parseSeqRef.current;
      const timeout = window.setTimeout(() => controller.abort(), 22000);

      onBeforeReplace();
      setIsParsing(true);
      setIntakeNotice(null);
      onStart();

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
          setLines(
            data.lines
              .slice(0, WORKLOAD_LIMITS.MAX_LINES)
              .map((l, idx) => sanitizeLine({ ...l, routingPct: l.routingPct ?? 0 }, idx))
          );
          setActiveExample("");
          setSelectedLineIdx(0);
        }
      } catch (err) {
        if (seq !== parseSeqRef.current) return;
        if (err instanceof DOMException && err.name === "AbortError") {
          setIntakeNotice("Parsing timed out. Enter your workload manually below.");
          return;
        }
        setIntakeNotice(
          "Network error while parsing. Review and edit your values manually below."
        );
      } finally {
        window.clearTimeout(timeout);
        if (seq === parseSeqRef.current) {
          parseAbortRef.current = null;
          setIsParsing(false);
        }
      }
    },
    [plainText, edited, rememberDraft]
  );

  const updateLine = useCallback(
    (idx: number, patch: Partial<UIWorkloadLine>, onInvalidate: () => void) => {
      setEdited(true);
      if (patch.taskType && !["chat", "code", "rag", "agentic"].includes(patch.taskType)) {
        patch.routingPct = 0;
      }
      onInvalidate();
      setLines((prev) =>
        prev.map((item, i) => {
          if (i !== idx) return item;
          const volumeEdited =
            "monthlyRequests" in patch || "avgInputTokens" in patch || "avgOutputTokens" in patch;
          const clearingExact =
            volumeEdited && !("exactInputTokens" in patch) && !("exactOutputTokens" in patch);
          return sanitizeLine(
            {
              ...item,
              ...patch,
              ...(clearingExact
                ? {
                    exactInputTokens: undefined,
                    exactOutputTokens: undefined,
                    inputSource: patch.inputSource ?? "manual",
                  }
                : {}),
              inferredFields: item.inferredFields?.filter((field) => !(field in patch)),
            },
            i
          );
        })
      );
    },
    []
  );

  const addLine = useCallback(
    (onInvalidate: () => void) => {
      if (lines.length >= WORKLOAD_LIMITS.MAX_LINES) return;
      onInvalidate();
      setEdited(true);
      const nextIdx = lines.length;
      setLines((prev) => [...prev, { ...BLANK_MANUAL_LINE(), label: `Workload #${nextIdx + 1}` }]);
      setSelectedLineIdx(nextIdx);
    },
    [lines.length]
  );

  const removeLine = useCallback(
    (idx: number, onInvalidate: () => void) => {
      if (lines.length <= 1) return;
      onInvalidate();
      setEdited(true);
      setLines((prev) => prev.filter((_, i) => i !== idx));
      setSelectedLineIdx((prev) =>
        Math.max(0, Math.min(prev > idx ? prev - 1 : prev, lines.length - 2))
      );
    },
    [lines.length]
  );

  useEffect(() => {
    return () => {
      parseAbortRef.current?.abort();
    };
  }, []);

  return {
    plainText,
    setPlainText,
    activeExample,
    setActiveExample,
    lines,
    setLines,
    selectedLineIdx,
    setSelectedLineIdx,
    safeLineIdx,
    currentLine,
    hydrated,
    isParsing,
    intakeNotice,
    setIntakeNotice,
    storageWarning,
    setStorageWarning,
    edited,
    setEdited,
    undoDraft,
    setUndoDraft,
    draftKey,
    validationError,
    loadPersistedState,
    persistState,
    cancelParsing,
    rememberDraft,
    selectExample,
    parseWorkload,
    updateLine,
    addLine,
    removeLine,
  };
}
