import { AnimatePresence, motion } from "framer-motion";
import { Menu, PanelRightOpen, Settings2 } from "lucide-react";
import type { BriefReadyReport } from "../types/brief";
import { SparkleMark } from "./SparkleMark";

interface TopBarProps {
  hasReport: boolean;
  artifactOpen: boolean;
  analysisMode: BriefReadyReport["analysisMode"];
  preferLlm: boolean;
  hasApiKey: boolean;
  onOpenMobileMenu: () => void;
  onToggleEngineMode: () => void;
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
  onToggleEngineMode,
  onOpenSettings,
  onOpenCanvas,
}: TopBarProps) {
  const isGeminiMode = preferLlm;
  const activeTag = hasApiKey
    ? "Custom Key"
    : analysisMode === "llm-verified"
      ? "Live Verified"
      : isGeminiMode
        ? "Firebase AI"
        : "Offline";

  return (
    <header className="sticky top-0 z-30 h-[52px] shrink-0 bg-[#FCFAF7]/90 backdrop-blur-md dark:bg-[#141312]/90">
      <div className="flex h-full items-center justify-between gap-2 px-3 sm:px-5">
        {/* Left: mobile menu toggle + bespoke BriefReady mark + 1-click Gemini / Local switch */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] lg:hidden dark:text-[#A39E93] dark:hover:bg-[#1B1A18] dark:hover:text-[#F5F2EB]"
          >
            <Menu className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <SparkleMark size="sm" />
            <span className="font-editorial hidden truncate text-[17px] font-medium tracking-[-0.01em] text-[#181715] sm:inline dark:text-[#F5F2EB]">
              BriefReady
            </span>
          </div>

          {/* 1-click Gemini | Local pill switch */}
          <div className="inline-flex shrink-0 items-center rounded-full border border-[#EAE4D9] bg-[#FFFFFF]/90 p-0.5 dark:border-[#2F2C27] dark:bg-[#1B1A18]">
            <button
              type="button"
              onClick={onToggleEngineMode}
              title={
                isGeminiMode
                  ? `Using Gemini 3.5 Flash-Lite (${activeTag}) — click to switch to 100% Local Offline Mode`
                  : "Using 100% Local Offline Mode — click to switch to Gemini AI (Firebase AI Logic)"
              }
              aria-pressed={isGeminiMode}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[#181715] transition-colors hover:bg-[#F4F0E8] focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#F5F2EB] dark:hover:bg-[#23211E]"
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  isGeminiMode ? "bg-[#10B981]" : "bg-[#5C5951] dark:bg-[#A39E93]"
                }`}
                aria-hidden="true"
              />
              <span className="sm:hidden">
                {isGeminiMode ? "Gemini" : "Local"}
              </span>
              <span className="hidden sm:inline">
                {isGeminiMode ? "Gemini AI" : "Local Mode"}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Engine settings"
              title="Engine options (Firebase AI Logic / Local / custom API key)"
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
            >
              <Settings2 className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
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
                <span className="sm:hidden">Canvas</span>
                <span className="hidden sm:inline">Open Canvas</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
