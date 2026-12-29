import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Cpu,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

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
  const [showAdvancedKey, setShowAdvancedKey] = useState(Boolean(apiKey));

  useEffect(() => {
    if (isOpen) {
      setDraftPreferLlm(preferLlm);
      setDraftKey(apiKey);
      setShowAdvancedKey(Boolean(apiKey));
    }
  }, [isOpen, preferLlm, apiKey]);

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="engine-settings-title"
          onClick={onClose}
        >
          <motion.div
            key="settings-panel"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF] p-6 shadow-[0_20px_50px_rgba(24,23,21,0.12)] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2
                  id="engine-settings-title"
                  className="font-editorial text-xl font-medium tracking-tight text-[#181715] dark:text-[#F5F2EB]"
                >
                  Analysis Engine
                </h2>
                <p className="mt-0.5 text-xs text-[#5C5951] dark:text-[#A39E93]">
                  Gemini (gemini-3.5-flash-lite) via Firebase AI Logic runs by default — toggle Local Mode anytime.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close settings"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#5C5951] transition-colors hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => setDraftPreferLlm(true)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  draftPreferLlm
                    ? "border-[#181715] bg-[#F4F0E8]/75 dark:border-[#F5F2EB] dark:bg-[#23211E]"
                    : "border-[#EAE4D9] bg-[#FCFAF7] hover:bg-[#F4F0E8]/45 dark:border-[#2F2C27] dark:bg-[#141312] dark:hover:bg-[#23211E]/70"
                }`}
              >
                <Sparkles
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-[#181715] dark:text-[#F5F2EB]">
                    Gemini AI · Firebase AI Logic (Default)
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#5C5951] dark:text-[#A39E93]">
                    Zero API key required. Every returned claim passes the
                    programmatic Quote Verifier before entering Confirmed — auto-falls
                    back to Local Mode if offline.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDraftPreferLlm(false)}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  !draftPreferLlm
                    ? "border-[#181715] bg-[#F4F0E8]/75 dark:border-[#F5F2EB] dark:bg-[#23211E]"
                    : "border-[#EAE4D9] bg-[#FCFAF7] hover:bg-[#F4F0E8]/45 dark:border-[#2F2C27] dark:bg-[#141312] dark:hover:bg-[#23211E]/70"
                }`}
              >
                <Cpu
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#5C5951] dark:text-[#A39E93]"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-xs font-semibold text-[#181715] dark:text-[#F5F2EB]">
                    100% Local Offline Mode
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#5C5951] dark:text-[#A39E93]">
                    Deterministic browser-only extraction and vague-term lexicon.
                    Zero network requests; client text never leaves your device.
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
                  <div className="mt-4 border-t border-[#EAE4D9] pt-3 dark:border-[#2F2C27]">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedKey((v) => !v)}
                      className="flex w-full items-center justify-between text-left text-[11.5px] font-medium text-[#5C5951] hover:text-[#181715] dark:text-[#A39E93] dark:hover:text-[#F5F2EB]"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        Use your own Gemini API key (optional)
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 transition-transform ${
                          showAdvancedKey ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <AnimatePresence>
                      {showAdvancedKey && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-2.5 space-y-2">
                            <div className="relative">
                              <input
                                id="gemini-api-key"
                                type={showKey ? "text" : "password"}
                                value={draftKey}
                                onChange={(e) => setDraftKey(e.target.value)}
                                placeholder="Leave blank to use Firebase AI Logic"
                                className="w-full rounded-lg border border-[#EAE4D9] bg-[#FCFAF7] px-3 py-2 pr-9 font-mono text-xs text-[#181715] placeholder:font-sans placeholder:text-[#5C5951]/60 focus:border-[#181715] focus:outline-none dark:border-[#2F2C27] dark:bg-[#141312] dark:text-[#F5F2EB] dark:focus:border-[#F5F2EB]"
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
                            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#5C5951] dark:text-[#A39E93]">
                              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" aria-hidden="true" />
                              Stored solely in <code>sessionStorage</code> for this tab.
                              Enable <strong>PII Shield</strong> to sanitize emails,
                              phones, URLs, and names locally before inference.
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#EAE4D9] bg-[#FCFAF7] px-4 py-2 text-xs font-medium text-[#181715] transition-colors hover:bg-[#F4F0E8] dark:border-[#2F2C27] dark:bg-[#141312] dark:text-[#F5F2EB] dark:hover:bg-[#23211E]"
              >
                Cancel
              </button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleSave}
                className="rounded-lg bg-[#181715] px-5 py-2 text-xs font-medium text-[#FCFAF7] transition-opacity hover:opacity-90 dark:bg-[#F5F2EB] dark:text-[#141312]"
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
