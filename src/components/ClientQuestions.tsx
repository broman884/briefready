import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { formatClientReply } from "../engine/exporters";
import { copyTextSafely } from "../utils/clipboard";
import type { BriefReadyReport, ReplyTone } from "../types/brief";

export interface ClientQuestionsProps {
  report: BriefReadyReport;
  highlightedQuestionId: string | null;
  onToggleQuestion: (id: string) => void;
  onUpdateQuestion: (id: string, text: string) => void;
  onMoveQuestion: (id: string, direction: "up" | "down") => void;
  onAddQuestion: (text: string) => void;
  onDeleteQuestion: (id: string) => void;
}

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

function MorphCopyIcon({ copied }: { copied: boolean }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {copied ? (
        <motion.span
          key="check"
          initial={{ scale: 0.6, rotate: -18, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          exit={{ scale: 0.6, rotate: 18, opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 24 }}
          className="inline-flex"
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
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function AutoResizeQuestionTextarea({
  value,
  ariaLabel,
  onChange,
  onKeyDown,
}: {
  value: string;
  ariaLabel: string;
  onChange: (value: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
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
    el.style.height = `${Math.max(el.scrollHeight, 44)}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      className="w-full resize-none border-0 bg-transparent font-editorial text-[15.5px] leading-relaxed text-[#181715] focus:ring-0 focus:outline-none dark:text-[#F5F2EB]"
    />
  );
}

export function ClientQuestions({
  report,
  highlightedQuestionId,
  onToggleQuestion,
  onUpdateQuestion,
  onMoveQuestion,
  onAddQuestion,
  onDeleteQuestion,
}: ClientQuestionsProps) {
  const [tone, setTone] = useState<ReplyTone>("friendly");
  const [newQuestion, setNewQuestion] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setEditingId(null);
    setDraftText("");
    setNewQuestion("");
  }, [report.id]);

  const includedCount = report.clientQuestions.filter((q) => q.included).length;
  const replyText = formatClientReply(report, tone);

  const handleCopy = async () => {
    const ok = await copyTextSafely(replyText);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    onAddQuestion(newQuestion.trim());
    setNewQuestion("");
  };

  const startEdit = (id: string, current: string) => {
    setDraftText(current);
    setEditingId(id);
  };

  const commitEdit = (id: string, original: string) => {
    const next = draftText.trim();
    if (next && next !== original.trim()) {
      onUpdateQuestion(id, next);
    }
    setEditingId(null);
    setDraftText("");
  };

  const priorityBadge = (priority: "blocker" | "high" | "optional") => {
    if (priority === "blocker") {
      return (
        <span className="inline-flex shrink-0 items-center rounded-full bg-[#E11D48]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#BE123C] dark:bg-[#E11D48]/15 dark:text-[#FDA4AF]">
          Blocker
        </span>
      );
    }
    if (priority === "high") {
      return (
        <span className="inline-flex shrink-0 items-center rounded-full border border-dashed border-[#D97706]/70 bg-[#D97706]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#92400E] dark:text-[#FCD34D]">
          High
        </span>
      );
    }
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-[#F4F0E8] px-2.5 py-0.5 text-[10.5px] font-medium text-[#5C5951] dark:bg-[#23211E] dark:text-[#A39E93]">
        Optional
      </span>
    );
  };

  return (
    <article className="min-h-full min-w-0 bg-white px-5 py-6 sm:px-8 sm:py-9 dark:bg-[#1B1A18]">
      <div className="mx-auto max-w-[720px] min-w-0 space-y-9">
        {/* Editorial Header */}
        <header className="space-y-1.5 border-b border-[#EAE4D9] pb-5 dark:border-[#2F2C27]">
          <h2 className="font-editorial text-[26px] leading-[1.15] font-medium tracking-[-0.02em] text-[#181715] sm:text-[28px] dark:text-[#F5F2EB]">
            Client Questions
          </h2>
          <p className="text-[12.5px] text-[#5C5951] dark:text-[#A39E93]">
            <span className="font-mono font-medium text-[#181715] dark:text-[#F5F2EB]">
              {includedCount}
            </span>{" "}
            selected for your reply · click any question to edit inline
          </p>
        </header>

        {/* Interactive Question List — Zero Stacked Textareas at Rest */}
        <section aria-label="Prioritised questions list" className="space-y-3">
          {report.clientQuestions.length === 0 ? (
            <p className="py-4 text-[13.5px] text-[#5C5951] dark:text-[#A39E93]">
              No clarifying questions yet. Add one below if needed.
            </p>
          ) : (
            <ul className="divide-y divide-[#EAE4D9] border-t border-b border-[#EAE4D9] dark:divide-[#2F2C27] dark:border-[#2F2C27]">
              {report.clientQuestions.map((q, idx) => {
                const isHighlighted = highlightedQuestionId === q.id;
                const isEditing = editingId === q.id;

                return (
                  <motion.li
                    key={q.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.25,
                      delay: idx * 0.035,
                      ease: EDITORIAL_EASE,
                      layout: { type: "spring", stiffness: 420, damping: 34 },
                    }}
                    className={`group -mx-3 rounded-xl px-3 py-3.5 transition-colors ${
                      isHighlighted
                        ? "bg-[#D97706]/10 ring-1 ring-[#D97706] dark:bg-[#D97706]/15"
                        : isEditing
                          ? "bg-[#F4F0E8]/75 dark:bg-[#23211E]"
                          : "hover:bg-[#FCFAF7] dark:hover:bg-[#23211E]/75"
                    } ${!q.included && !isEditing ? "opacity-60" : ""}`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={q.included}
                        onChange={() => onToggleQuestion(q.id)}
                        aria-label={`Include question ${idx + 1} in client reply`}
                        className="mt-1 h-4 w-4 shrink-0 rounded accent-[#181715] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:accent-[#F5F2EB] dark:focus-visible:ring-[#F5F2EB]/30"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {priorityBadge(q.priority)}
                            {!isEditing && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#5C5951] opacity-0 transition-opacity group-hover:opacity-100 dark:text-[#A39E93]">
                                <Pencil className="h-3 w-3" aria-hidden="true" />
                                Edit
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-0.5 opacity-65 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                            <button
                              type="button"
                              disabled={idx === 0}
                              aria-label="Move question up"
                              onClick={() => onMoveQuestion(q.id, "up")}
                              className="rounded-full p-1 text-[#5C5951] transition-colors hover:bg-white hover:text-[#181715] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none disabled:opacity-30 dark:text-[#A39E93] dark:hover:bg-[#1B1A18] dark:hover:text-[#F5F2EB]"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                idx === report.clientQuestions.length - 1
                              }
                              aria-label="Move question down"
                              onClick={() => onMoveQuestion(q.id, "down")}
                              className="rounded-full p-1 text-[#5C5951] transition-colors hover:bg-white hover:text-[#181715] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none disabled:opacity-30 dark:text-[#A39E93] dark:hover:bg-[#1B1A18] dark:hover:text-[#F5F2EB]"
                            >
                              <ArrowDown
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              aria-label="Remove question"
                              onClick={() => onDeleteQuestion(q.id)}
                              className="rounded-full p-1 text-[#5C5951] transition-colors hover:bg-[#E11D48]/10 hover:text-[#BE123C] focus-visible:ring-2 focus-visible:ring-[#E11D48]/30 focus-visible:outline-none dark:text-[#A39E93] dark:hover:bg-[#E11D48]/15 dark:hover:text-[#FDA4AF]"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <AnimatePresence mode="wait" initial={false}>
                          {isEditing ? (
                            <motion.div
                              key="q-editing"
                              initial={{ opacity: 0, y: 2 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -2 }}
                              transition={{
                                duration: 0.14,
                                ease: EDITORIAL_EASE,
                              }}
                              onBlur={(e) => {
                                if (
                                  !e.currentTarget.contains(
                                    e.relatedTarget as Node | null
                                  )
                                ) {
                                  commitEdit(q.id, q.question);
                                }
                              }}
                              className="space-y-2"
                            >
                              <AutoResizeQuestionTextarea
                                value={draftText}
                                ariaLabel={`Question ${idx + 1} text`}
                                onChange={setDraftText}
                                onKeyDown={(e) => {
                                  if (
                                    e.key === "Escape" ||
                                    (e.key === "Enter" && !e.shiftKey)
                                  ) {
                                    e.preventDefault();
                                    commitEdit(q.id, q.question);
                                  }
                                }}
                              />
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => commitEdit(q.id, q.question)}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-3 py-1 text-[11.5px] font-medium text-[#FCFAF7] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:outline-none dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7]"
                                >
                                  <Check className="h-3 w-3" aria-hidden="true" />
                                  Done
                                </button>
                              </div>
                            </motion.div>
                          ) : (
                            <motion.div
                              key="q-reading"
                              role="button"
                              tabIndex={0}
                              initial={{ opacity: 0, y: 2 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -2 }}
                              transition={{
                                duration: 0.14,
                                ease: EDITORIAL_EASE,
                              }}
                              aria-label={`Edit question ${idx + 1}: ${q.question}`}
                              onClick={() => startEdit(q.id, q.question)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  startEdit(q.id, q.question);
                                }
                              }}
                              className="cursor-text rounded-md font-editorial text-[15.5px] leading-relaxed whitespace-pre-wrap text-[#181715] focus-visible:ring-2 focus-visible:ring-[#181715]/25 focus-visible:outline-none dark:text-[#F5F2EB] dark:focus-visible:ring-[#F5F2EB]/25"
                            >
                              {q.question}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}

          {/* Minimalist Pill Add Custom Question Form */}
          <form
            onSubmit={handleAdd}
            className="flex flex-wrap items-center gap-2 pt-2 sm:flex-nowrap"
          >
            <input
              type="text"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Add a custom question…"
              aria-label="Add a custom question"
              className="min-w-0 flex-1 rounded-full border border-[#EAE4D9] bg-[#FCFAF7] px-4 py-2 font-editorial text-[15px] text-[#181715] placeholder:font-editorial placeholder:text-[#5C5951] focus:border-[#181715]/40 focus:bg-white focus:outline-none dark:border-[#2F2C27] dark:bg-[#141312] dark:text-[#F5F2EB] dark:placeholder:text-[#A39E93] dark:focus:border-[#F5F2EB]/40 dark:focus:bg-[#23211E]"
            />
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="submit"
              disabled={!newQuestion.trim()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#181715] px-4 py-2 text-[12px] font-medium text-[#FCFAF7] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:outline-none disabled:opacity-35 dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add
            </motion.button>
          </form>
        </section>

        {/* Editorial Ink & Paper Reply Preview Card */}
        <section
          aria-label="Ready-to-send client reply preview"
          className="rounded-2xl border border-[#EAE4D9] bg-[#F4F0E8] p-5 dark:border-[#2F2C27] dark:bg-[#23211E]"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <MessageSquare
                className="h-4 w-4 text-[#181715] dark:text-[#F5F2EB]"
                aria-hidden="true"
              />
              <h3 className="text-[13px] font-semibold text-[#181715] dark:text-[#F5F2EB]">
                Ready-to-Send Reply
              </h3>
            </div>

            <div
              className="inline-flex rounded-full border border-[#EAE4D9] bg-white p-1 dark:border-[#2F2C27] dark:bg-[#141312]"
              role="group"
              aria-label="Reply tone"
            >
              {(["friendly", "direct", "formal"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tone === t}
                  onClick={() => setTone(t)}
                  className={`relative rounded-full px-3 py-1 text-[11.5px] font-medium capitalize transition-colors focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none ${
                    tone === t
                      ? "text-[#FCFAF7] dark:text-[#141312]"
                      : "text-[#5C5951] hover:text-[#181715] dark:text-[#A39E93] dark:hover:text-[#F5F2EB]"
                  }`}
                >
                  {tone === t && (
                    <motion.span
                      layoutId="reply-tone-pill"
                      transition={{
                        type: "spring",
                        stiffness: 460,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-full bg-[#181715] dark:bg-[#F5F2EB]"
                    />
                  )}
                  <span className="relative z-10">{t}</span>
                </button>
              ))}
            </div>
          </div>

          <pre className="studio-scroll max-h-72 overflow-y-auto rounded-xl border border-[#EAE4D9] bg-white p-4 font-sans text-[13.5px] leading-relaxed whitespace-pre-wrap text-[#181715] dark:border-[#2F2C27] dark:bg-[#141312] dark:text-[#F5F2EB]">
            {replyText}
          </pre>

          <div className="mt-4 flex items-center justify-end gap-2">
            <span className="sr-only" aria-live="polite">
              {copied ? "Client reply copied to clipboard" : ""}
            </span>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#181715] px-5 py-2.5 text-[12.5px] font-medium text-[#FCFAF7] shadow-[0_4px_20px_rgba(24,23,21,0.08)] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7] dark:focus-visible:ring-offset-[#23211E]"
            >
              <MorphCopyIcon copied={copied} />
              {copied ? "Copied!" : "Copy Client Reply"}
            </motion.button>
          </div>
        </section>
      </div>
    </article>
  );
}
