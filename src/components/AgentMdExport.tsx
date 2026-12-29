import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Download, Shield, Terminal } from "lucide-react";
import { formatAgentMd } from "../engine/exporters";
import { copyTextSafely } from "../utils/clipboard";
import type { BriefReadyReport } from "../types/brief";

export interface AgentMdExportProps {
  report: BriefReadyReport;
  defaultMaskPii: boolean;
}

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
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function AgentMdExport({ report, defaultMaskPii }: AgentMdExportProps) {
  const [keepPiiMasked, setKeepPiiMasked] = useState(defaultMaskPii);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setKeepPiiMasked(defaultMaskPii);
  }, [defaultMaskPii]);

  const markdown = useMemo(
    () => formatAgentMd(report, { maskPii: keepPiiMasked }),
    [report, keepPiiMasked]
  );

  const lineCount = useMemo(() => markdown.split("\n").length, [markdown]);

  const handleCopy = async () => {
    const ok = await copyTextSafely(markdown);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "AGENT.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <article className="min-h-full min-w-0 bg-white px-5 py-6 sm:px-8 sm:py-9 dark:bg-[#1B1A18]">
      <div className="mx-auto max-w-[760px] min-w-0 space-y-6">
        {/* Editorial Ink & Paper Header */}
        <header className="space-y-4 border-b border-[#EAE4D9] pb-5 dark:border-[#2F2C27]">
          <div className="space-y-1.5">
            <h2 className="flex items-center gap-2 font-editorial text-[26px] leading-[1.15] font-medium tracking-[-0.02em] text-[#181715] sm:text-[28px] dark:text-[#F5F2EB]">
              <Terminal
                className="h-5 w-5 text-[#181715] dark:text-[#F5F2EB]"
                aria-hidden="true"
              />
              AGENT.md
            </h2>
            <p className="text-[12.5px] leading-relaxed text-[#5C5951] dark:text-[#A39E93]">
              Evidence-only brief for AI coding agents with a zero-assumption{" "}
              <span className="font-mono text-[11.5px] text-[#181715] dark:text-[#F5F2EB]">
                Execution Gate
              </span>{" "}
              — unconfirmed items stay quarantined under{" "}
              <span className="font-mono text-[11.5px] text-[#181715] dark:text-[#F5F2EB]">
                DO NOT ASSUME
              </span>
              .
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-medium text-[#181715] dark:text-[#F5F2EB]">
              <input
                type="checkbox"
                checked={keepPiiMasked}
                onChange={(e) => setKeepPiiMasked(e.target.checked)}
                className="h-4 w-4 rounded accent-[#181715] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:accent-[#F5F2EB]"
              />
              <Shield
                className="h-3.5 w-3.5 text-[#047857] dark:text-[#6EE7B7]"
                aria-hidden="true"
              />
              Keep PII masked
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <span className="sr-only" aria-live="polite">
                {copied ? "AGENT.md copied to clipboard" : ""}
              </span>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EAE4D9] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#181715] transition-colors hover:bg-[#F4F0E8] focus-visible:ring-2 focus-visible:ring-[#181715]/30 focus-visible:outline-none dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#F5F2EB] dark:hover:bg-[#23211E]"
              >
                <MorphCopyIcon copied={copied} />
                {copied ? "Copied!" : "Copy AGENT.md"}
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#181715] px-4 py-1.5 text-[12px] font-medium text-[#FCFAF7] transition-colors hover:bg-[#2e2c28] focus-visible:ring-2 focus-visible:ring-[#181715]/40 focus-visible:ring-offset-2 focus-visible:outline-none dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#e7e2d7] dark:focus-visible:ring-offset-[#1B1A18]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download AGENT.md
              </motion.button>
            </div>
          </div>
        </header>

        {/* Editorial Code-Sheet Bar over Crisp #141312 Monospace Pane */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          aria-label="AGENT.md markdown preview"
          className="overflow-hidden rounded-2xl border border-[#EAE4D9] shadow-[0_4px_20px_rgba(24,23,21,0.06)] dark:border-[#2F2C27]"
        >
          <div className="flex items-center justify-between border-b border-[#EAE4D9] bg-[#F4F0E8] px-4 py-2.5 font-mono text-[11px] text-[#5C5951] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#A39E93]">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#181715] dark:text-[#F5F2EB]">
                AGENT.md
              </span>
              <span aria-hidden="true">·</span>
              <span>{lineCount} lines</span>
            </div>
            {keepPiiMasked && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#047857] dark:bg-[#10B981]/15 dark:text-[#6EE7B7]">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#10B981]"
                  aria-hidden="true"
                />
                PII Masked
              </span>
            )}
          </div>
          <pre className="studio-scroll overflow-x-auto bg-[#141312] p-5 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap break-words text-[#F5F2EB]">
            {markdown}
          </pre>
        </motion.section>
      </div>
    </article>
  );
}
