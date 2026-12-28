import { motion } from "framer-motion";

interface SparkleMarkProps {
  size?: "sm" | "md";
  spin?: boolean;
}

/**
 * Bespoke BriefReady architectural emblem: warm ink squircle housing a
 * quote-bracket verification check and botanical emerald proof dot.
 * Export name retained for compatibility across workspace imports.
 */
export function SparkleMark({ size = "md", spin = false }: SparkleMarkProps) {
  const dim = size === "sm" ? "h-6 w-6 rounded-[7px]" : "h-8 w-8 rounded-[9px]";
  const svgDim = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <motion.div
      whileHover={{ scale: 1.04 }}
      animate={spin ? { scale: [1, 1.06, 1] } : { scale: 1 }}
      transition={
        spin
          ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" }
          : { type: "spring", stiffness: 380, damping: 24 }
      }
      className={`relative flex ${dim} shrink-0 items-center justify-center bg-[#181715] text-[#FCFAF7] shadow-[0_1px_2px_rgba(24,23,21,0.16)] dark:bg-[#F5F2EB] dark:text-[#141312]`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={svgDim}
      >
        <path d="M8.5 6.5H6.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h2" />
        <path d="M15.5 6.5h2a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-2" />
        <motion.path
          d="M9.2 12.2l2 2.1 3.7-4.2"
          animate={spin ? { pathLength: [0.4, 1, 0.4] } : { pathLength: 1 }}
          transition={
            spin
              ? { duration: 1.0, repeat: Infinity, ease: "easeInOut" }
              : { duration: 0.25 }
          }
        />
      </svg>

      <motion.span
        aria-hidden="true"
        animate={
          spin ? { opacity: [0.5, 1, 0.5], scale: [0.85, 1.15, 0.85] } : undefined
        }
        transition={
          spin
            ? { duration: 0.9, repeat: Infinity, ease: "easeInOut" }
            : undefined
        }
        className={`absolute -right-0.5 -top-0.5 rounded-full bg-[#10B981] ring-2 ring-[#FCFAF7] dark:ring-[#141312] ${
          size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5"
        }`}
      />
    </motion.div>
  );
}
