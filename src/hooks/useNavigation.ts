import { PanelView } from "@/lib/workload";
import { useCallback, useEffect } from "react";

export const panelUrl = (view: PanelView) =>
  window.location.pathname + window.location.search + (view === "panel1" ? "" : `#/${view}`);

export const addressPanel = (): PanelView | null => {
  const match = /^#\/(panel[1-4])$/.exec(window.location.hash);
  return match ? (match[1] as PanelView) : null;
};

export function alignAddress(view: PanelView) {
  if (window.location.hash !== (view === "panel1" ? "" : `#/${view}`)) {
    window.history.replaceState({ ...window.history.state, view }, "", panelUrl(view));
  }
}

export function revealElement(id: string) {
  const node = document.getElementById(id);
  if (!node) return;
  node.focus({ preventScroll: true });
  node.scrollIntoView({
    block: "center",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}

export function useNavigation(params: {
  view: PanelView;
  setView: (view: PanelView) => void;
  confirmed: boolean;
  validationError: string | null;
  isParsing: boolean;
  cancelParsing: () => void;
  demoRunning: boolean;
  stopDemo: (restore?: boolean) => void;
  setIntakeNotice: (msg: string | null) => void;
  setChartReveal: (reveal: boolean) => void;
}) {
  const {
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
  } = params;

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
        alignAddress("panel2");
        setView("panel2");
        return;
      }
      setView(target);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [confirmed, setView]);

  const navigateToView = useCallback(
    (next: PanelView) => {
      setView(next);
      if (typeof window !== "undefined") {
        if (next !== view) {
          requestAnimationFrame(() => {
            document.getElementById("audit-panel")?.focus({ preventScroll: true });
          });
        }
        const targetHash = panelUrl(next);
        if (window.location.hash !== (next === "panel1" ? "" : `#/${next}`)) {
          window.history.pushState({ view: next }, "", targetHash);
        }
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    },
    [view, setView]
  );

  const goView = useCallback(
    (next: PanelView) => {
      if (isParsing && next !== "panel2") cancelParsing();
      if (demoRunning) stopDemo(false);
      if ((next === "panel3" || next === "panel4") && (!confirmed || validationError)) {
        setIntakeNotice(
          validationError || "Please review and confirm your workload before viewing financial results."
        );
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
    },
    [
      isParsing,
      cancelParsing,
      demoRunning,
      stopDemo,
      confirmed,
      validationError,
      setIntakeNotice,
      navigateToView,
      setChartReveal,
    ]
  );

  return { navigateToView, goView };
}
