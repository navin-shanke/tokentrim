"use client";

import dynamic from "next/dynamic";
import { DemoOverlay } from "@/components/DemoOverlay";
import { Header } from "@/components/Header";
import { StageGuide } from "@/components/PlanChecks";
import { ProgressStepper } from "@/components/ProgressStepper";
import { DescribePanel } from "@/components/panels/DescribePanel";
import { useDemo } from "@/hooks/useDemo";
import { useNavigation } from "@/hooks/useNavigation";
import { useReport } from "@/hooks/useReport";
import { useWorkload } from "@/hooks/useWorkload";
import { MODELS, PROVIDERS } from "@/lib/pricing";
import { BG_MAP, BLANK_MANUAL_LINE, DEFAULT_LINES, EXAMPLES, PanelView } from "@/lib/workload";
import { useEffect, useState } from "react";

function LoadingPanel() {
  return <p role="status" className="py-8 text-center text-sm">Loading step…</p>;
}

const ResultsPanel = dynamic(() => import("@/components/panels/ResultsPanel").then((m) => m.ResultsPanel), { loading: LoadingPanel });
const ReviewPanel = dynamic(() => import("@/components/panels/ReviewPanel").then((m) => m.ReviewPanel), { loading: LoadingPanel });
const SharePanel = dynamic(() => import("@/components/panels/SharePanel").then((m) => m.SharePanel), { loading: LoadingPanel });

export default function HomePage() {
  const [view, setView] = useState<PanelView>("panel1");
  const [confirmed, setConfirmed] = useState(false);

  const {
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
  } = useWorkload();

  const {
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
  } = useDemo({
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
  });

  const reportState = useReport({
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
  });

  const { navigateToView, goView } = useNavigation({
    view,
    setView,
    confirmed,
    validationError,
    isParsing,
    cancelParsing,
    demoRunning,
    stopDemo,
    setIntakeNotice,
    setChartReveal,
  });

  useEffect(() => {
    return loadPersistedState((restoredView, isConfirmed) => {
      setConfirmed(isConfirmed);
      setView(restoredView);
    });
  }, [loadPersistedState]);

  useEffect(() => {
    persistState(view, confirmed, demoRunning || demoVideoOpen);
  }, [persistState, view, confirmed, demoRunning, demoVideoOpen]);

  function handleNewAudit() {
    const hasWork =
      confirmed ||
      plainText !== EXAMPLES[0].text ||
      lines !== DEFAULT_LINES ||
      Boolean(reportState.savedReport);
    if (
      hasWork &&
      typeof window !== "undefined" &&
      !window.confirm("Start a new audit and discard your current workload edits?")
    ) {
      return;
    }
    if (demoRunning) stopDemo(false);
    clearDemoSnapshot();
    cancelParsing();
    reportState.resetLeadForm();
    setEdited(false);
    setUndoDraft(null);
    setActiveExample("");
    setPlainText("");
    setLines([BLANK_MANUAL_LINE()]);
    setSelectedLineIdx(0);
    reportState.resetConfirmation();
    reportState.invalidateReport();
    setIntakeNotice(null);
    navigateToView("panel1");
  }

  const resetForEdit = () => {
    reportState.resetConfirmation();
    reportState.invalidateReport();
  };

  const totalMonthlyTokens = lines.reduce(
    (sum, l) => sum + l.monthlyRequests * (l.avgInputTokens + l.avgOutputTokens),
    0
  );

  return (
    <div
      className="min-h-screen flex flex-col bg-[#FBF9F2] bg-cover bg-bottom md:bg-fixed transition-[background-image] duration-300"
      style={{ backgroundImage: `url('${BG_MAP[view]}')` }}
    >
      <Header
        view={view}
        demoRunning={demoRunning}
        demoVideoOpen={demoVideoOpen}
        confirmed={confirmed}
        edited={edited}
        activeExample={activeExample}
        plainText={plainText}
        hasMonthlyRequests={Boolean(currentLine?.monthlyRequests)}
        onStartDemo={startCinematicDemo}
        onGoView={goView}
        onNewAudit={handleNewAudit}
      />

      <main
        id="audit-panel"
        tabIndex={-1}
        aria-label={({ panel1: "Describe", panel2: "Review", panel3: "Results", panel4: "Share" })[view]}
        inert={demoRunning || demoVideoOpen}
        className="flex-1 mx-auto w-[92%] max-w-[1680px] px-4 py-7 sm:py-9"
      >
        {storageWarning && (
          <p role="alert" className="p-3 bg-orange-50 mb-3 print:hidden">
            Browser storage is unavailable or damaged. Keep a copy before refreshing.
          </p>
        )}
        {undoDraft && !demoRunning && !demoVideoOpen && (view === "panel1" || view === "panel2") && (
          <p className="text-center p-2 bg-amber-50 mb-3 print:hidden">
            Replaced a draft.{" "}
            <button
              className="underline"
              onClick={() => {
                cancelParsing();
                reportState.invalidateReport();
                reportState.resetConfirmation();
                setIntakeNotice(null);
                setPlainText(undoDraft.plainText);
                setActiveExample(undoDraft.activeExample);
                setLines(undoDraft.lines);
                setSelectedLineIdx(undoDraft.selectedLineIdx);
                setEdited(true);
                setUndoDraft(null);
                goView(undoDraft.lines.some((l) => l.monthlyRequests) ? "panel2" : "panel1");
              }}
            >
              Undo replacement
            </button>
          </p>
        )}

        <ProgressStepper
          view={view}
          confirmed={confirmed}
          validationError={validationError}
          onGoView={goView}
        />

        {view === "panel1" && (
          <DescribePanel
            plainText={plainText}
            activeExample={activeExample}
            edited={edited}
            confirmed={confirmed}
            isParsing={isParsing}
            intakeNotice={intakeNotice}
            lines={lines}
            currentLine={currentLine}
            demoStep={demoStep}
            analyzeCardRef={analyzeCardRef}
            demoTextareaRef={demoTextareaRef}
            demoParseBtnRef={demoParseBtnRef}
            onPlainTextChange={(val) => {
              if (edited || confirmed) rememberDraft();
              setEdited(false);
              setPlainText(val);
              setActiveExample("");
              if (
                edited ||
                confirmed ||
                activeExample ||
                lines.length > 1 ||
                currentLine.monthlyRequests ||
                currentLine.avgInputTokens ||
                currentLine.avgOutputTokens
              ) {
                setLines([BLANK_MANUAL_LINE()]);
                setSelectedLineIdx(0);
              }
              reportState.resetConfirmation();
              setIntakeNotice(null);
              reportState.invalidateReport();
            }}
            onSelectExample={(exId) => selectExample(exId, resetForEdit, confirmed)}
            onParseWorkload={() =>
              parseWorkload(() => navigateToView("panel2"), resetForEdit)
            }
            onEnterManually={() => {
              setIntakeNotice(null);
              resetForEdit();
              if (activeExample) setPlainText("");
              setActiveExample("");
              setLines([BLANK_MANUAL_LINE()]);
              setSelectedLineIdx(0);
              goView("panel2");
            }}
            onResumeReview={() => goView("panel2")}
            onGoView={goView}
          />
        )}

        {view === "panel2" && (
          <ReviewPanel
            lines={lines}
            safeLineIdx={safeLineIdx}
            currentLine={currentLine}
            plainText={plainText}
            isParsing={isParsing}
            demoRunning={demoRunning}
            demoStep={demoStep}
            demoChecklistCount={demoChecklistCount}
            intakeNotice={intakeNotice}
            validationError={validationError}
            demoChecklistRef={demoChecklistRef}
            demoExtractedRef={demoExtractedRef}
            demoCalcBtnRef={demoCalcBtnRef}
            onSelectLineIdx={setSelectedLineIdx}
            onAddLine={() => addLine(resetForEdit)}
            onRemoveLine={(idx) => removeLine(idx, resetForEdit)}
            onUpdateLine={(idx, patch) => updateLine(idx, patch, resetForEdit)}
            onReparse={() => parseWorkload(() => navigateToView("panel2"), resetForEdit)}
            onCancelParsing={cancelParsing}
            onGoView={goView}
            onConfirm={() => {
              setConfirmed(true);
              navigateToView("panel3");
              setChartReveal(false);
              window.setTimeout(() => setChartReveal(true), 60);
            }}
          />
        )}

        {view === "panel3" && (
          <ResultsPanel
            lines={lines}
            safeLineIdx={safeLineIdx}
            currentLine={currentLine}
            report={reportState.report}
            currentLineResult={reportState.currentLineResult}
            net={reportState.net}
            changeLabel={reportState.changeLabel}
            amountTone={reportState.amountTone}
            summaryTone={reportState.summaryTone}
            changePct={reportState.changePct}
            upgrade={reportState.upgrade}
            leverBreakdown={reportState.leverBreakdown}
            donutSlices={reportState.donutSlices}
            donutCircumference={reportState.donutCircumference}
            panel3Skeleton={panel3Skeleton}
            chartReveal={chartReveal}
            demoRunning={demoRunning}
            showComparisonOnPanel3={reportState.showComparisonOnPanel3}
            savedReport={Boolean(reportState.savedReport)}
            isSavingReport={reportState.isSavingReport}
            totalMonthlyTokens={totalMonthlyTokens}
            demoChartRef={demoChartRef}
            onSelectLineIdx={setSelectedLineIdx}
            onToggleComparison={() => reportState.setShowComparisonOnPanel3((p) => !p)}
            onGoView={goView}
            onRequestCall={() => {
              reportState.invalidateReport();
              reportState.setReviewRequested(true);
              goView("panel4");
            }}
            onJoinWaitlist={() => {
              reportState.invalidateReport();
              reportState.setAlertOnly(true);
              goView("panel4");
            }}
          />
        )}

        {view === "panel4" && (
          <SharePanel
            lines={lines}
            report={reportState.report}
            net={reportState.net}
            changeLabel={reportState.changeLabel}
            amountTone={reportState.amountTone}
            summaryTone={reportState.summaryTone}
            changePct={reportState.changePct}
            upgrade={reportState.upgrade}
            leverBreakdown={reportState.leverBreakdown}
            email={reportState.email}
            companyName={reportState.companyName}
            role={reportState.role}
            spendBand={reportState.spendBand}
            alertOnly={reportState.alertOnly}
            reviewRequested={reportState.reviewRequested}
            isSavingReport={reportState.isSavingReport}
            saveError={reportState.saveError}
            savedReport={reportState.savedReport}
            onEmailChange={reportState.setEmail}
            onCompanyChange={reportState.setCompanyName}
            onRoleChange={reportState.setRole}
            onSpendBandChange={reportState.setSpendBand}
            onAlertOnlyChange={reportState.setAlertOnly}
            onReviewRequestedChange={reportState.setReviewRequested}
            onInvalidateReport={reportState.invalidateReport}
            onSaveReport={reportState.handleSaveReport}
            onCreateSeparateLink={() => {
              reportState.invalidateReport();
              reportState.resetLeadForm();
              reportState.setAlertOnly(false);
              reportState.setReviewRequested(false);
            }}
            onGoView={goView}
          />
        )}

        {!demoRunning && !demoVideoOpen && <StageGuide view={view} />}
      </main>

      <footer className="border-t border-[#D8D4C8] bg-[#FBF9F2]/90 py-3.5 print:hidden">
        <div className="mx-auto w-[92%] max-w-[1680px] px-4 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#6B7280]">
          <span>
            TOKENTRIM // {PROVIDERS.length} PROVIDERS · {MODELS.length} PRICE OPTIONS · 5 SEQUENTIAL LEVERS
          </span>
          <span>BUILT FOR METERLINE</span>
        </div>
      </footer>

      <DemoOverlay
        demoRunning={demoRunning}
        demoCallout={demoCallout}
        demoToast={demoToast}
        demoVideoOpen={demoVideoOpen}
        videoScene={videoScene}
        videoPlaying={videoPlaying}
        exitDemoRef={exitDemoRef}
        report={reportState.report}
        net={reportState.net}
        onStopDemo={stopDemo}
        onStartDemo={startCinematicDemo}
        onCloseVideoForReplay={() => setDemoVideoOpen(false)}
        onSelectScene={(idx) => {
          setVideoScene(idx);
          setVideoPlaying(false);
        }}
        onTogglePlay={() => setVideoPlaying((p) => !p)}
      />
    </div>
  );
}
