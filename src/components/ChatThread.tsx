import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileEdit,
  GitFork,
  MessageSquare,
  Shield,
  ShieldAlert,
  Terminal,
  X,
} from "lucide-react";
import {
  HARD_LENGTH_CAP,
  SOFT_LENGTH_WARNING,
} from "../engine/deterministic";
import { computeReadiness } from "../engine/exporters";
import { runSimulatedHallucinationCheck } from "../engine/quoteVerifier";
import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefReadyReport,
  type HallucinationCheckResult,
  type PiiMaskResult,
  type ReviewItem,
} from "../types/brief";
import { SparkleMark } from "./SparkleMark";

export type ArtifactTabId = "brief" | "questions" | "graph" | "agent";

interface ChatThreadProps {
  report: BriefReadyReport;
  piiResult: PiiMaskResult;
  maskPii: boolean;
  selectedItemId: string | null;
  activeArtifactTab: ArtifactTabId;
  artifactOpen: boolean;
  composerText: string;
  isAnalyzing: boolean;
  auditStep?: number;
  onComposerChange: (text: string) => void;
  onSubmitNewRequest: () => void;
  onReanalyzeEdited: (newText: string) => void;
  onSelectItem: (itemId: string) => void;
  onOpenArtifact: (tab: ArtifactTabId) => void;
}

const AUDIT_STEPS = [
  "Reading request",
  "Verifying verbatim quotes",
  "Checking 7 pillars",
] as const;

interface TextSegment {
  text: string;
  status: "plain" | "confirmed" | "unclear";
  itemIds: string[];
  primaryItemId?: string;
}

function buildHighlightedSegments(
  originalText: string,
  items: ReviewItem[]
): TextSegment[] {
  const spans = items
    .filter(
      (i) =>
        (i.status === "confirmed" || i.status === "unclear") &&
        typeof i.startOffset === "number" &&
        typeof i.endOffset === "number" &&
        i.endOffset > i.startOffset &&
        i.startOffset >= 0 &&
        i.endOffset <= originalText.length
    )
    .map((i) => ({
      id: i.id,
      status: i.status as "confirmed" | "unclear",
      start: i.startOffset!,
      end: i.endOffset!,
    }));

  if (spans.length === 0) {
    return [{ text: originalText, status: "plain", itemIds: [] }];
  }

  const boundarySet = new Set<number>([0, originalText.length]);
  for (const s of spans) {
    boundarySet.add(s.start);
    boundarySet.add(s.end);
  }
  const boundaries = Array.from(boundarySet).sort((a, b) => a - b);

  const segments: TextSegment[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    if (end <= start) continue;

    const covering = spans.filter((s) => s.start <= start && s.end >= end);
    if (covering.length === 0) {
      segments.push({
        text: originalText.slice(start, end),
        status: "plain",
        itemIds: [],
      });
    } else {
      const unclearCovering = covering.filter((c) => c.status === "unclear");
      const chosen =
        unclearCovering.length > 0 ? unclearCovering[0] : covering[0];
      segments.push({
        text: originalText.slice(start, end),
        status: chosen.status,
        itemIds: covering.map((c) => c.id),
        primaryItemId: chosen.id,
      });
    }
  }

  return segments;
}

export function ChatThread({
  report,
  piiResult,
  maskPii,
  selectedItemId,
  activeArtifactTab,
  artifactOpen,
  composerText,
  isAnalyzing,
  auditStep = 1,
  onComposerChange,
  onSubmitNewRequest,
  onReanalyzeEdited,
  onSelectItem,
  onOpenArtifact,
}: ChatThreadProps) {
  const [isEditingBubble, setIsEditingBubble] = useState(false);
  const [editDraft, setEditDraft] = useState(report.originalRequest);
  const [showMaskedPreview, setShowMaskedPreview] = useState(false);
  const [hallucinationDemo, setHallucinationDemo] =
    useState<HallucinationCheckResult | null>(null);
  const markRefs = useRef<Record<string, HTMLElement | null>>({});
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setEditDraft(report.originalRequest);
    setIsEditingBubble(false);
    setHallucinationDemo(null);
    setShowMaskedPreview(false);
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [report.id, report.originalRequest]);

  const segments = useMemo(
    () => buildHighlightedSegments(report.originalRequest, report.items),
    [report.originalRequest, report.items]
  );

  useEffect(() => {
    if (!selectedItemId || isEditingBubble) return;
    const el = markRefs.current[selectedItemId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [selectedItemId, isEditingBubble]);

  const readiness = useMemo(() => computeReadiness(report), [report]);
  const confirmed = report.items.filter((i) => i.status === "confirmed");
  const unclear = report.items.filter((i) => i.status === "unclear");
  const missing = report.items.filter((i) => i.status === "missing");
  const readinessPct = Math.round(
    (readiness.settledCount / readiness.totalPillars) * 100
  );
  const tbcCount = useMemo(
    () =>
      PILLAR_ORDER.filter(
        (p) =>
          report.briefFields[p]?.value.trim().toLowerCase() ===
          "to be confirmed"
      ).length,
    [report.briefFields]
  );
  const includedQuestionsCount = useMemo(
    () => report.clientQuestions.filter((q) => q.included).length,
    [report.clientQuestions]
  );

  const handleSaveEdit = () => {
    if (!editDraft.trim()) return;
    onReanalyzeEdited(editDraft);
    setIsEditingBubble(false);
  };

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      if (composerText.trim() && !isAnalyzing) onSubmitNewRequest();
    }
  };

  const artifactChips: Array<{
    id: ArtifactTabId;
    label: string;
    icon: typeof GitFork;
    count?: number;
  }> = [
    { id: "brief", label: "Draft Brief", icon: FileEdit },
    {
      id: "questions",
      label: "Client Questions",
      icon: MessageSquare,
      count: includedQuestionsCount,
    },
    { id: "graph", label: "Execution Graph", icon: GitFork },
    { id: "agent", label: "AGENT.md", icon: Terminal },
  ];

  const isOverSoft = composerText.length > SOFT_LENGTH_WARNING;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col bg-[#FCFAF7] dark:bg-[#141312]">
      {/* Scrollable Chat Stream */}
      <div
        ref={scrollContainerRef}
        className="studio-scroll flex-1 overflow-y-auto px-4 pb-8 pt-5 sm:px-6 sm:pt-7"
      >
        <div
          className={`mx-auto flex w-full flex-col gap-8 ${
            artifactOpen ? "max-w-2xl" : "max-w-[740px]"
          }`}
        >
          {/* Turn 1: Right-Aligned Paper User Bubble */}
          <motion.div
            key={`user-${report.id}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-end gap-2"
          >
            {isEditingBubble ? (
              <div className="w-full max-w-[92%] rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF] p-4 shadow-[0_4px_20px_rgba(24,23,21,0.06)] dark:border-[#2F2C27] dark:bg-[#1B1A18]">
                <label htmlFor="edit-source-bubble" className="sr-only">
                  Edit original client request
                </label>
                <textarea
                  id="edit-source-bubble"
                  rows={5}
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  className="font-editorial studio-scroll w-full resize-y bg-transparent text-[15.5px] leading-relaxed text-[#181715] focus:outline-none dark:text-[#F5F2EB]"
                />
                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditDraft(report.originalRequest);
                      setIsEditingBubble(false);
                    }}
                    className="rounded-full px-3.5 py-1.5 text-xs font-medium text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="rounded-full bg-[#181715] px-4 py-1.5 text-xs font-medium text-[#FCFAF7] transition-opacity hover:opacity-90 dark:bg-[#F5F2EB] dark:text-[#141312]"
                  >
                    Re-audit
                  </button>
                </div>
              </div>
            ) : (
              <div
                aria-label="Original client request"
                className="font-editorial max-w-[92%] rounded-2xl rounded-tr-sm border border-[#EAE4D9] bg-[#F4F0E8] px-5 py-3.5 text-[16px] leading-[1.78] whitespace-pre-wrap text-[#181715] sm:max-w-[84%] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB]"
              >
                {segments.map((seg, idx) => {
                  if (seg.status === "plain") {
                    return <span key={idx}>{seg.text}</span>;
                  }
                  const isSelected = Boolean(
                    selectedItemId && seg.itemIds.includes(selectedItemId)
                  );
                  const isUnclear = seg.status === "unclear";
                  const refId = seg.primaryItemId;

                  return (
                    <mark
                      key={idx}
                      ref={(el) => {
                        if (!el) return;
                        for (const id of seg.itemIds) {
                          if (!markRefs.current[id] || id === refId) {
                            markRefs.current[id] = el;
                          }
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      onClick={() => refId && onSelectItem(refId)}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && refId) {
                          e.preventDefault();
                          onSelectItem(refId);
                        }
                      }}
                      title={
                        isUnclear
                          ? "Unclear wording — click to inspect"
                          : "Confirmed quote — click to inspect"
                      }
                      className={`cursor-pointer rounded-[3px] px-1 py-0.5 text-inherit transition-all focus-visible:outline-2 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                        isUnclear
                          ? "editorial-mark-unclear border-b border-dashed border-[#D97706] bg-[#D97706]/10 hover:bg-[#D97706]/18"
                          : "editorial-mark-confirmed border-b border-solid border-[#10B981] bg-[#10B981]/10 hover:bg-[#10B981]/18"
                      } ${
                        isSelected
                          ? isUnclear
                            ? "highlight-pulse-unclear ring-1 ring-[#D97706]"
                            : "highlight-pulse-confirmed ring-1 ring-[#10B981]"
                          : ""
                      }`}
                    >
                      {seg.text}
                    </mark>
                  );
                })}
              </div>
            )}

            {/* Subtle micro-controls below user bubble */}
            {!isEditingBubble && (
              <div className="flex flex-wrap items-center justify-end gap-x-3.5 gap-y-1 px-1 text-[11.5px] text-[#5C5951] dark:text-[#A39E93]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full bg-[#10B981]"
                    aria-hidden="true"
                  />
                  Confirmed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full bg-[#D97706]"
                    aria-hidden="true"
                  />
                  Unclear
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingBubble(true)}
                  className="inline-flex items-center gap-1 font-medium text-[#181715]/80 transition-colors hover:text-[#181715] dark:text-[#F5F2EB]/80 dark:hover:text-[#F5F2EB]"
                >
                  <Edit3 className="h-3 w-3" aria-hidden="true" />
                  Edit
                </button>
                {maskPii && piiResult.count > 0 && (
                  <button
                    type="button"
                    aria-expanded={showMaskedPreview}
                    onClick={() => setShowMaskedPreview((v) => !v)}
                    className="inline-flex items-center gap-1 font-medium text-[#047857] transition-colors hover:opacity-80 dark:text-[#6EE7B7]"
                  >
                    <Shield className="h-3 w-3" aria-hidden="true" />
                    {piiResult.count} PII masked
                    {showMaskedPreview ? (
                      <ChevronUp className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    )}
                  </button>
                )}
              </div>
            )}

            <AnimatePresence>
              {maskPii && piiResult.count > 0 && showMaskedPreview && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="w-full max-w-[92%] overflow-hidden sm:max-w-[84%]"
                >
                  <div className="rounded-xl border-l-2 border-[#10B981] bg-[#10B981]/10 px-4 py-3 text-left">
                    <p className="mb-1.5 text-[11px] font-medium text-[#047857] dark:text-[#6EE7B7]">
                      Masked locally before any optional Gemini call:
                    </p>
                    <pre className="studio-scroll overflow-x-auto font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-[#181715] dark:text-[#F5F2EB]">
                      {piiResult.maskedText}
                    </pre>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* Turn 2: 3-Step Audit Ticker or Borderless Editorial Assistant Reply */}
          <AnimatePresence mode="wait">
            {isAnalyzing ? (
              <motion.div
                key="analyzing-state"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex items-start gap-3.5"
              >
                <div className="mt-0.5">
                  <SparkleMark size="sm" spin />
                </div>
                <div className="flex-1 space-y-3 pt-0.5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px]">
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
                  <div className="h-1 w-full max-w-md overflow-hidden rounded-full bg-[#EAE4D9] dark:bg-[#2F2C27]">
                    <motion.div
                      initial={{ width: "16%" }}
                      animate={{
                        width: `${Math.min(100, ((auditStep + 1) / 3) * 100)}%`,
                      }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full bg-[#181715] dark:bg-[#F5F2EB]"
                    />
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={`assistant-${report.id}`}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-start gap-3.5 sm:gap-4"
              >
                <div className="mt-1 shrink-0">
                  <SparkleMark size="sm" />
                </div>

                <div className="min-w-0 flex-1 space-y-6 text-[14.5px] leading-relaxed text-[#181715] dark:text-[#F5F2EB]">
                  {/* Readiness Verdict + Liquid Ink & Emerald Progress Bar */}
                  <div className="space-y-3">
                    <p className="text-[15px] leading-[1.65]">
                      I audited{" "}
                      <span className="font-editorial text-[17.5px] font-medium">
                        {report.title}
                      </span>
                      :{" "}
                      <span className="font-semibold">
                        {readiness.confirmedCount}/7
                      </span>{" "}
                      pillars confirmed
                      {readiness.userEditedCount > 0 && (
                        <motion.span
                          initial={{ scale: 0.88, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="ml-1.5 inline-flex items-center rounded-full bg-[#4F46E5]/10 px-2 py-0.5 text-[11.5px] font-medium text-[#4338CA] dark:bg-[#4F46E5]/20 dark:text-[#A5B4FC]"
                        >
                          +{readiness.userEditedCount} edited by you
                        </motion.span>
                      )}{" "}
                      —{" "}
                      <span
                        className={
                          readiness.isReadyToQuote
                            ? "font-medium text-[#047857] dark:text-[#6EE7B7]"
                            : "font-medium text-[#BE123C] dark:text-[#FDA4AF]"
                        }
                      >
                        {readiness.isReadyToQuote
                          ? "ready to quote"
                          : "not ready to quote yet"}
                      </span>
                      .
                    </p>

                    <div className="max-w-lg space-y-2.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE4D9] dark:bg-[#2F2C27]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${readinessPct}%` }}
                          transition={{
                            type: "spring",
                            stiffness: 170,
                            damping: 24,
                            delay: 0.08,
                          }}
                          className={`h-full rounded-full ${
                            readiness.isReadyToQuote
                              ? "bg-[#10B981]"
                              : "bg-gradient-to-r from-[#181715] to-[#10B981] dark:from-[#F5F2EB] dark:to-[#10B981]"
                          }`}
                        />
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5"
                        aria-label="7 core brief pillars readiness"
                      >
                        {PILLAR_ORDER.map((pillarId) => {
                          const st = readiness.pillarStates[pillarId];
                          const dotClass =
                            st === "confirmed"
                              ? "bg-[#10B981]"
                              : st === "user-edited"
                                ? "bg-[#4F46E5]"
                                : st === "unclear"
                                  ? "bg-[#D97706]"
                                  : "bg-[#EAE4D9] dark:bg-[#2F2C27]";
                          return (
                            <span
                              key={pillarId}
                              title={`${PILLAR_META[pillarId].label}: ${st}`}
                              className="inline-flex items-center gap-1.5 text-[11.5px] text-[#5C5951] dark:text-[#A39E93]"
                            >
                              <span
                                className={`h-2 w-2 rounded-full ${dotClass}`}
                                aria-hidden="true"
                              />
                              <span>{PILLAR_META[pillarId].shortLabel}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    {report.truncatedWarning && (
                      <p className="flex items-start gap-2 rounded-xl border-l-2 border-[#D97706] bg-[#D97706]/10 px-3.5 py-2.5 text-[12.5px] text-[#92400E] dark:text-[#FCD34D]">
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        {report.truncatedWarning}
                      </p>
                    )}
                  </div>

                  {/* Confirmed Rows — Verbatim Mono Quote Receipts (2px emerald left accent) */}
                  <section className="space-y-2.5">
                    <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]">
                      Confirmed{" "}
                      <span className="font-normal">· {confirmed.length}</span>
                    </h3>
                    {confirmed.length === 0 ? (
                      <p className="text-[13.5px] text-[#5C5951] dark:text-[#A39E93]">
                        No explicit verbatim requirements found yet.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {confirmed.map((item, idx) => {
                          const active = selectedItemId === item.id;
                          return (
                            <motion.li
                              key={item.id}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.22,
                                delay: idx * 0.035,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onSelectItem(item.id)}
                                className={`flex w-full flex-col gap-1 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#F4F0E8]/75 focus-visible:outline-2 focus-visible:outline-[#181715] dark:hover:bg-[#1B1A18] dark:focus-visible:outline-[#F5F2EB] ${
                                  active ? "bg-[#10B981]/10" : ""
                                }`}
                              >
                                <span className="flex items-start gap-2 text-[13.5px] leading-snug text-[#181715] dark:text-[#F5F2EB]">
                                  <span
                                    className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]"
                                    aria-hidden="true"
                                  />
                                  <span>{item.summary}</span>
                                </span>
                                {item.quote && (
                                  <span className="ml-3.5 inline-block w-fit max-w-full rounded-r-md border-l-2 border-[#10B981] bg-[#F4F0E8] px-2.5 py-1 font-mono text-[12px] leading-snug text-[#047857] dark:bg-[#23211E] dark:text-[#6EE7B7]">
                                    “{item.quote}”
                                  </span>
                                )}
                              </button>
                            </motion.li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  {/* Unclear Wording Editorial Rows (zero stacked dashed row boxes) */}
                  <section className="space-y-2">
                    <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]">
                      Unclear wording{" "}
                      <span className="font-normal">· {unclear.length}</span>
                    </h3>
                    {unclear.length === 0 ? (
                      <p className="text-[13.5px] text-[#5C5951] dark:text-[#A39E93]">
                        No vague adjectives or relative deadlines detected.
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {unclear.map((item, idx) => {
                          const active = selectedItemId === item.id;
                          return (
                            <motion.li
                              key={item.id}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.22,
                                delay: idx * 0.035,
                                ease: [0.22, 1, 0.36, 1],
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => onSelectItem(item.id)}
                                className={`flex w-full flex-col gap-1 rounded-xl px-2.5 py-1.5 text-left transition-colors hover:bg-[#F4F0E8]/75 focus-visible:outline-2 focus-visible:outline-[#181715] sm:flex-row sm:items-baseline sm:gap-2.5 dark:hover:bg-[#1B1A18] dark:focus-visible:outline-[#F5F2EB] ${
                                  active ? "bg-[#D97706]/10" : ""
                                }`}
                              >
                                {item.quote && (
                                  <span className="w-fit shrink-0 rounded-md border border-dashed border-[#D97706] bg-[#D97706]/10 px-2 py-0.5 font-mono text-[12px] text-[#92400E] dark:text-[#FCD34D]">
                                    “{item.quote}”
                                  </span>
                                )}
                                {item.whyUnclear && (
                                  <span className="min-w-0 text-[13px] leading-snug text-[#5C5951] dark:text-[#A39E93]">
                                    {item.whyUnclear}
                                  </span>
                                )}
                              </button>
                            </motion.li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  {/* Missing Pills */}
                  {missing.length > 0 && (
                    <section className="space-y-2">
                      <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]">
                        Missing{" "}
                        <span className="font-normal">
                          · locked to To be confirmed
                        </span>
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {missing.map((item) => {
                          const active = selectedItemId === item.id;
                          return (
                            <motion.button
                              key={item.id}
                              type="button"
                              whileTap={{ scale: 0.96 }}
                              onClick={() => onSelectItem(item.id)}
                              title={item.summary}
                              className={`inline-flex items-center gap-1.5 rounded-full bg-[#E11D48]/10 px-3 py-1 text-[12px] font-medium text-[#BE123C] transition-colors hover:bg-[#E11D48]/16 focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#FDA4AF] dark:hover:bg-[#E11D48]/20 ${
                                active ? "ring-1 ring-[#E11D48]" : ""
                              }`}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full bg-[#E11D48]"
                                aria-hidden="true"
                              />
                              {PILLAR_META[item.pillar].shortLabel}
                            </motion.button>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Embedded Interactive Draft Brief Canvas Preview Card */}
                  <div className="space-y-3 pt-1">
                    <motion.div
                      whileHover={{ y: -2 }}
                      transition={{
                        type: "spring",
                        stiffness: 340,
                        damping: 26,
                      }}
                      className="editorial-card group flex flex-col gap-4 rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF] p-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2F2C27] dark:bg-[#1B1A18]"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EAE4D9] bg-[#F4F0E8] text-[#181715] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB]">
                          <FileEdit
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="font-editorial truncate text-[17px] font-medium leading-snug text-[#181715] dark:text-[#F5F2EB]">
                            Draft Brief · {report.title}
                          </p>
                          <p className="mt-0.5 text-[12.5px] leading-snug text-[#5C5951] dark:text-[#A39E93]">
                            {readiness.confirmedCount}/7 confirmed
                            {readiness.userEditedCount > 0
                              ? ` (+${readiness.userEditedCount} edited)`
                              : ""}{" "}
                            · {tbcCount} To be confirmed · Deliverables &amp;{" "}
                            {includedQuestionsCount} Client Questions ready
                          </p>
                        </div>
                      </div>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => onOpenArtifact("brief")}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#181715] px-4 py-2 text-[12.5px] font-medium text-[#FCFAF7] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:bg-[#F5F2EB] dark:text-[#141312] dark:focus-visible:outline-[#F5F2EB]"
                      >
                        <span>Open Canvas</span>
                        <ArrowRight
                          className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </motion.button>
                    </motion.div>

                    {/* Compact Canvas Jump Pills */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {artifactChips.map((chip) => {
                        const Icon = chip.icon;
                        const active =
                          artifactOpen && activeArtifactTab === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => onOpenArtifact(chip.id)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                              active
                                ? "border-[#181715] bg-[#181715] text-[#FCFAF7] dark:border-[#F5F2EB] dark:bg-[#F5F2EB] dark:text-[#141312]"
                                : "border-[#EAE4D9] bg-[#FFFFFF] text-[#5C5951] hover:border-[#181715]/30 hover:text-[#181715] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#A39E93] dark:hover:border-[#F5F2EB]/30 dark:hover:text-[#F5F2EB]"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{chip.label}</span>
                            {typeof chip.count === "number" &&
                              chip.count > 0 && (
                                <span
                                  className={`rounded-full px-1.5 text-[10.5px] font-semibold ${
                                    active
                                      ? "bg-[#FCFAF7]/20 text-[#FCFAF7] dark:bg-[#141312]/15 dark:text-[#141312]"
                                      : "bg-[#F4F0E8] text-[#181715] dark:bg-[#23211E] dark:text-[#F5F2EB]"
                                  }`}
                                >
                                  {chip.count}
                                </span>
                              )}
                          </button>
                        );
                      })}
                    </div>

                    {/* Subtle Hallucination Check Inline Link */}
                    <div className="pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          setHallucinationDemo(
                            runSimulatedHallucinationCheck(
                              report.originalRequest
                            )
                          )
                        }
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#5C5951] underline decoration-[#EAE4D9] underline-offset-4 transition-colors hover:text-[#181715] hover:decoration-[#181715] dark:text-[#A39E93] dark:decoration-[#2F2C27] dark:hover:text-[#F5F2EB] dark:hover:decoration-[#F5F2EB]"
                      >
                        <ShieldAlert
                          className="h-3.5 w-3.5 text-[#D97706]"
                          aria-hidden="true"
                        />
                        Run Hallucination Check (
                        {report.blockedHallucinationCount ?? 0} blocked)
                      </button>

                      <AnimatePresence>
                        {hallucinationDemo && (
                          <motion.div
                            initial={{ opacity: 0, height: 0, y: -4 }}
                            animate={{ opacity: 1, height: "auto", y: 0 }}
                            exit={{ opacity: 0, height: 0, y: -4 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div
                              role="status"
                              aria-live="polite"
                              className="mt-2.5 rounded-r-xl border-l-2 border-[#D97706] bg-[#D97706]/10 px-4 py-3 text-[12.5px]"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1">
                                  <p className="font-semibold text-[#92400E] dark:text-[#FCD34D]">
                                    {hallucinationDemo.wasBlocked
                                      ? "✓ Simulated AI hallucination caught & blocked"
                                      : "Check completed"}
                                  </p>
                                  <p className="leading-relaxed text-[#181715] dark:text-[#F5F2EB]">
                                    Claim{" "}
                                    <span className="font-mono text-[12px]">
                                      “{hallucinationDemo.attemptedClaim.quote}”
                                    </span>{" "}
                                    was rejected because it does not appear
                                    verbatim in the client request. Downgraded
                                    to{" "}
                                    <strong className="uppercase">
                                      {hallucinationDemo.verifiedItem.status}
                                    </strong>{" "}
                                    (
                                    <code className="rounded bg-[#F4F0E8] px-1 py-0.5 font-mono text-[10.5px] dark:bg-[#23211E]">
                                      {hallucinationDemo.verifiedItem.provenance}
                                    </code>
                                    ).
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  aria-label="Dismiss hallucination check result"
                                  onClick={() => setHallucinationDemo(null)}
                                  className="rounded-full p-1 text-[#92400E] hover:bg-[#D97706]/15 dark:text-[#FCD34D]"
                                >
                                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Pinned Archival Paper Pill Bottom Composer */}
      <div className="shrink-0 bg-gradient-to-t from-[#FCFAF7] via-[#FCFAF7]/95 to-[#FCFAF7]/0 px-4 pb-4 pt-2 sm:px-6 dark:from-[#141312] dark:via-[#141312]/95 dark:to-[#141312]/0">
        <div
          className={`mx-auto w-full ${
            artifactOpen ? "max-w-2xl" : "max-w-[740px]"
          }`}
        >
          <div className="editorial-composer flex items-end gap-2 rounded-[24px] border border-[#EAE4D9] bg-[#FFFFFF] py-2 pl-5 pr-2.5 dark:border-[#2F2C27] dark:bg-[#1B1A18]">
            <label htmlFor="follow-up-request-composer" className="sr-only">
              Paste a new client request
            </label>
            <textarea
              id="follow-up-request-composer"
              rows={1}
              value={composerText}
              onChange={(e) => onComposerChange(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Paste a new client request to audit…"
              className="font-editorial studio-scroll max-h-32 flex-1 resize-none bg-transparent py-1.5 text-[16px] leading-relaxed text-[#181715] placeholder:text-[#5C5951]/75 focus:outline-none dark:text-[#F5F2EB] dark:placeholder:text-[#A39E93]/75"
            />
            <motion.button
              type="button"
              aria-label="Review request"
              disabled={!composerText.trim() || isAnalyzing}
              whileTap={{ scale: composerText.trim() ? 0.94 : 1 }}
              onClick={onSubmitNewRequest}
              className="group flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#181715] text-[#FCFAF7] transition-opacity hover:opacity-90 disabled:bg-[#EAE4D9] disabled:text-[#5C5951]/60 dark:bg-[#F5F2EB] dark:text-[#141312] dark:disabled:bg-[#2F2C27] dark:disabled:text-[#A39E93]/50"
            >
              <ArrowUp
                className="h-4 w-4 transition-transform group-hover:-translate-y-[1.5px]"
                aria-hidden="true"
              />
            </motion.button>
          </div>
          {isOverSoft && (
            <p className="mt-1.5 px-4 text-[11px] text-[#92400E] dark:text-[#FCD34D]">
              {composerText.length.toLocaleString()} /{" "}
              {HARD_LENGTH_CAP.toLocaleString()} chars — long inputs are trimmed
              at {HARD_LENGTH_CAP.toLocaleString()}.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
