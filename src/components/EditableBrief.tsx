import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileCode2,
  GitFork,
  Pencil,
  PencilLine,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  computeReadiness,
  formatMarkdownBrief,
  formatPlainTextBrief,
} from "../engine/exporters";
import {
  buildMermaidGraph,
  buildStandaloneSvg,
} from "../engine/graphExporter";
import { copyTextSafely } from "../utils/clipboard";
import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefReadyReport,
  type DeliverableItem,
  type PillarId,
} from "../types/brief";

export interface EditableBriefProps {
  report: BriefReadyReport;
  darkMode?: boolean;
  onUpdateField: (pillar: PillarId, value: string) => void;
  onRevertField: (pillar: PillarId) => void;
  onToggleDeliverable: (id: string) => void;
  onUpdateDeliverableText: (id: string, text: string) => void;
  onAddDeliverable: (text: string) => void;
  onDeleteDeliverable: (id: string) => void;
  onJumpToQuestions: () => void;
  onJumpToGraph: () => void;
}

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

function MorphCopyIcon({
  copied,
  defaultIcon,
}: {
  copied: boolean;
  defaultIcon: React.ReactNode;
}) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {copied ? (
        <motion.span
          key="check"
          initial={{ scale: 0.6, rotate: -18, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={{ scale: 0.6, rotate: 18, opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 24 }}
          className="inline-flex text-[#047857] dark:text-[#6EE7B7]"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        </motion.span>
      ) : (
        <motion.span
          key="copy"
          initial={{ scale: 0.75, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.75, opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="inline-flex"
        >
          {defaultIcon}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function AutoResizeTextarea({
  id,
  value,
  placeholder,
  onChange,
  onKeyDown,
  ariaLabel,
  className,
}: {
  id: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  ariaLabel: string;
  className: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 58)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      id={id}
      rows={2}
      value={value}
      placeholder={placeholder}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      className={className}
    />
  );
}

function InlineDeliverableRow({
  item,
  onToggle,
  onUpdateText,
  onDelete,
  renderProvenance,
}: {
  item: DeliverableItem;
  onToggle: () => void;
  onUpdateText: (text: string) => void;
  onDelete: () => void;
  renderProvenance: (prov: string) => React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const startEdit = () => {
    setDraft(item.text);
    setEditing(true);
  };

  const commit = () => {
    const next = draft.trim();
    if (next && next !== item.text.trim()) {
      onUpdateText(next);
    }
    setEditing(false);
  };

  return (
    <li className="group flex min-w-0 items-center gap-2.5 border-b border-[#EAE4D9] py-2.5 last:border-b-0 dark:border-[#2F2C27]">
      <input
        type="checkbox"
        checked={item.done}
        onChange={onToggle}
        aria-label={`Mark ${item.text} done`}
        className="h-4 w-4 shrink-0 rounded accent-[#181715] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:accent-[#F5F2EB] dark:focus-visible:ring-[#F5F2EB]/30"
      />

      <div className="min-w-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.div
              key="del-edit"
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ duration: 0.14 }}
            >
              <input
                ref={inputRef}
                type="text"
                value={draft}
                aria-label={`Edit deliverable text for ${item.text}`}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === "Escape") {
                    e.preventDefault();
                    commit();
                  }
                }}
                className="w-full min-w-0 rounded-lg bg-[#F4F0E8] px-2.5 py-1 font-editorial text-[15px] leading-snug text-[#181715] focus:ring-0 focus:outline-none dark:bg-[#23211E] dark:text-[#F5F2EB]"
              />
            </motion.div>
          ) : (
            <motion.button
              key="del-read"
              type="button"
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ duration: 0.14 }}
              onClick={startEdit}
              aria-label={`Edit deliverable: ${item.text}`}
              className={`w-full min-w-0 rounded-md px-1 py-0.5 text-left font-editorial text-[15px] leading-snug transition-colors hover:bg-[#FCFAF7] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:hover:bg-[#23211E] dark:focus-visible:ring-[#F5F2EB]/30 ${
                item.done
                  ? "text-[#5C5951] line-through dark:text-[#A39E93]"
                  : "text-[#181715] dark:text-[#F5F2EB]"
              }`}
            >
              <span className="break-words">{item.text}</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {renderProvenance(item.provenance)}
        <button
          type="button"
          aria-label={`Delete ${item.text}`}
          onClick={onDelete}
          className="rounded-full p-1 text-[#5C5951] opacity-0 transition-all group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-[#E11D48]/10 hover:text-[#BE123C] focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[#E11D48]/30 focus-visible:outline-none dark:text-[#A39E93] dark:hover:bg-[#E11D48]/15 dark:hover:text-[#FDA4AF]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export function EditableBrief({
  report,
  darkMode = false,
  onUpdateField,
  onRevertField,
  onToggleDeliverable,
  onUpdateDeliverableText,
  onAddDeliverable,
  onDeleteDeliverable,
  onJumpToQuestions,
  onJumpToGraph,
}: EditableBriefProps) {
  const [editingPillar, setEditingPillar] = useState<PillarId | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [newDeliverable, setNewDeliverable] = useState("");
  const [copiedType, setCopiedType] = useState<
    "text" | "md" | "mermaid" | null
  >(null);
  const skipBlurRef = useRef(false);

  useEffect(() => {
    setEditingPillar(null);
    setDraftValue("");
    setNewDeliverable("");
  }, [report.id]);

  const readiness = computeReadiness(report);
  const confirmedDel = report.deliverablesChecklist.filter((d) => d.confirmed);
  const pendingDel = report.deliverablesChecklist.filter((d) => !d.confirmed);

  const fileSlug =
    report.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "brief";

  const copyContent = async (kind: "text" | "md" | "mermaid") => {
    const content =
      kind === "text"
        ? formatPlainTextBrief(report)
        : kind === "md"
          ? formatMarkdownBrief(report)
          : buildMermaidGraph(report);
    const ok = await copyTextSafely(content);
    if (ok) {
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleDownloadMd = () => {
    const content = formatMarkdownBrief(report);
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileSlug}-brief.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSvg = () => {
    const svg = buildStandaloneSvg(report, darkMode);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileSlug}-execution-graph.svg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleAddDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeliverable.trim()) return;
    onAddDeliverable(newDeliverable.trim());
    setNewDeliverable("");
  };

  const startEditing = (pillar: PillarId) => {
    const currentValue = report.briefFields[pillar].value;
    const isMissing = currentValue.trim().toLowerCase() === "to be confirmed";
    skipBlurRef.current = false;
    setDraftValue(isMissing ? "" : currentValue);
    setEditingPillar(pillar);
  };

  const commitPillarEdit = (pillar: PillarId) => {
    const currentValue = report.briefFields[pillar].value;
    const isMissing = currentValue.trim().toLowerCase() === "to be confirmed";
    const nextTrimmed = draftValue.trim();

    if (isMissing) {
      if (
        nextTrimmed.length > 0 &&
        nextTrimmed.toLowerCase() !== "to be confirmed"
      ) {
        onUpdateField(pillar, nextTrimmed);
      }
    } else if (nextTrimmed !== currentValue.trim()) {
      onUpdateField(
        pillar,
        nextTrimmed.length > 0 ? nextTrimmed : "To be confirmed"
      );
    }

    setEditingPillar(null);
    setDraftValue("");
  };

  const handleRevert = (pillar: PillarId) => {
    skipBlurRef.current = true;
    onRevertField(pillar);
    setEditingPillar(null);
    setDraftValue("");
  };

  const renderProvenanceBadge = (prov: string) => {
    if (prov === "client-quoted") {
      return (
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#10B981]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#047857] dark:bg-[#10B981]/15 dark:text-[#6EE7B7]">
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
            aria-hidden="true"
          />
          Client-quoted
        </span>
      );
    }
    if (prov === "user-edited") {
      return (
        <motion.span
          key="user-edited"
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 460, damping: 22 }}
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#4F46E5]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#4338CA] dark:bg-[#4F46E5]/20 dark:text-[#C7D2FE]"
        >
          <PencilLine className="h-2.5 w-2.5" aria-hidden="true" />
          Edited by you
        </motion.span>
      );
    }
    if (prov === "unverified-ai") {
      return (
        <span className="inline-flex shrink-0 items-center rounded-full bg-[#E11D48]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#BE123C] dark:bg-[#E11D48]/15 dark:text-[#FDA4AF]">
          Unverified AI
        </span>
      );
    }
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[#E11D48]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#BE123C] dark:bg-[#E11D48]/15 dark:text-[#FDA4AF]">
        Missing
      </span>
    );
  };

  return (
    <article className="min-h-full min-w-0 bg-white px-5 py-6 sm:px-8 sm:py-9 dark:bg-[#1B1A18]">
      <div className="mx-auto max-w-[720px] min-w-0 space-y-9">
        {/* Editorial Document Header */}
        <header className="flex flex-col gap-3.5 border-b border-[#EAE4D9] pb-6 sm:flex-row sm:items-start sm:justify-between sm:gap-4 dark:border-[#2F2C27]">
          <div className="min-w-0 space-y-1.5 sm:flex-1">
            <h2 className="font-editorial text-[26px] leading-[1.15] font-medium tracking-[-0.02em] text-[#181715] sm:text-[28px] dark:text-[#F5F2EB]">
              {report.title}
            </h2>
            <p className="text-[12.5px] leading-relaxed text-[#5C5951] dark:text-[#A39E93]">
              <span className="font-mono font-medium text-[#181715] dark:text-[#F5F2EB]">
                {readiness.confirmedCount}/7
              </span>{" "}
              client-confirmed
              {readiness.userEditedCount > 0 && (
                <>
                  {" "}
                  ·{" "}
                  <span className="font-medium text-[#4338CA] dark:text-[#C7D2FE]">
                    {readiness.userEditedCount} edited
                  </span>
                </>
              )}{" "}
              · unresolved locked to{" "}
              <span className="font-mono text-[11.5px] text-[#BE123C] dark:text-[#FDA4AF]">
                To be confirmed
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => copyContent("text")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE4D9] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#181715] transition-colors hover:bg-[#F4F0E8] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:bg-[#23211E] dark:focus-visible:ring-[#F5F2EB]/30"
            >
              <MorphCopyIcon
                copied={copiedType === "text"}
                defaultIcon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              />
              {copiedType === "text" ? "Copied" : "Copy"}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => copyContent("md")}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE4D9] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#181715] transition-colors hover:bg-[#F4F0E8] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:bg-[#23211E] dark:focus-visible:ring-[#F5F2EB]/30"
            >
              <MorphCopyIcon
                copied={copiedType === "md"}
                defaultIcon={
                  <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                }
              />
              {copiedType === "md" ? "Copied" : "Markdown"}
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleDownloadMd}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#181715] px-3.5 py-1.5 text-[11.5px] font-medium text-[#FCFAF7] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7] dark:focus-visible:ring-[#F5F2EB]/40 dark:focus-visible:ring-offset-[#1B1A18]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              .md
            </motion.button>
          </div>

          <span className="sr-only" aria-live="polite">
            {copiedType ? `Copied ${copiedType} to clipboard` : ""}
          </span>
        </header>

        {/* 7 Core Pillars — Zero-Form Click-to-Edit Document Rows */}
        <section aria-labelledby="core-pillars-heading">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3
              id="core-pillars-heading"
              className="text-[11px] font-semibold tracking-[0.08em] text-[#5C5951] uppercase dark:text-[#A39E93]"
            >
              Core Brief · 7 Pillars
            </h3>
            <span className="text-[11px] text-[#5C5951] dark:text-[#A39E93]">
              Click any section to edit
            </span>
          </div>

          <ul className="divide-y divide-[#EAE4D9] border-t border-b border-[#EAE4D9] dark:divide-[#2F2C27] dark:border-[#2F2C27]">
            {PILLAR_ORDER.map((pillar, idx) => {
              const meta = PILLAR_META[pillar];
              const field = report.briefFields[pillar];
              const isMissing =
                field.value.trim().toLowerCase() === "to be confirmed";
              const isEditing = editingPillar === pillar;
              const quotedItems = report.items.filter(
                (i) =>
                  i.pillar === pillar &&
                  i.status === "confirmed" &&
                  i.provenance === "client-quoted" &&
                  i.quote
              );

              return (
                <motion.li
                  key={pillar}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.26,
                    delay: idx * 0.03,
                    ease: EDITORIAL_EASE,
                  }}
                  className="py-1"
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {isEditing ? (
                      <motion.div
                        key="editing"
                        initial={{ opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -3 }}
                        transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
                        onBlur={(e) => {
                          if (skipBlurRef.current) {
                            skipBlurRef.current = false;
                            return;
                          }
                          if (
                            !e.currentTarget.contains(
                              e.relatedTarget as Node | null
                            )
                          ) {
                            commitPillarEdit(pillar);
                          }
                        }}
                        className="-mx-3 rounded-xl bg-[#F4F0E8]/75 px-3 py-3.5 dark:bg-[#23211E]"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor={`brief-editor-${pillar}`}
                            className="text-[11.5px] font-medium text-[#5C5951] dark:text-[#A39E93]"
                          >
                            {meta.label}
                          </label>
                          {renderProvenanceBadge(field.provenance)}
                        </div>

                        <AutoResizeTextarea
                          id={`brief-editor-${pillar}`}
                          value={draftValue}
                          placeholder="To be confirmed — enter client-confirmed detail…"
                          ariaLabel={`Edit ${meta.label}`}
                          onChange={setDraftValue}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              commitPillarEdit(pillar);
                            }
                          }}
                          className="w-full resize-none border-0 bg-transparent font-editorial text-[15.5px] leading-relaxed text-[#181715] placeholder:text-[#5C5951]/70 focus:ring-0 focus:outline-none dark:text-[#F5F2EB] dark:placeholder:text-[#A39E93]/70"
                        />

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[#5C5951] dark:text-[#A39E93]">
                            Saving stamps{" "}
                            <span className="font-medium text-[#4338CA] dark:text-[#C7D2FE]">
                              Edited by you
                            </span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            {field.provenance === "user-edited" && (
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => handleRevert(pillar)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#EAE4D9] bg-white px-3 py-1 text-[11.5px] font-medium text-[#5C5951] transition-colors hover:bg-[#FCFAF7] hover:text-[#181715] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#A39E93] dark:hover:text-[#F5F2EB]"
                              >
                                <RotateCcw
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Revert
                              </button>
                            )}
                            <button
                              type="button"
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => commitPillarEdit(pillar)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-3.5 py-1 text-[11.5px] font-medium text-[#FCFAF7] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:outline-none dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7]"
                            >
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Done
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="reading"
                        role="button"
                        tabIndex={0}
                        initial={{ opacity: 0, y: 3 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -3 }}
                        transition={{ duration: 0.16, ease: EDITORIAL_EASE }}
                        aria-label={
                          isMissing
                            ? `${meta.label}: To be confirmed. Click to fill.`
                            : `Edit ${meta.label}`
                        }
                        onClick={() => startEditing(pillar)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            startEditing(pillar);
                          }
                        }}
                        className="group -mx-3 cursor-text rounded-xl px-3 py-4 transition-colors hover:bg-[#FCFAF7] focus-visible:bg-[#FCFAF7] focus-visible:ring-2 focus-visible:ring-[#181715]/25 focus-visible:outline-none dark:hover:bg-[#23211E]/75 dark:focus-visible:bg-[#23211E]/75 dark:focus-visible:ring-[#F5F2EB]/25"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11.5px] font-medium text-[#5C5951] dark:text-[#A39E93]">
                              {meta.label}
                            </span>
                            {renderProvenanceBadge(field.provenance)}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C5951] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 dark:text-[#A39E93]">
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            Edit
                          </span>
                        </div>

                        {isMissing ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E11D48]/10 px-3 py-1 text-[12.5px] font-medium text-[#BE123C] transition-colors group-hover:bg-[#E11D48]/15 dark:bg-[#E11D48]/15 dark:text-[#FDA4AF] dark:group-hover:bg-[#E11D48]/22">
                            To be confirmed · Click to fill
                          </span>
                        ) : (
                          <p className="font-editorial text-[15.5px] leading-relaxed whitespace-pre-wrap text-[#181715] dark:text-[#F5F2EB]">
                            {field.value}
                          </p>
                        )}

                        {quotedItems.length > 0 &&
                          field.provenance !== "user-edited" && (
                            <div className="mt-2.5 flex flex-col gap-1.5">
                              {quotedItems.map((qi) => (
                                <span
                                  key={qi.id}
                                  className="inline-block max-w-full rounded-r-md border-l-2 border-[#10B981] bg-[#F4F0E8] px-2.5 py-1.5 font-mono text-[12px] leading-snug text-[#181715] dark:bg-[#23211E] dark:text-[#F5F2EB]"
                                >
                                  <span className="text-[#5C5951] dark:text-[#A39E93]">
                                    Quoted:{" "}
                                  </span>
                                  &ldquo;{qi.quote}&rdquo;
                                </span>
                              ))}
                            </div>
                          )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              );
            })}
          </ul>
        </section>

        {/* Clean Borderless Deliverables Checklist */}
        <section aria-labelledby="deliverables-heading" className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3
              id="deliverables-heading"
              className="text-[11px] font-semibold tracking-[0.08em] text-[#5C5951] uppercase dark:text-[#A39E93]"
            >
              Deliverables Checklist
            </h3>
            <span className="font-mono text-[11.5px] text-[#5C5951] dark:text-[#A39E93]">
              {confirmedDel.length} confirmed · {pendingDel.length} pending
            </span>
          </div>

          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#047857] dark:text-[#6EE7B7]">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                aria-hidden="true"
              />
              Confirmed · Client-Quoted ({confirmedDel.length})
            </p>
            {confirmedDel.length === 0 ? (
              <p className="py-2 text-[13px] text-[#5C5951] dark:text-[#A39E93]">
                No deliverables confirmed verbatim yet.
              </p>
            ) : (
              <ul>
                {confirmedDel.map((d) => (
                  <InlineDeliverableRow
                    key={d.id}
                    item={d}
                    onToggle={() => onToggleDeliverable(d.id)}
                    onUpdateText={(text) => onUpdateDeliverableText(d.id, text)}
                    onDelete={() => onDeleteDeliverable(d.id)}
                    renderProvenance={renderProvenanceBadge}
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <p className="text-[12px] font-medium text-[#5C5951] dark:text-[#A39E93]">
              Pending Confirmation / Added ({pendingDel.length})
            </p>
            {pendingDel.length > 0 && (
              <ul>
                {pendingDel.map((d) => (
                  <InlineDeliverableRow
                    key={d.id}
                    item={d}
                    onToggle={() => onToggleDeliverable(d.id)}
                    onUpdateText={(text) => onUpdateDeliverableText(d.id, text)}
                    onDelete={() => onDeleteDeliverable(d.id)}
                    renderProvenance={renderProvenanceBadge}
                  />
                ))}
              </ul>
            )}

            <form
              onSubmit={handleAddDeliverable}
              className="flex flex-wrap items-center gap-2 pt-2 sm:flex-nowrap"
            >
              <input
                type="text"
                value={newDeliverable}
                onChange={(e) => setNewDeliverable(e.target.value)}
                placeholder="Add a deliverable…"
                aria-label="New deliverable"
                className="min-w-0 flex-1 rounded-full border border-[#EAE4D9] bg-[#FCFAF7] px-4 py-2 font-editorial text-[15px] text-[#181715] placeholder:font-editorial placeholder:text-[#5C5951] focus:border-[#181715]/40 focus:bg-white focus:outline-none dark:border-[#2F2C27] dark:bg-[#141312] dark:text-[#F5F2EB] dark:placeholder:text-[#A39E93] dark:focus:border-[#F5F2EB]/40 dark:focus:bg-[#23211E]"
              />
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="submit"
                disabled={!newDeliverable.trim()}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#181715] px-4 py-2 text-[12px] font-medium text-[#FCFAF7] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:outline-none disabled:opacity-35 dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add
              </motion.button>
            </form>
          </div>
        </section>

        {/* Compact Execution Graph Preview Strip */}
        <section className="flex flex-col items-start gap-3 rounded-2xl border border-[#EAE4D9] bg-[#F4F0E8] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-[#2F2C27] dark:bg-[#23211E]">
          <div className="flex items-center gap-3">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#181715] text-[#FCFAF7] dark:bg-[#F5F2EB] dark:text-[#141312]">
              <GitFork className="h-4 w-4" aria-hidden="true" />
              <span
                className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[#10B981] ring-2 ring-[#F4F0E8] dark:ring-[#23211E]"
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-[#181715] dark:text-[#F5F2EB]">
                Execution Graph
              </p>
              <p className="text-[11.5px] text-[#5C5951] dark:text-[#A39E93]">
                Visual scope map ready to share
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="rounded-full border border-[#EAE4D9] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#181715] transition-colors hover:bg-[#FCFAF7] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:bg-[#141312]"
            >
              SVG
            </button>
            <button
              type="button"
              onClick={() => copyContent("mermaid")}
              className="inline-flex items-center gap-1 rounded-full border border-[#EAE4D9] bg-white px-3 py-1.5 text-[11.5px] font-medium text-[#181715] transition-colors hover:bg-[#FCFAF7] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:bg-[#141312]"
            >
              {copiedType === "mermaid" && (
                <MorphCopyIcon copied defaultIcon={null} />
              )}
              {copiedType === "mermaid" ? "Copied!" : "Mermaid"}
            </button>
            <button
              type="button"
              onClick={onJumpToGraph}
              className="group inline-flex items-center gap-1 rounded-full bg-[#181715] px-3.5 py-1.5 text-[11.5px] font-medium text-[#FCFAF7] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:outline-none dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7]"
            >
              Open Graph
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>

        {/* Next Step CTA */}
        <div className="flex justify-end pb-2">
          <motion.button
            whileHover={{ y: -1.5 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onJumpToQuestions}
            className="group inline-flex items-center gap-2 rounded-full bg-[#181715] px-5 py-2.5 text-[13px] font-medium text-[#FCFAF7] shadow-[0_4px_20px_rgba(24,23,21,0.08)] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7] dark:focus-visible:ring-offset-[#1B1A18]"
          >
            Next: Review &amp; Copy Client Questions
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </motion.button>
        </div>
      </div>
    </article>
  );
}
