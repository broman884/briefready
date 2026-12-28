import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Menu, PanelRightOpen } from "lucide-react";
import type { BriefReadyReport } from "../types/brief";
import { SparkleMark } from "./SparkleMark";

interface TopBarProps {
  hasReport: boolean;
  artifactOpen: boolean;
  analysisMode: BriefReadyReport["analysisMode"];
  preferLlm: boolean;
  hasApiKey: boolean;
  onOpenMobileMenu: () => void;
  onOpenSettings: () => void;
  onOpenCanvas: () => void;
}

export function TopBar({
  hasReport,
  artifactOpen,
  analysisMode,
  preferLlm,
  hasApiKey,
  onOpenMobileMenu,
  onOpenSettings,
  onOpenCanvas,
}: TopBarProps) {
  const isLlmActive =
    analysisMode === "llm-verified" || (preferLlm && hasApiKey);

  return (
    <header className="sticky top-0 z-30 h-[52px] shrink-0 bg-[#FCFAF7]/90 backdrop-blur-md dark:bg-[#141312]/90">
      <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left: mobile menu toggle + bespoke BriefReady mark + quiet engine selector */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] lg:hidden dark:text-[#A39E93] dark:hover:bg-[#1B1A18] dark:hover:text-[#F5F2EB]"
          >
            <Menu className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-2">
            <SparkleMark size="sm" />
            <span className="font-editorial truncate text-[17px] font-medium tracking-[-0.01em] text-[#181715] dark:text-[#F5F2EB]">
              BriefReady
            </span>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onOpenSettings}
            title="Switch between 100% Local Engine and optional Gemini 2.5 API"
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#EAE4D9] bg-[#FFFFFF]/80 px-2.5 py-1 text-[11.5px] font-medium text-[#5C5951] transition-colors hover:border-[#181715]/25 hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:border-[#2F2C27] dark:bg-[#1B1A18]/80 dark:text-[#A39E93] dark:hover:border-[#F5F2EB]/25 dark:hover:text-[#F5F2EB]"
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                isLlmActive ? "bg-[#181715] dark:bg-[#F5F2EB]" : "bg-[#10B981]"
              }`}
              aria-hidden="true"
            />
            <span className="sm:hidden">{isLlmActive ? "Gemini" : "Local"}</span>
            <span className="hidden sm:inline">
              {isLlmActive ? "Gemini 2.5" : "Local Engine"}
            </span>
            <ChevronDown
              className="h-3 w-3 shrink-0 opacity-65"
              aria-hidden="true"
            />
          </motion.button>
        </div>

        {/* Right: single crisp Open Canvas pill when report is active and Canvas is closed */}
        <div className="flex shrink-0 items-center">
          <AnimatePresence>
            {hasReport && !artifactOpen && (
              <motion.button
                key="open-canvas-pill"
                type="button"
                initial={{ opacity: 0, scale: 0.92, x: 6 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.92, x: 6 }}
                transition={{ duration: 0.16 }}
                whileTap={{ scale: 0.96 }}
                onClick={onOpenCanvas}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#181715] px-3.5 py-1.5 text-[12.5px] font-medium text-[#FCFAF7] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:bg-[#F5F2EB] dark:text-[#141312] dark:focus-visible:outline-[#F5F2EB]"
              >
                <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Canvas</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
