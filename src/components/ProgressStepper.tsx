import { PanelView } from "@/lib/workload";

export interface ProgressStepperProps {
  view: PanelView;
  confirmed: boolean;
  validationError: string | null;
  onGoView: (view: PanelView) => void;
}

const STEPS: ReadonlyArray<{ id: PanelView; n: number; label: string }> = [
  { id: "panel1", n: 1, label: "Describe" },
  { id: "panel2", n: 2, label: "Review" },
  { id: "panel3", n: 3, label: "Results" },
  { id: "panel4", n: 4, label: "Share" },
];

export function ProgressStepper({
  view,
  confirmed,
  validationError,
  onGoView,
}: ProgressStepperProps) {
  if (view === "panel1") return null;

  const activeStep = view === "panel2" ? 2 : view === "panel3" ? 3 : 4;
  const lockedReason = "Confirm your workload in Review to unlock Results and Share.";

  return (
    <nav aria-label="Audit progress" className="mb-6 sm:mb-8 print:hidden space-y-2">
      <div className="flex items-center justify-center gap-1.5 sm:gap-5 text-xs sm:text-sm font-medium flex-wrap">
        {STEPS.map((step, i) => {
          const done = step.n < activeStep;
          const active = step.n === activeStep;
          const locked =
            (step.id === "panel3" || step.id === "panel4") &&
            (!confirmed || Boolean(validationError));
          return (
            <div key={step.id} className="flex items-center gap-1.5 sm:gap-5">
              <button
                type="button"
                disabled={locked || active}
                aria-disabled={locked || undefined}
                aria-current={active ? "step" : undefined}
                title={locked ? lockedReason : undefined}
                onClick={() => onGoView(step.id)}
                className={`flex items-center gap-1.5 sm:gap-2 transition-all duration-200 rounded-full px-2 py-1 ${
                  locked
                    ? "opacity-45 cursor-not-allowed"
                    : active
                      ? "cursor-default"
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
  );
}
