import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Cpu, Eye, EyeOff, FileCheck2, KeyRound, ShieldCheck, X } from "lucide-react";

interface LlmSettingsModalProps {
  isOpen: boolean;
  preferLlm: boolean;
  apiKey: string;
  onClose: () => void;
  onSave: (preferLlm: boolean, apiKey: string) => void;
}

export function LlmSettingsModal({
  isOpen,
  preferLlm,
  apiKey,
  onClose,
  onSave,
}: LlmSettingsModalProps) {
  const [draftPreferLlm, setDraftPreferLlm] = useState(preferLlm);
  const [draftKey, setDraftKey] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);

  const handleSave = () => {
    onSave(draftPreferLlm, draftKey.trim());
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="settings-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#181715]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="engine-settings-title"
          onClick={onClose}
        >
          <motion.div
            key="settings-panel"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-md rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF] p-6 shadow-2xl dark:border-[#2F2C27] dark:bg-[#1B1A18]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2
                  id="engine-settings-title"
                  className="font-editorial text-[21px] font-medium leading-tight text-[#181715] dark:text-[#F5F2EB]"
                >
                  Analysis Engine
                </h2>
                <p className="mt-1 text-[12.5px] text-[#5C5951] dark:text-[#A39E93]">
                  Runs 100% locally by default — an API key is optional.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                onClick={onClose}
                className="rounded-full p-1.5 text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5">
              <button
                type="button"
                onClick={() => setDraftPreferLlm(false)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  !draftPreferLlm
                    ? "border-[#181715] bg-[#F4F0E8]/75 dark:border-[#F5F2EB] dark:bg-[#23211E]"
                    : "border-[#EAE4D9] bg-[#FFFFFF] hover:bg-[#FCFAF7] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:hover:bg-[#23211E]/70"
                }`}
              >
                <Cpu
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[13px] font-semibold text-[#181715] dark:text-[#F5F2EB]">
                    Local Engine (Default · Offline)
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[#5C5951] dark:text-[#A39E93]">
                    Deterministic extraction + vague-term lexicon. Zero data
                    leaves your browser.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDraftPreferLlm(true)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  draftPreferLlm
                    ? "border-[#181715] bg-[#F4F0E8]/75 dark:border-[#F5F2EB] dark:bg-[#23211E]"
                    : "border-[#EAE4D9] bg-[#FFFFFF] hover:bg-[#FCFAF7] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:hover:bg-[#23211E]/70"
                }`}
              >
                <FileCheck2
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#181715] dark:text-[#F5F2EB]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-[13px] font-semibold text-[#181715] dark:text-[#F5F2EB]">
                    Gemini 2.5 Flash + Quote Verifier
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[#5C5951] dark:text-[#A39E93]">
                    Optional JSON extraction verified verbatim, with automatic
                    fallback to Local Engine on any error.
                  </p>
                </div>
              </button>
            </div>

            <AnimatePresence>
              {draftPreferLlm && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="mt-4 space-y-2">
                    <label
                      htmlFor="gemini-api-key"
                      className="flex items-center gap-1.5 text-[12px] font-medium text-[#181715] dark:text-[#F5F2EB]"
                    >
                      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                      Gemini API Key (session-only)
                    </label>
                    <div className="relative">
                      <input
                        id="gemini-api-key"
                        type={showKey ? "text" : "password"}
                        value={draftKey}
                        onChange={(e) => setDraftKey(e.target.value)}
                        placeholder="AIza..."
                        className="w-full rounded-xl border border-[#EAE4D9] bg-[#FCFAF7] px-3 py-2 pr-9 font-mono text-[12px] text-[#181715] placeholder:text-[#5C5951]/60 focus:border-[#181715] focus:outline-none dark:border-[#2F2C27] dark:bg-[#141312] dark:text-[#F5F2EB] dark:focus:border-[#F5F2EB]"
                      />
                      <button
                        type="button"
                        aria-label={showKey ? "Hide API key" : "Show API key"}
                        onClick={() => setShowKey((v) => !v)}
                        className="absolute inset-y-0 right-2 flex items-center text-[#5C5951] hover:text-[#181715] dark:text-[#A39E93] dark:hover:text-[#F5F2EB]"
                      >
                        {showKey ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p className="flex items-start gap-1.5 text-[11.5px] leading-snug text-[#5C5951] dark:text-[#A39E93]">
                      <ShieldCheck
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]"
                        aria-hidden="true"
                      />
                      <span>
                        Stored solely in{" "}
                        <code className="font-mono text-[10.5px]">
                          sessionStorage
                        </code>{" "}
                        for this tab. Keep <strong>PII Shield</strong> on to
                        sanitize emails, phones, URLs, and names first.
                      </span>
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-4 py-2 text-[12.5px] font-medium text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
              >
                Cancel
              </button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleSave}
                className="rounded-full bg-[#181715] px-5 py-2 text-[12.5px] font-medium text-[#FCFAF7] transition-opacity hover:opacity-90 dark:bg-[#F5F2EB] dark:text-[#141312]"
              >
                Save Mode
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
