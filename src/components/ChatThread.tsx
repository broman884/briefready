import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  MessageSquare,
  Shield,
  ShieldAlert,
  X,
} from "lucide-react";
import { getQuickSuggestionsForRequest } from "../data/quickSuggestions";
import {
  HARD_LENGTH_CAP,
  SOFT_LENGTH_WARNING,
} from "../engine/deterministic";
import {
  computeReadiness,
  formatClientReply,
  formatUpgradedPrompt,
} from "../engine/exporters";
import { runSimulatedHallucinationCheck } from "../engine/quoteVerifier";
import { copyTextSafely } from "../utils/clipboard";
import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefReadyReport,
  type HallucinationCheckResult,
  type PiiMaskResult,
  type PillarId,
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
  isRefining?: boolean;
  auditStep?: number;
  onComposerChange: (text: string) => void;
  onSubmitFollowUp: () => void;
  onQuickPick: (pillar: PillarId, value: string) => void;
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

function MorphCopyIcon({ copied }: { copied: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={copied ? "check" : "copy"}
        initial={{ scale: 0.65, rotate: -18, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        exit={{ scale: 0.65, rotate: 18, opacity: 0 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="inline-flex h-3.5 w-3.5 items-center justify-center"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </motion.span>
    </AnimatePresence>
  );
}

export function ChatThread({
  report,
  piiResult,
  maskPii,
  selectedItemId,
  artifactOpen,
  composerText,
  isAnalyzing,
  isRefining = false,
  auditStep = 1,
  onComposerChange,
  onSubmitFollowUp,
  onQuickPick,
  onReanalyzeEdited,
  onSelectItem,
  onOpenArtifact,
}: ChatThreadProps) {
  const [isEditingBubble, setIsEditingBubble] = useState(false);
  const [editDraft, setEditDraft] = useState(report.originalRequest);
  const [showMaskedPreview, setShowMaskedPreview] = useState(false);
  const [auditExpanded, setAuditExpanded] = useState(false);
  const [copiedAction, setCopiedAction] = useState<"brief" | "questions" | null>(
    null
  );
  const [hallucinationDemo, setHallucinationDemo] =
    useState<HallucinationCheckResult | null>(null);

  const markRefs = useRef<Record<string, HTMLElement | null>>({});
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const followUpCountRef = useRef<number>(report.followUps?.length ?? 0);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setEditDraft(report.originalRequest);
    setIsEditingBubble(false);
    setHallucinationDemo(null);
    setShowMaskedPreview(false);
    setAuditExpanded(false);
    setCopiedAction(null);
    followUpCountRef.current = report.followUps?.length ?? 0;
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [report.id, report.originalRequest]);

  // Smoothly scroll to bottom when a new follow-up turn is appended
  useEffect(() => {
    const count = report.followUps?.length ?? 0;
    if (count > followUpCountRef.current) {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      }
    }
    followUpCountRef.current = count;
  }, [report.followUps?.length]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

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

  const unresolvedPillars = useMemo(
    () =>
      PILLAR_ORDER.filter(
        (p) =>
          readiness.pillarStates[p] === "missing" ||
          readiness.pillarStates[p] === "unclear"
      ),
    [readiness.pillarStates]
  );
  const domainQuick = useMemo(
    () => getQuickSuggestionsForRequest(report.originalRequest),
    [report.originalRequest]
  );

  const visibleGaps = unresolvedPillars.slice(0, 4);
  const remainingGapCount = Math.max(
    0,
    unresolvedPillars.length - visibleGaps.length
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

  const handleMarkSelect = (itemId: string) => {
    onSelectItem(itemId);
    setAuditExpanded(true);
  };

  const handleCopyAction = useCallback(
    async (kind: "brief" | "questions") => {
      const content =
        kind === "brief"
          ? formatUpgradedPrompt(report)
          : formatClientReply(report, "friendly");
      await copyTextSafely(content);
      setCopiedAction(kind);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedAction(null);
      }, 2200);
    },
    [report]
  );

  const handleComposerKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      (e.key === "Enter" && !e.shiftKey) ||
      ((e.metaKey || e.ctrlKey) && e.key === "Enter")
    ) {
      e.preventDefault();
      if (composerText.trim() && !isAnalyzing && !isRefining) onSubmitFollowUp();
    }
  };

  const isOverSoft = composerText.length > SOFT_LENGTH_WARNING;
  const followUps = report.followUps ?? [];

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col bg-[#FCFAF7] dark:bg-[#141312]">
      {/* Scrollable Chat Stream */}
      <div
        ref={scrollContainerRef}
        className="studio-scroll flex-1 overflow-y-auto px-4 pb-16 pt-5 sm:px-6 sm:pt-7"
      >
        <div
          className={`mx-auto flex w-full flex-col gap-7 ${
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
                      onClick={() => refId && handleMarkSelect(refId)}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && refId) {
                          e.preventDefault();
                          handleMarkSelect(refId);
                        }
                      }}
                      title={
                        isUnclear
                          ? "Unclear wording — click to inspect quote details"
                          : "Confirmed quote — click to inspect quote details"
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

          {/* Turn 2: Calm, Scannable 3-Part Assistant Reply */}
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

                <div className="min-w-0 flex-1 space-y-5 text-[14.5px] leading-relaxed text-[#181715] dark:text-[#F5F2EB]">
                  {/* Part A — Verdict & Compact Collapsible Audit */}
                  <div className="space-y-3">
                    <p className="text-[15.5px] leading-[1.6]">
                      I audited{" "}
                      <span className="font-editorial text-[18px] font-medium">
                        {report.title}
                      </span>
                      :{" "}
                      <span className="font-semibold">
                        {readiness.settledCount}/7
                      </span>{" "}
                      settled
                      {readiness.userEditedCount > 0 && (
                        <motion.span
                          initial={{ scale: 0.88, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="ml-1.5 inline-flex items-center rounded-full bg-[#4F46E5]/10 px-2 py-0.5 text-[11px] font-medium text-[#4338CA] dark:bg-[#4F46E5]/20 dark:text-[#A5B4FC]"
                        >
                          {readiness.confirmedCount} quoted ·{" "}
                          {readiness.userEditedCount} edited
                        </motion.span>
                      )}{" "}
                      —{" "}
                      {unresolvedPillars.length === 0 ? (
                        <span className="font-medium text-[#047857] dark:text-[#6EE7B7]">
                          ready to quote.
                        </span>
                      ) : (
                        <span className="text-[#5C5951] dark:text-[#A39E93]">
                          {unresolvedPillars.length} quick{" "}
                          {unresolvedPillars.length === 1
                            ? "decision"
                            : "decisions"}{" "}
                          left.
                        </span>
                      )}
                    </p>

                    {/* Sleek animated readiness bar */}
                    <div className="max-w-lg space-y-2.5">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EAE4D9] dark:bg-[#2F2C27]">
                        <motion.div
                          initial={false}
                          animate={{ width: `${readinessPct}%` }}
                          transition={{
                            type: "spring",
                            stiffness: 180,
                            damping: 26,
                          }}
                          className={`h-full rounded-full ${
                            readiness.isReadyToQuote
                              ? "bg-[#10B981]"
                              : "bg-gradient-to-r from-[#181715] to-[#10B981] dark:from-[#F5F2EB] dark:to-[#10B981]"
                          }`}
                        />
                      </div>

                      {/* Clickable compact count pills toggling detailed quote breakdown */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          aria-expanded={auditExpanded}
                          onClick={() => setAuditExpanded((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/10 px-2.5 py-1 text-[12px] font-medium text-[#047857] transition-colors hover:bg-[#10B981]/18 focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#6EE7B7]"
                        >
                          <span aria-hidden="true">✓</span>
                          <span>{confirmed.length} Confirmed</span>
                        </button>
                        <button
                          type="button"
                          aria-expanded={auditExpanded}
                          onClick={() => setAuditExpanded((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#D97706]/60 bg-[#D97706]/10 px-2.5 py-1 text-[12px] font-medium text-[#92400E] transition-colors hover:bg-[#D97706]/18 focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#FCD34D]"
                        >
                          <span aria-hidden="true">?</span>
                          <span>{unclear.length} Unclear</span>
                        </button>
                        <button
                          type="button"
                          aria-expanded={auditExpanded}
                          onClick={() => setAuditExpanded((v) => !v)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#E11D48]/10 px-2.5 py-1 text-[12px] font-medium text-[#BE123C] transition-colors hover:bg-[#E11D48]/18 focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#FDA4AF]"
                        >
                          <span aria-hidden="true">!</span>
                          <span>{readiness.missingCount} Missing</span>
                        </button>
                        <button
                          type="button"
                          aria-expanded={auditExpanded}
                          onClick={() => setAuditExpanded((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11.5px] font-medium text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] focus-visible:outline-2 focus-visible:outline-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
                        >
                          <span>{auditExpanded ? "Hide quotes" : "Quotes"}</span>
                          {auditExpanded ? (
                            <ChevronUp className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-3 w-3" aria-hidden="true" />
                          )}
                        </button>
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

                    {/* Collapsible Detailed Verbatim Quote Breakdown */}
                    <AnimatePresence initial={false}>
                      {auditExpanded && (
                        <motion.div
                          key="detailed-audit-breakdown"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{
                            duration: 0.24,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="overflow-hidden"
                        >
                          <div className="space-y-4 rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF]/70 p-4 dark:border-[#2F2C27] dark:bg-[#1B1A18]/70">
                            {/* Confirmed verbatim receipts */}
                            <div className="space-y-1.5">
                              <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]">
                                Confirmed ({confirmed.length})
                              </h3>
                              {confirmed.length === 0 ? (
                                <p className="text-[12.5px] text-[#5C5951] dark:text-[#A39E93]">
                                  No explicit verbatim requirements yet.
                                </p>
                              ) : (
                                <ul className="space-y-1.5">
                                  {confirmed.map((item) => {
                                    const active = selectedItemId === item.id;
                                    return (
                                      <li key={item.id}>
                                        <button
                                          type="button"
                                          onClick={() => onSelectItem(item.id)}
                                          className={`flex w-full flex-col gap-1 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#F4F0E8]/75 dark:hover:bg-[#23211E] ${
                                            active ? "bg-[#10B981]/10" : ""
                                          }`}
                                        >
                                          <span className="text-[13px] text-[#181715] dark:text-[#F5F2EB]">
                                            {item.summary}
                                          </span>
                                          {item.quote && (
                                            <span className="w-fit max-w-full rounded-r-md border-l-2 border-[#10B981] bg-[#F4F0E8] px-2 py-0.5 font-mono text-[11.5px] text-[#047857] dark:bg-[#23211E] dark:text-[#6EE7B7]">
                                              “{item.quote}”
                                            </span>
                                          )}
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>

                            {/* Unclear wording */}
                            {unclear.length > 0 && (
                              <div className="space-y-1.5">
                                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]">
                                  Unclear wording ({unclear.length})
                                </h3>
                                <ul className="space-y-1">
                                  {unclear.map((item) => {
                                    const active = selectedItemId === item.id;
                                    return (
                                      <li key={item.id}>
                                        <button
                                          type="button"
                                          onClick={() => onSelectItem(item.id)}
                                          className={`flex w-full flex-col gap-1 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[#F4F0E8]/75 sm:flex-row sm:items-baseline sm:gap-2 dark:hover:bg-[#23211E] ${
                                            active ? "bg-[#D97706]/10" : ""
                                          }`}
                                        >
                                          {item.quote && (
                                            <span className="w-fit shrink-0 rounded-md border border-dashed border-[#D97706] bg-[#D97706]/10 px-2 py-0.5 font-mono text-[11.5px] text-[#92400E] dark:text-[#FCD34D]">
                                              “{item.quote}”
                                            </span>
                                          )}
                                          {item.whyUnclear && (
                                            <span className="text-[12.5px] text-[#5C5951] dark:text-[#A39E93]">
                                              {item.whyUnclear}
                                            </span>
                                          )}
                                        </button>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>
                            )}

                            {/* Missing */}
                            {missing.length > 0 && (
                              <div className="space-y-1.5">
                                <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C5951] dark:text-[#A39E93]">
                                  Originally missing ({missing.length})
                                </h3>
                                <div className="flex flex-wrap gap-1.5">
                                  {missing.map((item) => (
                                    <span
                                      key={item.id}
                                      className="inline-flex items-center gap-1.5 rounded-full bg-[#E11D48]/10 px-2.5 py-0.5 text-[11.5px] font-medium text-[#BE123C] dark:text-[#FDA4AF]"
                                    >
                                      <span
                                        className="h-1.5 w-1.5 rounded-full bg-[#E11D48]"
                                        aria-hidden="true"
                                      />
                                      {PILLAR_META[item.pillar].shortLabel}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Part B — "Fix gaps in 1 click" Card */}
                  <AnimatePresence mode="wait">
                    {unresolvedPillars.length === 0 ? (
                      <motion.div
                        key="all-pillars-settled"
                        initial={{ opacity: 0, y: 6, scale: 0.99 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="flex items-center gap-2.5 rounded-2xl border border-[#10B981]/30 bg-[#10B981]/10 px-4 py-3 text-[13.5px] font-medium text-[#047857] dark:text-[#6EE7B7]"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10B981] text-[#FFFFFF] dark:text-[#141312]">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <span>
                          All 7 pillars covered — ready to copy or share.
                        </span>
                      </motion.div>
                    ) : (
                      <motion.section
                        key="quick-fix-card"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        aria-labelledby="quick-fix-heading"
                        className="editorial-card rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF] p-4 dark:border-[#2F2C27] dark:bg-[#1B1A18]"
                      >
                        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                          <h2
                            id="quick-fix-heading"
                            className="font-editorial text-[17px] font-medium text-[#181715] dark:text-[#F5F2EB]"
                          >
                            Fix gaps in 1 click
                          </h2>
                          <span className="text-[11.5px] text-[#5C5951] dark:text-[#A39E93]">
                            Tagged{" "}
                            <span className="font-medium text-[#4338CA] dark:text-[#A5B4FC]">
                              Edited by you
                            </span>{" "}
                            · never fake-quoted
                          </span>
                        </div>

                        <div className="divide-y divide-[#EAE4D9]/80 dark:divide-[#2F2C27]">
                          <AnimatePresence initial={false}>
                            {visibleGaps.map((pillar) => {
                              const st = readiness.pillarStates[pillar];
                              const isUnclear = st === "unclear";
                              const aiOptions = report.quickPicks?.[pillar];
                              const options =
                                aiOptions && aiOptions.length > 0
                                  ? aiOptions
                                  : domainQuick.suggestions[pillar];
                              return (
                                <motion.div
                                  key={pillar}
                                  initial={{ opacity: 0, height: 0 }}
                                  animate={{ opacity: 1, height: "auto" }}
                                  exit={{ opacity: 0, height: 0 }}
                                  transition={{
                                    duration: 0.24,
                                    ease: [0.22, 1, 0.36, 1],
                                  }}
                                  className="overflow-hidden"
                                >
                                  <div className="py-3 first:pt-1 last:pb-1">
                                    <div className="mb-2 flex items-center gap-2">
                                      <span
                                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                          isUnclear
                                            ? "bg-[#D97706]"
                                            : "bg-[#E11D48]"
                                        }`}
                                        aria-hidden="true"
                                      />
                                      <span className="text-[13px] font-medium text-[#181715] dark:text-[#F5F2EB]">
                                        {domainQuick.prompts[pillar]}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5 pl-3.5">
                                      {options.map((opt) => (
                                        <motion.button
                                          key={opt}
                                          type="button"
                                          whileHover={{ y: -1 }}
                                          whileTap={{ scale: 0.96 }}
                                          onClick={() =>
                                            onQuickPick(pillar, opt)
                                          }
                                          className="rounded-full border border-[#EAE4D9] bg-[#F4F0E8]/75 px-3 py-1 text-left text-[12px] font-medium text-[#181715] transition-colors hover:border-[#181715] hover:bg-[#181715] hover:text-[#FCFAF7] focus-visible:outline-2 focus-visible:outline-[#181715] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB] dark:hover:border-[#F5F2EB] dark:hover:bg-[#F5F2EB] dark:hover:text-[#141312]"
                                        >
                                          {opt}
                                        </motion.button>
                                      ))}
                                    </div>
                                  </div>
                                </motion.div>
                              );
                            })}
                          </AnimatePresence>
                        </div>

                        {remainingGapCount > 0 && (
                          <p className="mt-2 border-t border-[#EAE4D9]/70 pt-2 text-[11.5px] text-[#5C5951] dark:border-[#2F2C27] dark:text-[#A39E93]">
                            +{remainingGapCount} more open{" "}
                            {remainingGapCount === 1
                              ? "pillar appears"
                              : "pillars appear"}{" "}
                            next as you resolve these, or reply below.
                          </p>
                        )}
                      </motion.section>
                    )}
                  </AnimatePresence>

                  {/* Part C — Instant 1-Click Action Bar */}
                  <div className="space-y-2.5 pt-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => void handleCopyAction("brief")}
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#181715] px-4 py-2 text-[12.5px] font-medium text-[#FCFAF7] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:bg-[#F5F2EB] dark:text-[#141312] dark:focus-visible:outline-[#F5F2EB]"
                      >
                        <MorphCopyIcon copied={copiedAction === "brief"} />
                        <span>
                          {copiedAction === "brief"
                            ? "Copied Upgraded Brief"
                            : "Copy Upgraded Brief"}
                        </span>
                      </motion.button>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() => void handleCopyAction("questions")}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#EAE4D9] bg-[#FFFFFF] px-3.5 py-2 text-[12.5px] font-medium text-[#181715] transition-colors hover:border-[#181715]/35 hover:bg-[#F4F0E8]/60 focus-visible:outline-2 focus-visible:outline-[#181715] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:border-[#F5F2EB]/35 dark:hover:bg-[#23211E]"
                      >
                        <MessageSquare
                          className="h-3.5 w-3.5 text-[#5C5951] dark:text-[#A39E93]"
                          aria-hidden="true"
                        />
                        <span>
                          {copiedAction === "questions"
                            ? "Copied Questions"
                            : `Copy Client Questions (${includedQuestionsCount})`}
                        </span>
                        <MorphCopyIcon copied={copiedAction === "questions"} />
                      </motion.button>

                      {!artifactOpen && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => onOpenArtifact("brief")}
                          className="group inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#EAE4D9] bg-[#FFFFFF] px-3.5 py-2 text-[12.5px] font-medium text-[#181715] transition-colors hover:border-[#181715]/35 hover:bg-[#F4F0E8]/60 focus-visible:outline-2 focus-visible:outline-[#181715] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:border-[#F5F2EB]/35 dark:hover:bg-[#23211E]"
                        >
                          <span>Open Canvas</span>
                          <ArrowRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                            aria-hidden="true"
                          />
                        </motion.button>
                      )}
                    </div>

                    {/* Subtle Judge Demo: Hallucination Check */}
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setHallucinationDemo(
                            runSimulatedHallucinationCheck(
                              report.originalRequest
                            )
                          );
                          window.setTimeout(() => {
                            const el = scrollContainerRef.current;
                            if (el) {
                              el.scrollTo({
                                top: el.scrollHeight,
                                behavior: "smooth",
                              });
                            }
                          }, 260);
                        }}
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

          {/* Multi-Turn Follow-Up Refinement Turns */}
          {(followUps.length > 0 || isRefining) && (
            <div className="flex flex-col gap-5 pt-1">
              <AnimatePresence initial={false}>
                {followUps.map((turn) => (
                  <motion.div
                    key={turn.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="flex flex-col gap-4"
                  >
                    {/* Follow-up user bubble */}
                    <div className="flex justify-end">
                      <div className="font-editorial max-w-[88%] rounded-2xl rounded-tr-sm border border-[#EAE4D9] bg-[#F4F0E8] px-4 py-2.5 text-[15.5px] leading-relaxed whitespace-pre-wrap text-[#181715] sm:max-w-[78%] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB]">
                        {turn.userText}
                      </div>
                    </div>

                    {/* Follow-up assistant reply */}
                    <div className="flex items-start gap-3.5 sm:gap-4">
                      <div className="mt-0.5 shrink-0">
                        <SparkleMark size="sm" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <p className="text-[14px] leading-relaxed text-[#181715] dark:text-[#F5F2EB]">
                          {turn.summary}
                        </p>
                        {turn.resolvedPillars.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {turn.resolvedPillars.map((pillarId) => (
                              <span
                                key={pillarId}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#4F46E5]/10 px-2.5 py-0.5 text-[11.5px] font-medium text-[#4338CA] dark:bg-[#4F46E5]/20 dark:text-[#A5B4FC]"
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full bg-[#4F46E5]"
                                  aria-hidden="true"
                                />
                                {PILLAR_META[pillarId].shortLabel} · Edited by you
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {isRefining && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-3 text-[13px] text-[#5C5951] dark:text-[#A39E93]"
                >
                  <SparkleMark size="sm" spin />
                  <span>Updating brief…</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Pinned Archival Paper Multi-Turn Follow-Up Composer */}
      <div className="shrink-0 bg-gradient-to-t from-[#FCFAF7] via-[#FCFAF7]/95 to-[#FCFAF7]/0 px-4 pb-4 pt-2 sm:px-6 dark:from-[#141312] dark:via-[#141312]/95 dark:to-[#141312]/0">
        <div
          className={`mx-auto w-full ${
            artifactOpen ? "max-w-2xl" : "max-w-[740px]"
          }`}
        >
          <div className="editorial-composer flex items-end gap-2 rounded-[24px] border border-[#EAE4D9] bg-[#FFFFFF] py-2 pl-5 pr-2.5 dark:border-[#2F2C27] dark:bg-[#1B1A18]">
            <label htmlFor="follow-up-request-composer" className="sr-only">
              Answer a gap or paste client follow-up reply
            </label>
            <textarea
              id="follow-up-request-composer"
              rows={1}
              value={composerText}
              onChange={(e) => onComposerChange(e.target.value)}
              onKeyDown={handleComposerKeyDown}
              placeholder="Answer a gap or paste client's reply…"
              className={`font-editorial studio-scroll max-h-32 min-h-[36px] flex-1 resize-none bg-transparent py-1.5 text-[15.5px] leading-snug text-[#181715] placeholder:truncate placeholder:text-[#5C5951]/75 focus:outline-none dark:text-[#F5F2EB] dark:placeholder:text-[#A39E93]/75 ${
                composerText.includes("\n") || composerText.length > 60
                  ? "overflow-y-auto"
                  : "overflow-y-hidden"
              }`}
            />
            <motion.button
              type="button"
              aria-label="Send follow-up"
              disabled={!composerText.trim() || isAnalyzing || isRefining}
              whileTap={{ scale: composerText.trim() ? 0.94 : 1 }}
              onClick={onSubmitFollowUp}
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
