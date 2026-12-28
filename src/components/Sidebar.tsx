import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Cpu,
  FileText,
  History,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  Shield,
  Smartphone,
  Store,
  Sun,
  X,
} from "lucide-react";
import { SAMPLE_REQUESTS } from "../data/sampleRequests";
import type { BriefReadyReport, SampleRequest } from "../types/brief";

interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  activeReportId: string | null;
  recentReports: BriefReadyReport[];
  maskPii: boolean;
  piiCount: number;
  analysisMode: BriefReadyReport["analysisMode"];
  preferLlm: boolean;
  hasApiKey: boolean;
  darkMode: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectSample: (sample: SampleRequest) => void;
  onSelectRecent: (report: BriefReadyReport) => void;
  onDeleteRecent: (reportId: string) => void;
  onOpenSettings: () => void;
  onToggleMaskPii: () => void;
  onToggleDarkMode: () => void;
}

const SAMPLE_ICONS = {
  "bakery-website": Store,
  "landing-redesign": FileText,
  "task-dashboard": LayoutDashboard,
  "mobile-addon": Smartphone,
} as const;

function SidebarBody({
  compact,
  isMobile,
  activeReportId,
  recentReports,
  maskPii,
  piiCount,
  isLlmActive,
  darkMode,
  onPrimaryToggle,
  onNewChat,
  onSelectSample,
  onSelectRecent,
  onDeleteRecent,
  onOpenSettings,
  onToggleMaskPii,
  onToggleDarkMode,
}: {
  compact: boolean;
  isMobile: boolean;
  activeReportId: string | null;
  recentReports: BriefReadyReport[];
  maskPii: boolean;
  piiCount: number;
  isLlmActive: boolean;
  darkMode: boolean;
  onPrimaryToggle: () => void;
  onNewChat: () => void;
  onSelectSample: (sample: SampleRequest) => void;
  onSelectRecent: (report: BriefReadyReport) => void;
  onDeleteRecent: (reportId: string) => void;
  onOpenSettings: () => void;
  onToggleMaskPii: () => void;
  onToggleDarkMode: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[#F4F0E8] text-[#181715] dark:bg-[#1B1A18] dark:text-[#F5F2EB]">
      {/* Top menu / close control */}
      <div
        className={`flex h-[52px] shrink-0 items-center ${
          compact ? "justify-center px-2" : "justify-between px-3"
        }`}
      >
        <button
          type="button"
          onClick={onPrimaryToggle}
          aria-label={
            isMobile
              ? "Close sidebar"
              : compact
                ? "Expand sidebar"
                : "Collapse sidebar"
          }
          title={
            isMobile
              ? "Close menu"
              : compact
                ? "Expand menu"
                : "Collapse menu"
          }
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#5C5951] transition-colors hover:bg-[#EAE4D9] hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#A39E93] dark:hover:bg-[#2F2C27] dark:hover:text-[#F5F2EB] dark:focus-visible:outline-[#F5F2EB]"
        >
          {isMobile ? (
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          ) : (
            <Menu className="h-4.5 w-4.5" aria-hidden="true" />
          )}
        </button>

        {!compact && isMobile && (
          <span className="font-editorial pr-2 text-[15px] font-medium text-[#181715] dark:text-[#F5F2EB]">
            BriefReady
          </span>
        )}
      </div>

      {/* "+ New chat" pill */}
      <div
        className={`shrink-0 pb-3 pt-1 ${
          compact ? "flex justify-center px-2" : "px-3"
        }`}
      >
        {compact ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onNewChat}
            aria-label="New chat"
            title="New chat"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#EAE4D9] bg-[#FFFFFF] text-[#181715] shadow-[0_1px_2px_rgba(24,23,21,0.04)] transition-colors hover:bg-[#FCFAF7] focus-visible:outline-2 focus-visible:outline-[#181715] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB] dark:hover:bg-[#2F2C27] dark:focus-visible:outline-[#F5F2EB]"
          >
            <Plus className="h-4.5 w-4.5" aria-hidden="true" />
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onNewChat}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#EAE4D9] bg-[#FFFFFF] px-4 py-2 text-[13px] font-medium text-[#181715] shadow-[0_1px_2px_rgba(24,23,21,0.04)] transition-colors hover:bg-[#FCFAF7] focus-visible:outline-2 focus-visible:outline-[#181715] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB] dark:hover:bg-[#2F2C27] dark:focus-visible:outline-[#F5F2EB]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="whitespace-nowrap">New chat</span>
          </motion.button>
        )}
      </div>

      {/* Middle scrollable list: Samples & Recent */}
      <nav
        aria-label="Chats and samples"
        className="studio-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-2.5 pb-3"
      >
        {compact ? (
          <div className="mt-1 flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={onPrimaryToggle}
              aria-label="Browse samples and recent chats"
              title="Samples & Recent"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-[#5C5951] transition-colors hover:bg-[#EAE4D9] hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#A39E93] dark:hover:bg-[#2F2C27] dark:hover:text-[#F5F2EB]"
            >
              <History className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div className="space-y-5 pt-2">
            {/* Samples */}
            <section aria-labelledby="sidebar-samples-heading">
              <h2
                id="sidebar-samples-heading"
                className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]"
              >
                Samples
              </h2>
              <ul className="space-y-0.5">
                {SAMPLE_REQUESTS.map((sample) => {
                  const Icon =
                    SAMPLE_ICONS[sample.id as keyof typeof SAMPLE_ICONS] ??
                    FileText;
                  return (
                    <li key={sample.id}>
                      <button
                        type="button"
                        onClick={() => onSelectSample(sample)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[13px] text-[#181715] transition-colors hover:bg-[#EAE4D9]/70 focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#F5F2EB] dark:hover:bg-[#23211E]"
                      >
                        <Icon
                          className="h-3.5 w-3.5 shrink-0 text-[#5C5951] dark:text-[#A39E93]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{sample.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Recent */}
            <section aria-labelledby="sidebar-recent-heading">
              <h2
                id="sidebar-recent-heading"
                className="mb-1.5 px-3 text-[11px] font-medium uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]"
              >
                Recent
              </h2>
              {recentReports.length === 0 ? (
                <p className="px-3 py-1.5 text-[12px] text-[#5C5951]/80 dark:text-[#A39E93]/80">
                  Audited briefs appear here
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {recentReports.map((item) => {
                    const isActive = activeReportId === item.id;
                    return (
                      <li
                        key={item.id}
                        className="group relative flex items-center"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectRecent(item)}
                          title={item.title}
                          className={`flex w-full min-w-0 items-center gap-2.5 rounded-xl py-2 pl-3 pr-8 text-left text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                            isActive
                              ? "bg-[#181715] font-medium text-[#FCFAF7] dark:bg-[#F5F2EB] dark:text-[#141312]"
                              : "text-[#181715] hover:bg-[#EAE4D9]/70 dark:text-[#F5F2EB] dark:hover:bg-[#23211E]"
                          }`}
                        >
                          <MessageSquare
                            className={`h-3.5 w-3.5 shrink-0 ${
                              isActive
                                ? "text-[#10B981]"
                                : "text-[#5C5951] dark:text-[#A39E93]"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.title}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title} from recent`}
                          title="Remove from recent"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteRecent(item.id);
                          }}
                          className={`absolute right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full opacity-0 transition-opacity focus:opacity-100 focus-visible:outline-2 focus-visible:outline-[#181715] group-hover:opacity-100 ${
                            isActive
                              ? "text-[#FCFAF7]/70 hover:bg-white/15 hover:text-[#FCFAF7] dark:text-[#141312]/70 dark:hover:bg-black/10 dark:hover:text-[#141312]"
                              : "text-[#5C5951] hover:bg-[#EAE4D9] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#2F2C27] dark:hover:text-[#F5F2EB]"
                          }`}
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </nav>

      {/* Quiet bottom utility controls */}
      <div
        className={`shrink-0 space-y-0.5 border-t border-[#EAE4D9] py-2.5 dark:border-[#2F2C27] ${
          compact ? "flex flex-col items-center px-2" : "px-2.5"
        }`}
      >
        {/* Engine / Settings trigger */}
        <button
          type="button"
          onClick={onOpenSettings}
          title={
            isLlmActive
              ? "Gemini 2.5 verified mode — click to configure"
              : "Local Engine — click to configure optional Gemini API"
          }
          aria-label={
            isLlmActive
              ? "Engine settings: Gemini 2.5"
              : "Engine settings: Local Engine"
          }
          className={`flex items-center rounded-xl text-[#5C5951] transition-colors hover:bg-[#EAE4D9]/70 hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB] ${
            compact
              ? "h-10 w-10 justify-center"
              : "w-full justify-between px-3 py-2 text-[12.5px] font-medium"
          }`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Cpu className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!compact && (
              <span className="truncate">
                {isLlmActive ? "Gemini 2.5" : "Local Engine"}
              </span>
            )}
          </span>
          {!compact && (
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                isLlmActive ? "bg-[#181715] dark:bg-[#F5F2EB]" : "bg-[#10B981]"
              }`}
              aria-hidden="true"
            />
          )}
        </button>

        {/* PII Shield toggle */}
        <button
          type="button"
          onClick={onToggleMaskPii}
          aria-pressed={maskPii}
          aria-label={
            maskPii
              ? `PII Shield on${piiCount > 0 ? `, ${piiCount} masked` : ""}`
              : "PII Shield off"
          }
          title="Mask emails, phone numbers, URLs, and labeled names locally"
          className={`relative flex items-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-[#181715] ${
            maskPii
              ? "text-[#047857] hover:bg-[#10B981]/10 dark:text-[#6EE7B7] dark:hover:bg-[#10B981]/15"
              : "text-[#5C5951] hover:bg-[#EAE4D9]/70 hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
          } ${
            compact
              ? "h-10 w-10 justify-center"
              : "w-full justify-between px-3 py-2 text-[12.5px] font-medium"
          }`}
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!compact && <span className="truncate">PII Shield</span>}
          </span>
          {!compact && (
            <span className="flex shrink-0 items-center gap-1.5">
              {maskPii && piiCount > 0 && (
                <span className="rounded-full bg-[#10B981] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#FFFFFF] dark:text-[#141312]">
                  {piiCount}
                </span>
              )}
              <span className="text-[11px] opacity-75">
                {maskPii ? "On" : "Off"}
              </span>
            </span>
          )}
          {compact && maskPii && piiCount > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#10B981] px-1 text-[9px] font-bold leading-none text-[#FFFFFF] dark:text-[#141312]">
              {piiCount}
            </span>
          )}
        </button>

        {/* Dark / Light mode toggle */}
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          title={darkMode ? "Light mode" : "Dark mode"}
          className={`flex items-center rounded-xl text-[#5C5951] transition-colors hover:bg-[#EAE4D9]/70 hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB] ${
            compact
              ? "h-10 w-10 justify-center"
              : "w-full gap-2.5 px-3 py-2 text-[12.5px] font-medium"
          }`}
        >
          {darkMode ? (
            <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {!compact && (
            <span className="truncate">
              {darkMode ? "Light mode" : "Dark mode"}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  collapsed,
  mobileOpen,
  activeReportId,
  recentReports,
  maskPii,
  piiCount,
  analysisMode,
  preferLlm,
  hasApiKey,
  darkMode,
  onToggleCollapse,
  onCloseMobile,
  onNewChat,
  onSelectSample,
  onSelectRecent,
  onDeleteRecent,
  onOpenSettings,
  onToggleMaskPii,
  onToggleDarkMode,
}: SidebarProps) {
  const isLlmActive =
    analysisMode === "llm-verified" || (preferLlm && hasApiKey);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const handleMobileAction = <T extends unknown[]>(
    fn: (...args: T) => void
  ) => {
    return (...args: T) => {
      fn(...args);
      onCloseMobile();
    };
  };

  return (
    <>
      {/* Desktop collapsible rail */}
      <motion.aside
        aria-label="Workspace sidebar"
        initial={false}
        animate={{ width: collapsed ? 64 : 256 }}
        transition={{ type: "spring", stiffness: 360, damping: 34 }}
        className="sticky top-0 hidden h-screen shrink-0 overflow-hidden border-r border-[#EAE4D9] lg:block dark:border-[#2F2C27]"
      >
        <SidebarBody
          compact={collapsed}
          isMobile={false}
          activeReportId={activeReportId}
          recentReports={recentReports}
          maskPii={maskPii}
          piiCount={piiCount}
          isLlmActive={isLlmActive}
          darkMode={darkMode}
          onPrimaryToggle={onToggleCollapse}
          onNewChat={onNewChat}
          onSelectSample={onSelectSample}
          onSelectRecent={onSelectRecent}
          onDeleteRecent={onDeleteRecent}
          onOpenSettings={onOpenSettings}
          onToggleMaskPii={onToggleMaskPii}
          onToggleDarkMode={onToggleDarkMode}
        />
      </motion.aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              key="sidebar-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onCloseMobile}
              aria-hidden="true"
              className="absolute inset-0 bg-[#181715]/40 backdrop-blur-[1px]"
            />
            <motion.aside
              key="sidebar-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Workspace navigation"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
              className="relative z-10 h-dvh w-[280px] max-w-[82vw] overflow-hidden border-r border-[#EAE4D9] shadow-2xl dark:border-[#2F2C27]"
            >
              <SidebarBody
                compact={false}
                isMobile={true}
                activeReportId={activeReportId}
                recentReports={recentReports}
                maskPii={maskPii}
                piiCount={piiCount}
                isLlmActive={isLlmActive}
                darkMode={darkMode}
                onPrimaryToggle={onCloseMobile}
                onNewChat={handleMobileAction(onNewChat)}
                onSelectSample={handleMobileAction(onSelectSample)}
                onSelectRecent={handleMobileAction(onSelectRecent)}
                onDeleteRecent={onDeleteRecent}
                onOpenSettings={handleMobileAction(onOpenSettings)}
                onToggleMaskPii={onToggleMaskPii}
                onToggleDarkMode={onToggleDarkMode}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
