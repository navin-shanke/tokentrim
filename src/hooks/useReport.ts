import { calculateCostReport, costChange, describePercent } from "@/lib/cost-engine";
import { RECEIPT_KEY, UIWorkloadLine } from "@/lib/workload";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type SpendBand = "" | "under_100" | "100_to_1k" | "1k_to_10k" | "over_10k";

export interface SavedReportInfo {
  publicUrl: string;
  publicPath: string;
  storage: string;
  emailSent: boolean;
  emailNote: string | null;
}

export function useReport(params: {
  confirmed: boolean;
  setConfirmed: (c: boolean) => void;
  lines: UIWorkloadLine[];
  safeLineIdx: number;
  validationError: string | null;
  draftKey: string;
  hydrated: boolean;
  demoRunning: boolean;
  demoVideoOpen: boolean;
  setStorageWarning: (warn: boolean) => void;
}) {
  const {
    confirmed,
    setConfirmed,
    lines,
    safeLineIdx,
    validationError,
    draftKey,
    hydrated,
    demoRunning,
    demoVideoOpen,
    setStorageWarning,
  } = params;
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<SpendBand>("");
  const [showComparisonOnPanel3, setShowComparisonOnPanel3] = useState(false);
  const [reviewRequested, setReviewRequested] = useState(false);
  const [alertOnly, setAlertOnly] = useState(false);
  const [isSavingReport, setIsSavingReport] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedReport, setSavedReport] = useState<SavedReportInfo | null>(null);

  const saveSeqRef = useRef(0);
  const requestKey = useRef<string | null>(null);
  const restoredSave = useRef(false);

  // One receipt per browsing tab. Never put the email or company in browser storage.
  useEffect(() => {
    if (!hydrated || restoredSave.current || demoRunning || demoVideoOpen) return;
    restoredSave.current = true;
    try {
      const receipt = JSON.parse(sessionStorage.getItem(RECEIPT_KEY) || "null");
      if (!confirmed || receipt?.draft !== draftKey) return;
      if (typeof receipt.retry === "string" && /^[0-9a-f-]{36}$/i.test(receipt.retry)) {
        requestKey.current = receipt.retry;
      }
      if (typeof receipt.path === "string" && /^\/report\/[a-f0-9]{32}$/.test(receipt.path)) {
        queueMicrotask(() =>
          setSavedReport({
            publicPath: receipt.path,
            publicUrl: window.location.origin + receipt.path,
            storage: "supabase",
            emailSent: false,
            emailNote: "Link restored in this tab. Check your original email for delivery.",
          })
        );
      }
    } catch {
      /* Browsers may block session storage. */
    }
  }, [hydrated, confirmed, draftKey, demoRunning, demoVideoOpen]);

  const report = useMemo(
    () => calculateCostReport(confirmed && !validationError ? lines : []),
    [confirmed, lines, validationError]
  );
  const currentLineResult = report.lines[safeLineIdx] ?? report.lines[0];
  const net = costChange(report.currentMonthlySpend, report.optimizedMonthlySpend);
  const changeLabel = net.increase ? "increase" : net.monthly ? "savings" : "change";
  const amountTone = net.increase
    ? "text-[#B44314]"
    : net.monthly
      ? "text-[#1B5E3F]"
      : "text-[#374151]";
  const summaryTone = net.increase
    ? "bg-[#FFF7ED] border-[#B44314]/30"
    : net.monthly
      ? "bg-[#ECFDF5] border-[#1B5E3F]/25"
      : "bg-[#F5F4EF] border-[#D5D0C3]";
  const changePct = describePercent(report.currentMonthlySpend, report.optimizedMonthlySpend);
  const upgrade = report.lines.some(
    (line) => line.qualityWarning && line.optimizedMonthlyCost > line.currentMonthlyCost
  );

  const { downgrade, caching, batch, routing } = report.leverTotals;
  const leverSum = Math.abs(downgrade) + caching + batch + routing || 1;
  const leverBreakdown = useMemo(
    () => [
      {
        label: "Model switch",
        detail:
          lines.length > 1
            ? "Across all workloads"
            : `${currentLineResult?.currentModel.name ?? "Current"} → ${currentLineResult?.recommendedModel.name ?? "Recommended"}`,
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
    ],
    [lines.length, currentLineResult, report.leverTotals, downgrade, leverSum]
  );

  const donutCircumference = 289.03;
  const donutSlices = useMemo(() => {
    let offset = 0;
    return leverBreakdown.map((item) => {
      const len = (Math.abs(item.amount) / leverSum) * donutCircumference;
      const slice = { ...item, len, offset };
      offset += len;
      return slice;
    });
  }, [leverBreakdown, leverSum]);

  const resetConfirmation = useCallback(() => {
    setConfirmed(false);
    setReviewRequested(false);
    setAlertOnly(false);
  }, [setConfirmed]);

  const invalidateReport = useCallback(() => {
    requestKey.current = null;
    try {
      sessionStorage.removeItem(RECEIPT_KEY);
    } catch {
      /* session storage unavailable */
    }
    saveSeqRef.current += 1;
    setIsSavingReport(false);
    setSavedReport(null);
    setSaveError(null);
  }, []);

  const resetLeadForm = useCallback(() => {
    setEmail("");
    setCompanyName("");
    setRole("");
    setSpendBand("");
    setShowComparisonOnPanel3(false);
  }, []);

  const handleSaveReport = useCallback(
    async (e: React.FormEvent) => {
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
        const remember = (path?: string) => {
          try {
            sessionStorage.setItem(
              RECEIPT_KEY,
              JSON.stringify({ draft: draftKey, retry: requestKey.current, path })
            );
          } catch {
            setStorageWarning(true);
          }
        };
        remember();
        const res = await fetch("/api/reports", {
          method: "POST",
          signal: AbortSignal.timeout(25000),
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": requestKey.current,
          },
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
              ...(l.exactInputTokens ? { exactInputTokens: l.exactInputTokens } : {}),
              ...(l.exactOutputTokens ? { exactOutputTokens: l.exactOutputTokens } : {}),
              ...(l.isCustomTask
                ? { isCustomTask: true, customTaskLabel: l.customTaskLabel?.trim() }
                : {}),
              ...(l.sensitiveWorkload ? { sensitiveWorkload: true } : {}),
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
        setSaveError(
          "Save status unknown. Retry with the same details to recover the existing link if the first save reached storage."
        );
      } finally {
        if (seq === saveSeqRef.current) setIsSavingReport(false);
      }
    },
    [
      confirmed,
      validationError,
      isSavingReport,
      savedReport,
      email,
      companyName,
      role,
      spendBand,
      alertOnly,
      reviewRequested,
      report.savingsTier,
      lines,
      draftKey,
      setStorageWarning,
    ]
  );

  return {
    email,
    setEmail,
    companyName,
    setCompanyName,
    role,
    setRole,
    spendBand,
    setSpendBand,
    showComparisonOnPanel3,
    setShowComparisonOnPanel3,
    reviewRequested,
    setReviewRequested,
    alertOnly,
    setAlertOnly,
    isSavingReport,
    saveError,
    savedReport,
    report,
    currentLineResult,
    net,
    changeLabel,
    amountTone,
    summaryTone,
    changePct,
    upgrade,
    leverBreakdown,
    donutSlices,
    donutCircumference,
    resetConfirmation,
    invalidateReport,
    resetLeadForm,
    handleSaveReport,
  };
}
