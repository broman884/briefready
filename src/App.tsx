import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUp,
  CheckCircle2,
  FileEdit,
  FileText,
  GitFork,
  LayoutDashboard,
  MessageSquare,
  Shield,
  Smartphone,
  Store,
  Terminal,
  X,
} from "lucide-react";
import { AgentMdExport } from "./components/AgentMdExport";
import { ChatThread, type ArtifactTabId } from "./components/ChatThread";
import { ClientQuestions } from "./components/ClientQuestions";
import { EditableBrief } from "./components/EditableBrief";
import { LlmSettingsModal } from "./components/LlmSettingsModal";
import { ScopeGraphView } from "./components/ScopeGraphView";
import { Sidebar } from "./components/Sidebar";
import { SparkleMark } from "./components/SparkleMark";
import { TopBar } from "./components/TopBar";
import { SAMPLE_REQUESTS } from "./data/sampleRequests";
import { analyzeRequest } from "./engine/analyzer";
import { maskPii } from "./engine/piiMasker";
import { applyFollowUpMessage, applyQuickPick } from "./engine/refiner";
import { maskPii as maskPiiFn, unmaskPii } from "./engine/piiMasker";
import { PILLAR_META, PILLAR_ORDER, type BriefReadyReport, type PillarId, type SampleRequest } from "./types/brief";

const STORAGE_REPORT_KEY = "briefready.activeReport.v1";
const STORAGE_RECENT_KEY = "briefready.recentReports.v1";
const STORAGE_THEME_KEY = "briefready.darkMode.v1";
const STORAGE_MASK_KEY = "briefready.maskPii.v1";
const STORAGE_ENGINE_KEY = "briefready.engineMode.v1";
const SESSION_API_KEY = "briefready.geminiApiKey.v1";
const MAX_RECENT_REPORTS = 6;

const AUDIT_STEPS = [
  "Reading request",
  "Verifying verbatim quotes",
  "Checking 7 pillars",
] as const;

function isValidReport(value: unknown): value is BriefReadyReport {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<BriefReadyReport>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.originalRequest === "string" &&
    Array.isArray(candidate.items)
  );
}

function loadSavedReport(): BriefReadyReport | null {
  try {
    const raw = localStorage.getItem(STORAGE_REPORT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidReport(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function loadRecentReports(): BriefReadyReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECENT_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidReport).slice(0, MAX_RECENT_REPORTS);
  } catch {
    return [];
  }
}

const SAMPLE_ICONS = {
  "bakery-website": Store,
  "landing-redesign": FileText,
  "task-dashboard": LayoutDashboard,
  "mobile-addon": Smartphone,
} as const;

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === "true";
    } catch {
      return false;
    }
  });

  const [maskPiiEnabled, setMaskPiiEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MASK_KEY);
      return saved === null ? true : saved === "true";
    } catch {
      return true;
    }
  });

  // Default to Gemini AI via Firebase AI Logic; user can toggle Local Mode in 1 click
  const [preferLlm, setPreferLlm] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_ENGINE_KEY);
      if (saved === "local") return false;
      return true;
    } catch {
      return true;
    }
  });
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SESSION_API_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [report, setReport] = useState<BriefReadyReport | null>(() =>
    loadSavedReport()
  );
  const [recentReports, setRecentReports] = useState<BriefReadyReport[]>(() => {
    const stored = loadRecentReports();
    const active = loadSavedReport();
    if (active && !stored.some((r) => r.id === active.id)) {
      return [active, ...stored].slice(0, MAX_RECENT_REPORTS);
    }
    return stored;
  });

  const [draftInput, setDraftInput] = useState("");
  const [activeArtifactTab, setActiveArtifactTab] =
    useState<ArtifactTabId>("brief");
  // Default to pure, airy editorial AI Chat (Canvas opens on demand)
  const [artifactOpen, setArtifactOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [auditStep, setAuditStep] = useState(0);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [highlightedQuestionId, setHighlightedQuestionId] = useState<
    string | null
  >(null);
  const [toast, setToast] = useState<{
    message: string;
    variant: "info" | "warning";
  } | null>(null);
  const canvasRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("dark");
    else root.classList.remove("dark");
    try {
      localStorage.setItem(STORAGE_THEME_KEY, String(darkMode));
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MASK_KEY, String(maskPiiEnabled));
    } catch {
      // Ignore storage errors
    }
  }, [maskPiiEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ENGINE_KEY, preferLlm ? "gemini" : "local");
    } catch {
      // Ignore storage errors
    }
  }, [preferLlm]);

  useEffect(() => {
    try {
      if (report) {
        localStorage.setItem(STORAGE_REPORT_KEY, JSON.stringify(report));
      } else {
        localStorage.removeItem(STORAGE_REPORT_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [report]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(recentReports));
    } catch {
      // Ignore storage quota errors
    }
  }, [recentReports]);

  const piiResult = useMemo(() => {
    const text = report ? report.originalRequest : draftInput;
    return maskPiiEnabled
      ? maskPii(text)
      : { maskedText: text, matches: [], count: 0 };
  }, [report, draftInput, maskPiiEnabled]);

  const showToast = useCallback(
    (msg: string, variant: "info" | "warning" = "info") => {
      setToast({ message: msg, variant });
      setTimeout(() => {
        setToast((cur) => (cur?.message === msg ? null : cur));
      }, 5000);
    },
    []
  );

  const runAnalysis = useCallback(
    async (text: string, replaceReportId?: string) => {
      if (!text.trim()) return;
      setIsAnalyzing(true);
      setAuditStep(0);
      setSelectedItemId(null);
      setHighlightedQuestionId(null);
      const t1 = window.setTimeout(() => setAuditStep(1), 130);
      const t2 = window.setTimeout(() => setAuditStep(2), 260);
      try {
        const [result] = await Promise.all([
          analyzeRequest(text, {
            maskPii: maskPiiEnabled,
            geminiApiKey,
            preferLlm,
            useFirebaseAi: true,
          }),
          // Snappy 3-step audit ticker (~380ms)
          new Promise((resolve) => setTimeout(resolve, 380)),
        ]);
        const nextReport = replaceReportId
          ? { ...result.report, id: replaceReportId }
          : result.report;
        setReport(nextReport);
        setRecentReports((prev) => {
          const filtered = prev.filter(
            (r) => r.id !== nextReport.id && r.id !== replaceReportId
          );
          return [nextReport, ...filtered].slice(0, MAX_RECENT_REPORTS);
        });
        setDraftInput("");
        // Open in pure centered editorial chat by default; Canvas opens on demand
        setArtifactOpen(false);
        setActiveArtifactTab("brief");
        if (result.fallbackNotice) {
          showToast(result.fallbackNotice, "warning");
        }
      } finally {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        setIsAnalyzing(false);
      }
    },
    [maskPiiEnabled, geminiApiKey, preferLlm, showToast]
  );

  const handleSelectSample = (sample: SampleRequest) => {
    void runAnalysis(sample.text);
  };

  const handleSelectRecent = (saved: BriefReadyReport) => {
    setReport(saved);
    setDraftInput("");
    setSelectedItemId(null);
    setHighlightedQuestionId(null);
    setActiveArtifactTab("brief");
    setArtifactOpen(false);
  };

  const handleDeleteRecent = (reportId: string) => {
    setRecentReports((prev) => prev.filter((r) => r.id !== reportId));
  };

  const handleSubmitDraft = () => {
    void runAnalysis(draftInput);
  };

  const handleReset = () => {
    setReport(null);
    setDraftInput("");
    setSelectedItemId(null);
    setHighlightedQuestionId(null);
    setActiveArtifactTab("brief");
    setArtifactOpen(false);
  };

  const handleSetEngineMode = useCallback(
    (mode: "gemini" | "local") => {
      const nextPreferLlm = mode === "gemini";
      setPreferLlm(nextPreferLlm);
      showToast(
        nextPreferLlm
          ? "Switched to Gemini AI (Firebase AI Logic + Quote Verifier)."
          : "Switched to 100% Local Offline Mode."
      );
    },
    [showToast]
  );

  const handleToggleEngineMode = useCallback(() => {
    handleSetEngineMode(preferLlm ? "local" : "gemini");
  }, [preferLlm, handleSetEngineMode]);

  const handleSaveSettings = (nextPreferLlm: boolean, nextKey: string) => {
    setPreferLlm(nextPreferLlm);
    setGeminiApiKey(nextKey);
    try {
      if (nextKey) sessionStorage.setItem(SESSION_API_KEY, nextKey);
      else sessionStorage.removeItem(SESSION_API_KEY);
    } catch {
      // Ignore storage errors
    }
    showToast(
      nextPreferLlm
        ? nextKey
          ? "Gemini AI enabled with your custom API key (+ Quote Verifier)."
          : "Gemini AI enabled via Firebase AI Logic (+ Quote Verifier)."
        : "Switched to 100% Local Offline Mode."
    );
  };

  const updateReport = (
    updater: (prev: BriefReadyReport) => BriefReadyReport
  ) => {
    setReport((prev) => {
      if (!prev) return prev;
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      setRecentReports((history) =>
        history.map((item) => (item.id === next.id ? next : item))
      );
      return next;
    });
  };

  const handleUpdateField = (pillar: PillarId, value: string) => {
    updateReport((prev) => ({
      ...prev,
      briefFields: {
        ...prev.briefFields,
        [pillar]: { value, provenance: "user-edited" },
      },
    }));
  };

  const handleRevertField = (pillar: PillarId) => {
    updateReport((prev) => {
      const confirmed = prev.items.filter(
        (i) =>
          i.pillar === pillar &&
          i.status === "confirmed" &&
          i.provenance === "client-quoted"
      );
      const restored =
        confirmed.length > 0
          ? {
              value: Array.from(
                new Set(
                  confirmed
                    .map((c) => c.quote?.trim())
                    .filter((q): q is string => Boolean(q))
                )
              )
                .map((q) => q.charAt(0).toUpperCase() + q.slice(1))
                .join(" · "),
              provenance: "client-quoted" as const,
            }
          : {
              value: "To be confirmed",
              provenance: "system-missing" as const,
            };
      return {
        ...prev,
        briefFields: { ...prev.briefFields, [pillar]: restored },
      };
    });
  };

  const handleToggleDeliverable = (id: string) => {
    updateReport((prev) => ({
      ...prev,
      deliverablesChecklist: prev.deliverablesChecklist.map((d) =>
        d.id === id ? { ...d, done: !d.done } : d
      ),
    }));
  };

  const handleUpdateDeliverableText = (id: string, text: string) => {
    updateReport((prev) => ({
      ...prev,
      deliverablesChecklist: prev.deliverablesChecklist.map((d) =>
        d.id === id ? { ...d, text, provenance: "user-edited" } : d
      ),
    }));
  };

  const handleAddDeliverable = (text: string) => {
    updateReport((prev) => ({
      ...prev,
      deliverablesChecklist: [
        ...prev.deliverablesChecklist,
        {
          id: `del-user-${Date.now().toString(36)}`,
          text,
          confirmed: false,
          done: false,
          provenance: "user-edited",
        },
      ],
    }));
  };

  const handleDeleteDeliverable = (id: string) => {
    updateReport((prev) => ({
      ...prev,
      deliverablesChecklist: prev.deliverablesChecklist.filter(
        (d) => d.id !== id
      ),
    }));
  };

  const handleToggleQuestion = (id: string) => {
    updateReport((prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.map((q) =>
        q.id === id ? { ...q, included: !q.included } : q
      ),
    }));
  };

  const handleUpdateQuestion = (id: string, text: string) => {
    updateReport((prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.map((q) =>
        q.id === id ? { ...q, question: text } : q
      ),
    }));
  };

  const handleMoveQuestion = (id: string, direction: "up" | "down") => {
    updateReport((prev) => {
      const list = [...prev.clientQuestions];
      const idx = list.findIndex((q) => q.id === id);
      if (idx === -1) return prev;
      const swapIdx = direction === "up" ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= list.length) return prev;
      [list[idx], list[swapIdx]] = [list[swapIdx], list[idx]];
      return { ...prev, clientQuestions: list };
    });
  };

  const handleAddQuestion = (text: string) => {
    updateReport((prev) => ({
      ...prev,
      clientQuestions: [
        ...prev.clientQuestions,
        {
          id: `q-user-${Date.now().toString(36)}`,
          priority: "high",
          question: text,
          linkedItemId: prev.items[0]?.id ?? "custom",
          included: true,
        },
      ],
    }));
  };

  const handleDeleteQuestion = (id: string) => {
    updateReport((prev) => ({
      ...prev,
      clientQuestions: prev.clientQuestions.filter((q) => q.id !== id),
    }));
  };

  const openCanvasAt = useCallback((tab: ArtifactTabId) => {
    setActiveArtifactTab(tab);
    setArtifactOpen(true);
    // Give Canvas generous room on compact desktop widths while keeping icon rail visible
    if (window.innerWidth >= 1024 && window.innerWidth < 1440) {
      setSidebarCollapsed(true);
    }
    if (window.innerWidth < 1024) {
      setTimeout(() => {
        canvasRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    }
  }, []);

  const handleJumpToQuestions = (questionId?: string) => {
    openCanvasAt("questions");
    setHighlightedQuestionId(questionId ?? null);
    if (questionId) {
      setTimeout(() => {
        setHighlightedQuestionId((cur) => (cur === questionId ? null : cur));
      }, 2600);
    }
  };

  const handleQuickPick = useCallback((pillar: PillarId, value: string) => {
    setReport((prev) => {
      if (!prev) return prev;
      const next = applyQuickPick(prev, pillar, value);
      setRecentReports((history) =>
        history.map((item) => (item.id === next.id ? next : item))
      );
      return next;
    });
  }, []);

  const handleSubmitFollowUp = useCallback(async () => {
    const trimmed = draftInput.trim();
    if (!trimmed || !report || isRefining) return;
    setDraftInput("");
    setIsRefining(true);
    try {
      if (preferLlm && !geminiApiKey.trim()) {
        try {
          const pii = maskPiiEnabled
            ? maskPiiFn(trimmed)
            : { maskedText: trimmed, matches: [], count: 0 };
          const { refineWithFirebaseAi, isFirebaseAiConfigured } = await import(
            "./engine/firebaseAi"
          );
          if (isFirebaseAiConfigured()) {
            const aiRes = await refineWithFirebaseAi(report, pii.maskedText);
            const resolvedPillars = PILLAR_ORDER.filter((p) =>
              Boolean(aiRes.updates[p])
            );
            if (resolvedPillars.length > 0) {
              setReport((prev) => {
                if (!prev) return prev;
                const nextFields = { ...prev.briefFields };
                const nextQuestions = prev.clientQuestions.map((q) => ({ ...q }));
                for (const pillar of resolvedPillars) {
                  const rawVal = aiRes.updates[pillar]!;
                  const restoredVal = unmaskPii(rawVal, pii.matches);
                  nextFields[pillar] = {
                    value: restoredVal,
                    provenance: "user-edited",
                  };
                  const resolvedIds = new Set<string>([`missing-${pillar}`]);
                  for (const item of prev.items) {
                    if (item.pillar === pillar && item.status !== "confirmed") {
                      resolvedIds.add(item.id);
                    }
                  }
                  for (const q of nextQuestions) {
                    if (resolvedIds.has(q.linkedItemId)) {
                      q.included = false;
                    }
                  }
                }
                const nextDel = [...prev.deliverablesChecklist];
                for (const dText of aiRes.deliverables) {
                  const restored = unmaskPii(dText, pii.matches);
                  if (
                    !nextDel.some(
                      (d) => d.text.toLowerCase() === restored.toLowerCase()
                    )
                  ) {
                    nextDel.push({
                      id: `del-fu-${Date.now().toString(36)}-${nextDel.length}`,
                      text: restored,
                      confirmed: false,
                      done: false,
                      provenance: "user-edited",
                    });
                  }
                }
                const settled = PILLAR_ORDER.filter((p) => {
                  const f = nextFields[p];
                  return (
                    f.value.trim().length > 0 &&
                    f.value.trim().toLowerCase() !== "to be confirmed"
                  );
                }).length;
                const labels = resolvedPillars
                  .map((p) => PILLAR_META[p].shortLabel)
                  .join(", ");
                const summary =
                  aiRes.summary ||
                  `Updated ${resolvedPillars.length} pillar${
                    resolvedPillars.length === 1 ? "" : "s"
                  } (${labels}) — now ${settled}/7 settled.`;
                const next: BriefReadyReport = {
                  ...prev,
                  briefFields: nextFields,
                  deliverablesChecklist: nextDel,
                  clientQuestions: nextQuestions,
                  followUps: [
                    ...(prev.followUps ?? []),
                    {
                      id: `fu-${Date.now().toString(36)}`,
                      userText: trimmed,
                      summary,
                      resolvedPillars,
                      timestamp: new Date().toISOString(),
                    },
                  ],
                  updatedAt: new Date().toISOString(),
                };
                setRecentReports((history) =>
                  history.map((item) => (item.id === next.id ? next : item))
                );
                return next;
              });
              return;
            }
          }
        } catch {
          // Fall through silently to deterministic follow-up parser
        }
      }

      setReport((prev) => {
        if (!prev) return prev;
        const { report: next } = applyFollowUpMessage(prev, trimmed);
        setRecentReports((history) =>
          history.map((item) => (item.id === next.id ? next : item))
        );
        return next;
      });
    } finally {
      setIsRefining(false);
    }
  }, [draftInput, report, preferLlm, geminiApiKey, maskPiiEnabled, isRefining]);

  const artifactTabs: Array<{
    id: ArtifactTabId;
    label: string;
    icon: typeof GitFork;
    badge?: number;
  }> = [
    { id: "brief", label: "Brief", icon: FileEdit },
    {
      id: "questions",
      label: "Questions",
      icon: MessageSquare,
      badge: report
        ? report.clientQuestions.filter((q) => q.included).length
        : undefined,
    },
    { id: "graph", label: "Graph", icon: GitFork },
    { id: "agent", label: "AGENT.md", icon: Terminal },
  ];

  const handleEmptyKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (draftInput.trim() && !isAnalyzing) handleSubmitDraft();
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`flex min-h-screen w-full overflow-x-clip bg-[#FCFAF7] text-[#181715] dark:bg-[#141312] dark:text-[#F5F2EB] ${
          report ? "lg:h-screen lg:overflow-hidden" : ""
        }`}
      >
        <Sidebar
          collapsed={sidebarCollapsed}
          mobileOpen={mobileMenuOpen}
          activeReportId={report?.id ?? null}
          recentReports={recentReports}
          maskPii={maskPiiEnabled}
          piiCount={piiResult.count}
          analysisMode={report?.analysisMode ?? "local-deterministic"}
          preferLlm={preferLlm}
          hasApiKey={geminiApiKey.trim().length > 0}
          darkMode={darkMode}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onNewChat={handleReset}
          onSelectSample={handleSelectSample}
          onSelectRecent={handleSelectRecent}
          onDeleteRecent={handleDeleteRecent}
          onOpenSettings={() => setSettingsOpen(true)}
          onSetEngineMode={handleSetEngineMode}
          onToggleMaskPii={() => setMaskPiiEnabled((v) => !v)}
          onToggleDarkMode={() => setDarkMode((v) => !v)}
        />

        {/* Main workspace column */}
        <div
          className={`flex min-w-0 flex-1 flex-col ${
            report ? "lg:h-screen lg:overflow-hidden" : "min-h-screen"
          }`}
        >
          <TopBar
            hasReport={Boolean(report)}
            artifactOpen={artifactOpen}
            analysisMode={report?.analysisMode ?? "local-deterministic"}
            preferLlm={preferLlm}
            hasApiKey={geminiApiKey.trim().length > 0}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onToggleEngineMode={handleToggleEngineMode}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenCanvas={() => openCanvasAt(activeArtifactTab)}
          />

          {/* Subtle Toast */}
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                role="status"
                aria-live="polite"
                className="mx-auto mt-1.5 w-full max-w-[740px] shrink-0 px-4"
              >
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border-l-2 px-4 py-2 text-xs font-medium ${
                    toast.variant === "warning"
                      ? "border-[#D97706] bg-[#D97706]/10 text-[#92400E] dark:text-[#FCD34D]"
                      : "border-[#10B981] bg-[#10B981]/10 text-[#047857] dark:text-[#6EE7B7]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    {toast.variant === "warning" ? (
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {toast.message}
                  </span>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() => setToast(null)}
                    className={`rounded-full p-0.5 ${
                      toast.variant === "warning"
                        ? "hover:bg-[#D97706]/15"
                        : "hover:bg-[#10B981]/15"
                    }`}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {!report ? (
              /* Editorial Ink & Paper Empty State */
              <motion.main
                key="empty-stage"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 pb-20 pt-8 sm:px-6"
              >
                <div className="relative z-10 flex w-full max-w-[740px] flex-col gap-7">
                  {/* Editorial Masked-Line Serif Reveal */}
                  <div className="flex flex-col items-center text-center">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                      className="mb-5"
                    >
                      <SparkleMark size="md" spin={isAnalyzing} />
                    </motion.div>

                    <h1 className="font-editorial text-[40px] font-medium leading-[1.08] tracking-[-0.025em] text-[#181715] sm:text-[54px] dark:text-[#F5F2EB]">
                      <span className="block overflow-hidden pb-1">
                        <motion.span
                          initial={{ y: "100%", opacity: 0 }}
                          animate={{ y: "0%", opacity: 1 }}
                          transition={{
                            duration: 0.52,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="block"
                        >
                          Paste a messy brief.
                        </motion.span>
                      </span>
                    </h1>

                    <p className="mt-2.5 text-[16px] font-normal tracking-[-0.005em] text-[#5C5951] sm:text-[18px] dark:text-[#A39E93]">
                      <span className="block overflow-hidden">
                        <motion.span
                          initial={{ y: "100%", opacity: 0 }}
                          animate={{ y: "0%", opacity: 1 }}
                          transition={{
                            duration: 0.5,
                            delay: 0.08,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="block"
                        >
                          Keep only what the client actually said.
                        </motion.span>
                      </span>
                    </p>
                  </div>

                  {/* Tactile Elevated Archival Composer */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.42,
                      delay: 0.14,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="editorial-composer rounded-[24px] border border-[#EAE4D9] bg-[#FFFFFF] px-4 pb-3 pt-3.5 dark:border-[#2F2C27] dark:bg-[#1B1A18]"
                  >
                    <label htmlFor="client-request-input" className="sr-only">
                      Paste a client project request
                    </label>
                    <textarea
                      id="client-request-input"
                      rows={3}
                      value={draftInput}
                      onChange={(e) => setDraftInput(e.target.value)}
                      onKeyDown={handleEmptyKeyDown}
                      placeholder="Paste a client email, WhatsApp, or DM — I’ll quote verified facts & flag what’s missing…"
                      className="font-editorial studio-scroll w-full resize-none bg-transparent px-2 py-1 text-[17px] leading-relaxed text-[#181715] placeholder:text-[#5C5951]/70 focus:outline-none dark:text-[#F5F2EB] dark:placeholder:text-[#A39E93]/70"
                    />

                    <div className="mt-2 flex items-center justify-between gap-2 px-1">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          aria-pressed={maskPiiEnabled}
                          onClick={() => setMaskPiiEnabled((v) => !v)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                            maskPiiEnabled
                              ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#047857] dark:text-[#6EE7B7]"
                              : "border-[#EAE4D9] bg-[#F4F0E8]/60 text-[#5C5951] hover:text-[#181715] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#A39E93]"
                          }`}
                        >
                          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Mask PII locally</span>
                          {maskPiiEnabled && piiResult.count > 0 && (
                            <span className="rounded-full bg-[#10B981] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#FFFFFF] dark:text-[#141312]">
                              {piiResult.count}
                            </span>
                          )}
                        </motion.button>
                        {draftInput.length > 0 && (
                          <span className="hidden truncate font-mono text-[11px] text-[#5C5951] sm:inline dark:text-[#A39E93]">
                            {draftInput.length.toLocaleString()} chars ·
                            Ctrl+Enter
                          </span>
                        )}
                      </div>

                      <motion.button
                        type="button"
                        aria-label="Review request"
                        disabled={!draftInput.trim() || isAnalyzing}
                        whileTap={{ scale: draftInput.trim() ? 0.94 : 1 }}
                        onClick={handleSubmitDraft}
                        className="group flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#181715] text-[#FCFAF7] transition-opacity hover:opacity-90 disabled:bg-[#EAE4D9] disabled:text-[#5C5951]/60 dark:bg-[#F5F2EB] dark:text-[#141312] dark:disabled:bg-[#2F2C27] dark:disabled:text-[#A39E93]/50"
                      >
                        <ArrowUp
                          className="h-4.5 w-4.5 transition-transform group-hover:-translate-y-[1.5px]"
                          aria-hidden="true"
                        />
                      </motion.button>
                    </div>
                  </motion.div>

                  {/* Snappy 3-Step Audit Ticker during analysis OR 4 Cascading Suggestion Pills */}
                  <AnimatePresence mode="wait">
                    {isAnalyzing ? (
                      <motion.div
                        key="empty-audit-ticker"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="mx-auto flex w-full max-w-md flex-col items-center gap-2.5 pt-1"
                        role="status"
                        aria-live="polite"
                      >
                        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12.5px]">
                          {AUDIT_STEPS.map((label, idx) => {
                            const done = idx < auditStep;
                            const active = idx === auditStep;
                            return (
                              <span
                                key={label}
                                className={`inline-flex items-center gap-1.5 transition-colors ${
                                  done
                                    ? "font-medium text-[#047857] dark:text-[#6EE7B7]"
                                    : active
                                      ? "font-medium text-[#181715] dark:text-[#F5F2EB]"
                                      : "text-[#5C5951]/60 dark:text-[#A39E93]/60"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    done
                                      ? "bg-[#10B981]"
                                      : active
                                        ? "bg-[#181715] dark:bg-[#F5F2EB]"
                                        : "bg-[#EAE4D9] dark:bg-[#2F2C27]"
                                  }`}
                                  aria-hidden="true"
                                />
                                {label}
                              </span>
                            );
                          })}
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-[#EAE4D9] dark:bg-[#2F2C27]">
                          <motion.div
                            initial={{ width: "16%" }}
                            animate={{
                              width: `${Math.min(100, ((auditStep + 1) / 3) * 100)}%`,
                            }}
                            transition={{
                              duration: 0.2,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className="h-full rounded-full bg-[#181715] dark:bg-[#F5F2EB]"
                          />
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="empty-sample-pills"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex flex-wrap items-center justify-center gap-2"
                      >
                        {SAMPLE_REQUESTS.map((sample, idx) => {
                          const Icon =
                            SAMPLE_ICONS[
                              sample.id as keyof typeof SAMPLE_ICONS
                            ] ?? FileText;
                          return (
                            <motion.button
                              key={sample.id}
                              type="button"
                              disabled={isAnalyzing}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.3,
                                delay: idx * 0.05,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                              whileHover={{ y: -2 }}
                              whileTap={{ scale: 0.97 }}
                              onClick={() => handleSelectSample(sample)}
                              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#EAE4D9] bg-[#F4F0E8]/75 px-4 py-2 text-[13px] font-medium text-[#181715] transition-colors hover:border-[#181715]/25 hover:bg-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-[#181715] disabled:opacity-60 dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:border-[#F5F2EB]/25 dark:hover:bg-[#23211E] dark:focus-visible:outline-[#F5F2EB]"
                            >
                              <Icon
                                className="h-3.5 w-3.5 shrink-0 text-[#5C5951] dark:text-[#A39E93]"
                                aria-hidden="true"
                              />
                              <span>{sample.label}</span>
                            </motion.button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.main>
            ) : (
              /* Active Pure Chat + On-Demand Right-Hand Editorial Canvas */
              <motion.main
                key="active-workspace"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row lg:overflow-hidden"
              >
                {/* Left / Centered Editorial Chat Stream */}
                <div
                  className={`flex min-h-0 min-w-0 flex-col ${
                    artifactOpen
                      ? "flex-1 lg:w-[46%] lg:flex-none"
                      : "w-full flex-1"
                  }`}
                >
                  <ChatThread
                    report={report}
                    piiResult={piiResult}
                    maskPii={maskPiiEnabled}
                    selectedItemId={selectedItemId}
                    activeArtifactTab={activeArtifactTab}
                    artifactOpen={artifactOpen}
                    composerText={draftInput}
                    isAnalyzing={isAnalyzing}
                    isRefining={isRefining}
                    auditStep={auditStep}
                    onComposerChange={setDraftInput}
                    onSubmitFollowUp={handleSubmitFollowUp}
                    onQuickPick={handleQuickPick}
                    onReanalyzeEdited={(txt) => void runAnalysis(txt, report.id)}
                    onSelectItem={(id) => setSelectedItemId(id)}
                    onOpenArtifact={openCanvasAt}
                  />
                </div>

                {/* Right: On-Demand Sliding Editorial Canvas Panel */}
                <AnimatePresence>
                  {artifactOpen && (
                    <motion.aside
                      ref={canvasRef}
                      key="editorial-canvas"
                      aria-label="Brief workspace canvas"
                      initial={{ opacity: 0, x: 24 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 24 }}
                      transition={{
                        type: "spring",
                        stiffness: 300,
                        damping: 30,
                      }}
                      className="fixed inset-0 z-40 flex flex-col bg-[#FCFAF7] p-2 sm:p-3 lg:static lg:inset-auto lg:z-auto lg:h-full lg:min-h-0 lg:w-[54%] lg:flex-1 lg:overflow-hidden lg:pl-1.5 lg:pr-3.5 lg:pb-4 lg:pt-1 dark:bg-[#141312]"
                    >
                      <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[22px] border border-[#EAE4D9] bg-[#FFFFFF] shadow-[0_6px_26px_rgba(24,23,21,0.05)] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
                        {/* Segmented Tab Bar with Sliding Warm Ink Pill */}
                        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#EAE4D9] bg-[#FFFFFF] px-2.5 py-2 dark:border-[#2F2C27] dark:bg-[#1B1A18]">
                          <div
                            role="tablist"
                            aria-label="Artifact views"
                            className="studio-scroll flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto"
                          >
                            {artifactTabs.map((tab) => {
                              const Icon = tab.icon;
                              const active = activeArtifactTab === tab.id;
                              return (
                                <button
                                  key={tab.id}
                                  role="tab"
                                  type="button"
                                  aria-selected={active}
                                  onClick={() => setActiveArtifactTab(tab.id)}
                                  className={`relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-1.5 text-[11.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#181715] sm:gap-1.5 sm:px-2.5 sm:text-[12px] dark:focus-visible:outline-[#F5F2EB] ${
                                    active
                                      ? "text-[#FCFAF7] dark:text-[#141312]"
                                      : "text-[#5C5951] hover:text-[#181715] dark:text-[#A39E93] dark:hover:text-[#F5F2EB]"
                                  }`}
                                >
                                  {active && (
                                    <motion.span
                                      layoutId="editorial-canvas-tab"
                                      transition={{
                                        type: "spring",
                                        stiffness: 420,
                                        damping: 32,
                                      }}
                                      className="absolute inset-0 rounded-full bg-[#181715] dark:bg-[#F5F2EB]"
                                    />
                                  )}
                                  <Icon
                                    className="relative z-10 h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="relative z-10 sm:hidden">
                                    {tab.id === "agent" ? "AGENT" : tab.label}
                                  </span>
                                  <span className="relative z-10 hidden sm:inline">
                                    {tab.label}
                                  </span>
                                  {typeof tab.badge === "number" &&
                                    tab.badge > 0 && (
                                      <span
                                        className={`relative z-10 rounded-full px-1.5 text-[10px] font-semibold ${
                                          active
                                            ? "bg-[#FCFAF7]/20 text-[#FCFAF7] dark:bg-[#141312]/15 dark:text-[#141312]"
                                            : "bg-[#F4F0E8] text-[#181715] dark:bg-[#23211E] dark:text-[#F5F2EB]"
                                        }`}
                                      >
                                        {tab.badge}
                                      </span>
                                    )}
                                </button>
                              );
                            })}
                          </div>

                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.9 }}
                            aria-label="Collapse canvas"
                            title="Close Canvas"
                            onClick={() => setArtifactOpen(false)}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </motion.button>
                        </div>

                        {/* Animated Canvas Tab Content */}
                        <div
                          role="tabpanel"
                          className="studio-scroll min-w-0 flex-1 overflow-y-auto"
                        >
                          <AnimatePresence mode="wait">
                            <motion.div
                              key={activeArtifactTab}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.16, ease: "easeOut" }}
                              className="h-full min-w-0"
                            >
                              {activeArtifactTab === "graph" && (
                                <ScopeGraphView
                                  report={report}
                                  darkMode={darkMode}
                                  selectedItemId={selectedItemId}
                                  onSelectItem={(id) => setSelectedItemId(id)}
                                  onJumpToQuestions={handleJumpToQuestions}
                                  onJumpToBrief={() =>
                                    setActiveArtifactTab("brief")
                                  }
                                />
                              )}

                              {activeArtifactTab === "brief" && (
                                <EditableBrief
                                  report={report}
                                  darkMode={darkMode}
                                  onUpdateField={handleUpdateField}
                                  onRevertField={handleRevertField}
                                  onToggleDeliverable={handleToggleDeliverable}
                                  onUpdateDeliverableText={
                                    handleUpdateDeliverableText
                                  }
                                  onAddDeliverable={handleAddDeliverable}
                                  onDeleteDeliverable={handleDeleteDeliverable}
                                  onJumpToQuestions={() =>
                                    handleJumpToQuestions()
                                  }
                                  onJumpToGraph={() =>
                                    setActiveArtifactTab("graph")
                                  }
                                />
                              )}

                              {activeArtifactTab === "questions" && (
                                <ClientQuestions
                                  report={report}
                                  highlightedQuestionId={highlightedQuestionId}
                                  onToggleQuestion={handleToggleQuestion}
                                  onUpdateQuestion={handleUpdateQuestion}
                                  onMoveQuestion={handleMoveQuestion}
                                  onAddQuestion={handleAddQuestion}
                                  onDeleteQuestion={handleDeleteQuestion}
                                />
                              )}

                              {activeArtifactTab === "agent" && (
                                <AgentMdExport
                                  report={report}
                                  defaultMaskPii={maskPiiEnabled}
                                />
                              )}
                            </motion.div>
                          </AnimatePresence>
                        </div>
                      </div>
                    </motion.aside>
                  )}
                </AnimatePresence>
              </motion.main>
            )}
          </AnimatePresence>
        </div>

        <LlmSettingsModal
          isOpen={settingsOpen}
          preferLlm={preferLlm}
          apiKey={geminiApiKey}
          onClose={() => setSettingsOpen(false)}
          onSave={handleSaveSettings}
        />
      </div>
    </MotionConfig>
  );
}
