import { revealElement } from "@/hooks/useNavigation";
import { PanelView } from "@/lib/workload";
import Image from "next/image";

export interface HeaderProps {
  view: PanelView;
  demoRunning: boolean;
  demoVideoOpen: boolean;
  confirmed: boolean;
  edited: boolean;
  activeExample: string;
  plainText: string;
  hasMonthlyRequests: boolean;
  onStartDemo: () => void;
  onGoView: (view: PanelView) => void;
  onNewAudit: () => void;
}

export function Header({
  view,
  demoRunning,
  demoVideoOpen,
  confirmed,
  edited,
  activeExample,
  plainText,
  hasMonthlyRequests,
  onStartDemo,
  onGoView,
  onNewAudit,
}: HeaderProps) {
  const isAppHeader = view !== "panel1";

  return (
    <header
      inert={demoRunning || demoVideoOpen}
      data-home={view === "panel1"}
      className="border-b border-[#D8D4C8] bg-[#FBF9F2]/98 backdrop-blur-sm sticky top-0 z-30 print:hidden"
    >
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
          <nav
            aria-label="Primary"
            className="flex items-center gap-7 xl:gap-10 text-[15.5px] font-medium text-[#374151] whitespace-nowrap"
          >
            <button
              type="button"
              onClick={() => revealElement("how-it-works")}
              className="hover:text-[#111827] cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => revealElement("example-presets")}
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
              id="see-demo"
              onClick={onStartDemo}
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D5D0C3] bg-white hover:border-[#111827] px-2.5 py-1.5 sm:px-5 sm:py-2.5 text-xs sm:text-[15px] font-medium text-[#111827] whitespace-nowrap cursor-pointer"
            >
              &#9654; See Demo
            </button>
            <button
              type="button"
              onClick={() => {
                if (!confirmed && !edited && !activeExample && plainText.trim() && !hasMonthlyRequests) {
                  revealElement("description-entry");
                } else {
                  onGoView("panel2");
                }
              }}
              className="rounded-md bg-[#B44314] hover:bg-[#9A3412] px-3 py-1.5 sm:px-6 sm:py-2.5 text-xs sm:text-[15px] font-semibold text-white whitespace-nowrap transition cursor-pointer"
            >
              {edited || confirmed
                ? "Resume audit"
                : !activeExample && plainText.trim()
                  ? "Edit input"
                  : "Get Started"}{" "}
              &rarr;
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onNewAudit}
              className="inline-flex items-center gap-2 rounded-md border border-[#D5D0C3] bg-white hover:border-[#111827] px-3.5 py-2 text-xs sm:text-[14.5px] font-medium text-[#1A1C19] transition-colors duration-200 cursor-pointer"
            >
              + New Audit
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
