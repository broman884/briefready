import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  HelpCircle,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  PencilLine,
} from "lucide-react";
import { computeReadiness } from "../engine/exporters";
import {
  buildMermaidGraph,
  buildStandaloneSvg,
} from "../engine/graphExporter";
import { copyTextSafely } from "../utils/clipboard";
import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefReadyReport,
  type ItemStatus,
  type PillarId,
  type Provenance,
  type ReviewItem,
} from "../types/brief";

export interface ScopeGraphViewProps {
  report: BriefReadyReport;
  darkMode?: boolean;
  selectedItemId: string | null;
  onSelectItem: (itemId: string) => void;
  onJumpToQuestions: (questionId?: string) => void;
  onJumpToBrief: () => void;
}

type StatusFilter = "all" | ItemStatus;

// Bleed padding inside foreignObject so shadows, hover lifts, and focus rings never clip.
// Kept strictly below ROW_GAP / 2 so neighboring foreignObjects never overlap.
const FO_PAD = 6;
const FO_PAD_ROOT = 14;

const COL_ROOT_X = 28;
const ROOT_W = 186;
const ROOT_H = 112;

const COL_PILLAR_X = 272;
const PILLAR_W = 192;
const PILLAR_H = 56;

const COL_LEAF_X = 522;
const LEAF_W = 248;
const LEAF_H = 46;

const ROW_GAP = 14;
const PILLAR_GAP = 22;
const TOP_PAD = 24;
const BOTTOM_PAD = 24;
const SVG_WIDTH = COL_LEAF_X + LEAF_W + 28;

const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;

function truncate(s: string, max: number): string {
  const clean = s.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function cubicPath(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

function formatProvenance(provenance: Provenance): string {
  switch (provenance) {
    case "client-quoted":
      return "Client-quoted";
    case "user-edited":
      return "Edited by you";
    case "unverified-ai":
      return "Unverified AI (blocked)";
    default:
      return "Missing";
  }
}

function statusHex(
  kind: "confirmed" | "user-edited" | "unclear" | "missing",
  darkMode: boolean
): string {
  switch (kind) {
    case "confirmed":
      return darkMode ? "#34D399" : "#10B981";
    case "user-edited":
      return darkMode ? "#818CF8" : "#4F46E5";
    case "unclear":
      return darkMode ? "#F59E0B" : "#D97706";
    default:
      return darkMode ? "#FB7185" : "#E11D48";
  }
}

export function ScopeGraphView({
  report,
  darkMode = false,
  selectedItemId,
  onSelectItem,
  onJumpToQuestions,
  onJumpToBrief,
}: ScopeGraphViewProps) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [fitToWidth, setFitToWidth] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 640 : true
  );
  const [hoveredLeafId, setHoveredLeafId] = useState<string | null>(null);
  const [hoveredPillar, setHoveredPillar] = useState<PillarId | null>(null);
  const [mermaidCopied, setMermaidCopied] = useState(false);
  const [pngStatus, setPngStatus] = useState<"idle" | "done" | "error">("idle");
  const [collapsed, setCollapsed] = useState<Record<PillarId, boolean>>({
    goal: false,
    deliverables: false,
    features: false,
    content_assets: false,
    timeline: false,
    budget_constraints: false,
    definition_of_done: false,
  });

  const mermaidTimerRef = useRef<number | null>(null);
  const pngTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mermaidTimerRef.current !== null) {
        window.clearTimeout(mermaidTimerRef.current);
      }
      if (pngTimerRef.current !== null) {
        window.clearTimeout(pngTimerRef.current);
      }
    };
  }, []);

  const readiness = useMemo(() => computeReadiness(report), [report]);

  const groupedByPillar = useMemo(() => {
    const map = {} as Record<PillarId, ReviewItem[]>;
    for (const p of PILLAR_ORDER) {
      const settledByUser = readiness.pillarStates[p] === "user-edited";
      map[p] = report.items.filter((i) => {
        if (i.pillar !== p) return false;
        if (i.status === "missing" && settledByUser && filter === "missing") {
          return false;
        }
        return filter === "all" || i.status === filter;
      });
    }
    return map;
  }, [report.items, filter, readiness.pillarStates]);

  const layout = useMemo(() => {
    let cursorY = TOP_PAD;
    let globalLeafIdx = 0;

    const pillarNodes: Array<{
      pillar: PillarId;
      pillarIdx: number;
      x: number;
      y: number;
      centerY: number;
      isCollapsed: boolean;
      allItems: ReviewItem[];
      visibleItems: ReviewItem[];
      leafNodes: Array<{
        item: ReviewItem;
        leafIdx: number;
        x: number;
        y: number;
        centerY: number;
      }>;
    }> = [];

    for (const pillar of PILLAR_ORDER) {
      const allItems = report.items.filter((i) => i.pillar === pillar);
      const visibleItems = groupedByPillar[pillar];
      if (filter !== "all" && visibleItems.length === 0) continue;

      const isCollapsed = collapsed[pillar];
      const shownLeaves = isCollapsed ? [] : visibleItems;
      const leavesBlockH =
        shownLeaves.length > 0
          ? shownLeaves.length * LEAF_H + (shownLeaves.length - 1) * ROW_GAP
          : PILLAR_H;
      const blockH = Math.max(PILLAR_H, leavesBlockH);
      const pillarY = cursorY + (blockH - PILLAR_H) / 2;

      const leafNodes: Array<{
        item: ReviewItem;
        leafIdx: number;
        x: number;
        y: number;
        centerY: number;
      }> = [];

      if (shownLeaves.length > 0) {
        const startLeafY = cursorY + (blockH - leavesBlockH) / 2;
        shownLeaves.forEach((item, idx) => {
          const ly = startLeafY + idx * (LEAF_H + ROW_GAP);
          leafNodes.push({
            item,
            leafIdx: globalLeafIdx,
            x: COL_LEAF_X,
            y: ly,
            centerY: ly + LEAF_H / 2,
          });
          globalLeafIdx += 1;
        });
      }

      pillarNodes.push({
        pillar,
        pillarIdx: pillarNodes.length,
        x: COL_PILLAR_X,
        y: pillarY,
        centerY: pillarY + PILLAR_H / 2,
        isCollapsed,
        allItems,
        visibleItems,
        leafNodes,
      });

      cursorY += blockH + PILLAR_GAP;
    }

    const totalHeight = Math.max(272, cursorY - PILLAR_GAP + BOTTOM_PAD);
    const rootY = Math.max(TOP_PAD, totalHeight / 2 - ROOT_H / 2);

    return {
      width: SVG_WIDTH,
      height: totalHeight,
      rootX: COL_ROOT_X,
      rootY,
      rootCenterY: rootY + ROOT_H / 2,
      pillarNodes,
    };
  }, [report.items, groupedByPillar, filter, collapsed]);

  const selectedItem = useMemo(() => {
    if (!selectedItemId) return null;
    return report.items.find((i) => i.id === selectedItemId) ?? null;
  }, [selectedItemId, report.items]);

  const hoveredLeafItem = useMemo(() => {
    if (!hoveredLeafId) return null;
    return report.items.find((i) => i.id === hoveredLeafId) ?? null;
  }, [hoveredLeafId, report.items]);

  const activeFocusItem = hoveredLeafItem ?? selectedItem;
  const activeFocusPillar = hoveredPillar ?? activeFocusItem?.pillar ?? null;
  const hasAnyFocus = hoveredLeafId !== null || hoveredPillar !== null || selectedItem !== null;

  const linkedQuestion = useMemo(() => {
    if (!selectedItem) return null;
    return (
      report.clientQuestions.find((q) => q.linkedItemId === selectedItem.id) ??
      null
    );
  }, [selectedItem, report.clientQuestions]);

  const togglePillar = (pillar: PillarId) => {
    setCollapsed((prev) => ({ ...prev, [pillar]: !prev[pillar] }));
  };

  const setAllCollapsed = (value: boolean) => {
    const next = {} as Record<PillarId, boolean>;
    for (const p of PILLAR_ORDER) next[p] = value;
    setCollapsed(next);
  };

  const fileSlug =
    report.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "briefready-graph";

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

  const schedulePngReset = (delay: number) => {
    if (pngTimerRef.current !== null) {
      window.clearTimeout(pngTimerRef.current);
    }
    pngTimerRef.current = window.setTimeout(() => {
      setPngStatus("idle");
      pngTimerRef.current = null;
    }, delay);
  };

  const handleDownloadPng = () => {
    const svg = buildStandaloneSvg(report, darkMode);
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = 2;
        const w = img.naturalWidth || 876;
        const h = img.naturalHeight || 600;
        const canvas = document.createElement("canvas");
        canvas.width = w * scale;
        canvas.height = h * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          setPngStatus("error");
          schedulePngReset(2500);
          URL.revokeObjectURL(url);
          return;
        }
        ctx.scale(scale, scale);
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) {
            setPngStatus("error");
            schedulePngReset(2500);
            return;
          }
          const pngUrl = URL.createObjectURL(pngBlob);
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = `${fileSlug}-execution-graph.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(pngUrl);
          setPngStatus("done");
          schedulePngReset(2000);
        }, "image/png");
      } catch {
        URL.revokeObjectURL(url);
        setPngStatus("error");
        schedulePngReset(2500);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setPngStatus("error");
      schedulePngReset(2500);
    };
    img.src = url;
  };

  const handleCopyMermaid = async () => {
    const mermaid = buildMermaidGraph(report);
    const copied = await copyTextSafely(mermaid);
    if (copied) {
      setMermaidCopied(true);
      if (mermaidTimerRef.current !== null) {
        window.clearTimeout(mermaidTimerRef.current);
      }
      mermaidTimerRef.current = window.setTimeout(() => {
        setMermaidCopied(false);
        mermaidTimerRef.current = null;
      }, 2000);
    }
  };

  const counts = useMemo(
    () => ({
      all: report.items.length,
      confirmed: report.items.filter((i) => i.status === "confirmed").length,
      unclear: report.items.filter((i) => i.status === "unclear").length,
      missing: report.items.filter(
        (i) =>
          i.status === "missing" &&
          readiness.pillarStates[i.pillar] !== "user-edited"
      ).length,
    }),
    [report.items, readiness.pillarStates]
  );

  const filterDefs: Array<{
    id: StatusFilter;
    label: string;
    count: number;
    activePillClass: string;
    inactiveHoverClass: string;
    icon?: "confirmed" | "unclear" | "missing";
  }> = [
    {
      id: "all",
      label: "All",
      count: counts.all,
      activePillClass:
        "bg-[#181715] text-[#FCFAF7] dark:bg-[#F5F2EB] dark:text-[#141312]",
      inactiveHoverClass:
        "hover:bg-[#F4F0E8] hover:text-[#181715] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]",
    },
    {
      id: "confirmed",
      label: "Confirmed",
      count: counts.confirmed,
      icon: "confirmed",
      activePillClass:
        "border border-solid border-[#10B981]/55 bg-[#10B981]/12 text-[#047857] dark:border-[#10B981]/50 dark:bg-[#10B981]/18 dark:text-[#6EE7B7]",
      inactiveHoverClass:
        "hover:bg-[#10B981]/10 hover:text-[#047857] dark:hover:bg-[#10B981]/15 dark:hover:text-[#6EE7B7]",
    },
    {
      id: "unclear",
      label: "Unclear",
      count: counts.unclear,
      icon: "unclear",
      activePillClass:
        "border border-dashed border-[#D97706]/65 bg-[#D97706]/12 text-[#92400E] dark:border-[#D97706]/60 dark:bg-[#D97706]/18 dark:text-[#FCD34D]",
      inactiveHoverClass:
        "hover:bg-[#D97706]/10 hover:text-[#92400E] dark:hover:bg-[#D97706]/15 dark:hover:text-[#FCD34D]",
    },
    {
      id: "missing",
      label: "Missing",
      count: counts.missing,
      icon: "missing",
      activePillClass:
        "border border-dotted border-[#E11D48]/65 bg-[#E11D48]/12 text-[#BE123C] dark:border-[#E11D48]/60 dark:bg-[#E11D48]/18 dark:text-[#FDA4AF]",
      inactiveHoverClass:
        "hover:bg-[#E11D48]/10 hover:text-[#BE123C] dark:hover:bg-[#E11D48]/15 dark:hover:text-[#FDA4AF]",
    },
  ];

  const allCollapsed = PILLAR_ORDER.every((p) => collapsed[p]);
  const allExpanded = PILLAR_ORDER.every((p) => !collapsed[p]);
  const settledRatio = Math.min(
    1,
    readiness.totalPillars > 0
      ? readiness.confirmedCount / readiness.totalPillars
      : 0
  );

  const selectedPillarIsEdited = selectedItem
    ? readiness.pillarStates[selectedItem.pillar] === "user-edited"
    : false;
  const selectedIsEdited =
    selectedItem?.provenance === "user-edited" || selectedPillarIsEdited;

  return (
    <div className="flex h-full min-w-0 flex-col">
      {/* Archival dot-grid drafting canvas (Editorial Ink & Paper / Obsidian Atelier) */}
      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-[#FCFAF7] [background-image:radial-gradient(rgba(24,23,21,0.12)_0.95px,transparent_0.95px)] [background-size:20px_20px] dark:bg-[#141312] dark:[background-image:radial-gradient(rgba(245,242,235,0.11)_0.95px,transparent_0.95px)]">
        {/* Floating Pill Toolbar */}
        <div className="z-10 flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 pt-3 pb-1.5">
          {/* Status Filter Pill Capsule */}
          <div
            className="flex max-w-full flex-wrap items-center gap-0.5 rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF]/92 p-1 shadow-[0_4px_20px_rgba(24,23,21,0.06)] backdrop-blur-md sm:rounded-full dark:border-[#2F2C27] dark:bg-[#1B1A18]/92 dark:shadow-[0_6px_22px_rgba(0,0,0,0.45)]"
            role="group"
            aria-label="Filter scope graph nodes"
          >
            {filterDefs.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.id)}
                  className={`relative inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                    active
                      ? "font-semibold"
                      : `text-[#5C5951] dark:text-[#A39E93] ${f.inactiveHoverClass}`
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="scope-graph-filter-pill"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 34,
                      }}
                      className={`absolute inset-0 rounded-full ${f.activePillClass}`}
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative z-10 inline-flex items-center gap-1 ${
                      active
                        ? f.id === "all"
                          ? "text-[#FCFAF7] dark:text-[#141312]"
                          : f.id === "confirmed"
                            ? "text-[#047857] dark:text-[#6EE7B7]"
                            : f.id === "unclear"
                              ? "text-[#92400E] dark:text-[#FCD34D]"
                              : "text-[#BE123C] dark:text-[#FDA4AF]"
                        : ""
                    }`}
                  >
                    {f.icon === "confirmed" && (
                      <CheckCircle2
                        className={`h-3 w-3 shrink-0 ${
                          active
                            ? "text-[#047857] dark:text-[#6EE7B7]"
                            : "text-[#10B981]"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    {f.icon === "unclear" && (
                      <HelpCircle
                        className={`h-3 w-3 shrink-0 ${
                          active
                            ? "text-[#92400E] dark:text-[#FCD34D]"
                            : "text-[#D97706]"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    {f.icon === "missing" && (
                      <AlertCircle
                        className={`h-3 w-3 shrink-0 ${
                          active
                            ? "text-[#BE123C] dark:text-[#FDA4AF]"
                            : "text-[#E11D48]"
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <span>{f.label}</span>
                    <span className="font-mono text-[10px] opacity-80 tabular-nums">
                      {f.count}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Expand / Collapse + Export Pills Capsule */}
          <div className="flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF]/92 p-1 shadow-[0_4px_20px_rgba(24,23,21,0.06)] backdrop-blur-md sm:rounded-full dark:border-[#2F2C27] dark:bg-[#1B1A18]/92 dark:shadow-[0_6px_22px_rgba(0,0,0,0.45)]">
            <button
              type="button"
              onClick={() => setAllCollapsed(false)}
              aria-pressed={allExpanded}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                allExpanded
                  ? "bg-[#F4F0E8] text-[#181715] dark:bg-[#23211E] dark:text-[#F5F2EB]"
                  : "text-[#5C5951] hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
              }`}
            >
              <Maximize2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Expand</span>
            </button>
            <button
              type="button"
              onClick={() => setAllCollapsed(true)}
              aria-pressed={allCollapsed}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                allCollapsed
                  ? "bg-[#F4F0E8] text-[#181715] dark:bg-[#23211E] dark:text-[#F5F2EB]"
                  : "text-[#5C5951] hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
              }`}
            >
              <Minimize2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Collapse</span>
            </button>

            <button
              type="button"
              onClick={() => setFitToWidth((v) => !v)}
              aria-pressed={fitToWidth}
              title={
                fitToWidth
                  ? "Switch to 100% scrollable size"
                  : "Fit entire scope graph to panel width"
              }
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                fitToWidth
                  ? "bg-[#F4F0E8] text-[#181715] dark:bg-[#23211E] dark:text-[#F5F2EB]"
                  : "text-[#5C5951] hover:bg-[#F4F0E8] hover:text-[#181715] dark:text-[#A39E93] dark:hover:bg-[#23211E] dark:hover:text-[#F5F2EB]"
              }`}
            >
              <span>{fitToWidth ? "Fit" : "100%"}</span>
            </button>

            <span
              className="mx-0.5 hidden h-4 w-px bg-[#EAE4D9] sm:inline-block dark:bg-[#2F2C27]"
              aria-hidden="true"
            />

            <button
              type="button"
              onClick={handleDownloadSvg}
              title="Download standalone vector execution graph (.svg)"
              className="inline-flex items-center gap-1 rounded-full border border-[#EAE4D9] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-[#181715] transition-colors hover:bg-[#F4F0E8] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181715] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB] dark:hover:bg-[#2C2A26] dark:focus-visible:outline-[#F5F2EB]"
            >
              <Download className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>SVG</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              title="Download high-DPI 2x execution graph image (.png)"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                pngStatus === "done"
                  ? "border-[#10B981]/50 bg-[#10B981]/12 text-[#047857] dark:border-[#10B981]/50 dark:bg-[#10B981]/18 dark:text-[#6EE7B7]"
                  : pngStatus === "error"
                    ? "border-[#E11D48]/50 bg-[#E11D48]/12 text-[#BE123C] dark:border-[#E11D48]/50 dark:bg-[#E11D48]/18 dark:text-[#FDA4AF]"
                    : "border-[#EAE4D9] bg-[#FFFFFF] text-[#181715] hover:bg-[#F4F0E8] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB] dark:hover:bg-[#2C2A26]"
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {pngStatus === "done" ? (
                  <motion.span
                    key="png-done"
                    initial={{ scale: 0.5, opacity: 0, rotate: -18 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 460, damping: 24 }}
                    className="inline-flex"
                  >
                    <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </motion.span>
                ) : pngStatus === "error" ? (
                  <motion.span
                    key="png-err"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className="inline-flex"
                  >
                    <AlertCircle
                      className="h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                  </motion.span>
                ) : (
                  <motion.span
                    key="png-idle"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className="inline-flex"
                  >
                    <ImageIcon
                      className="h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                  </motion.span>
                )}
              </AnimatePresence>
              <span>
                {pngStatus === "done"
                  ? "Saved"
                  : pngStatus === "error"
                    ? "Retry PNG"
                    : "PNG"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopyMermaid}
              title="Copy Mermaid flowchart LR diagram to clipboard"
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${
                mermaidCopied
                  ? "border-[#10B981]/50 bg-[#10B981]/12 text-[#047857] dark:border-[#10B981]/50 dark:bg-[#10B981]/18 dark:text-[#6EE7B7]"
                  : "border-[#EAE4D9] bg-[#FFFFFF] text-[#181715] hover:bg-[#F4F0E8] dark:border-[#2F2C27] dark:bg-[#23211E] dark:text-[#F5F2EB] dark:hover:bg-[#2C2A26]"
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {mermaidCopied ? (
                  <motion.span
                    key="mermaid-check"
                    initial={{ scale: 0.45, opacity: 0, rotate: -24 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 24 }}
                    className="inline-flex"
                  >
                    <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </motion.span>
                ) : (
                  <motion.span
                    key="mermaid-copy"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className="inline-flex"
                  >
                    <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </motion.span>
                )}
              </AnimatePresence>
              <span>{mermaidCopied ? "Copied!" : "Mermaid"}</span>
            </button>
            <span className="sr-only" aria-live="polite">
              {mermaidCopied
                ? "Mermaid execution graph copied to clipboard"
                : pngStatus === "done"
                  ? "PNG execution graph downloaded"
                  : pngStatus === "error"
                    ? "PNG export failed, please try again"
                    : ""}
            </span>
          </div>
        </div>

        {/* Scrollable Execution Graph Canvas */}
        <div className="studio-scroll relative min-h-0 min-w-0 flex-1 overflow-auto px-3 py-2">
          {layout.pillarNodes.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center gap-2.5 text-center">
              <div className="rounded-full border border-[#EAE4D9] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#5C5951] shadow-[0_4px_20px_rgba(24,23,21,0.06)] dark:border-[#2F2C27] dark:bg-[#1B1A18] dark:text-[#A39E93]">
                No nodes match this status filter.
              </div>
              <button
                type="button"
                onClick={() => setFilter("all")}
                className="rounded-full bg-[#181715] px-3 py-1 text-[11px] font-semibold text-[#FCFAF7] transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:bg-[#F5F2EB] dark:text-[#141312] dark:focus-visible:outline-[#F5F2EB]"
              >
                Show all {counts.all} nodes
              </button>
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${layout.width} ${layout.height}`}
              width={fitToWidth ? "100%" : layout.width}
              height={fitToWidth ? undefined : layout.height}
              preserveAspectRatio={fitToWidth ? "xMidYMin meet" : undefined}
              role="img"
              aria-label="Interactive Scope Tree and Execution Graph mapping client request to 7 core brief pillars and verified evidence nodes"
              className={
                fitToWidth
                  ? "mx-auto block h-auto w-full select-none"
                  : "mx-auto block max-w-none select-none"
              }
            >
              {/* Edges: Root -> Pillars (draw smoothly after root springs in) */}
              <g aria-hidden="true">
                {layout.pillarNodes.map((pn) => {
                  const st = readiness.pillarStates[pn.pillar];
                  const isActiveBranch = activeFocusPillar === pn.pillar;
                  const stroke = statusHex(st, darkMode);
                  const targetOpacity = hasAnyFocus
                    ? isActiveBranch
                      ? 0.98
                      : 0.24
                    : 0.65;
                  return (
                    <motion.path
                      key={`edge-root-${pn.pillar}`}
                      initial={{ pathLength: 0, opacity: 0 }}
                      animate={{ pathLength: 1, opacity: targetOpacity }}
                      transition={{
                        pathLength: {
                          duration: 0.44,
                          delay: 0.04 + pn.pillarIdx * 0.04,
                          ease: EASE_EDITORIAL,
                        },
                        opacity: { duration: 0.22 },
                      }}
                      d={cubicPath(
                        layout.rootX + ROOT_W,
                        layout.rootCenterY,
                        pn.x,
                        pn.centerY
                      )}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isActiveBranch ? 2.4 : 1.7}
                      strokeLinecap="round"
                      strokeDasharray={
                        st === "unclear"
                          ? "5 4.5"
                          : st === "missing"
                            ? "1.5 5"
                            : undefined
                      }
                    />
                  );
                })}

                {/* Edges: Pillar -> Leaf Items (staggered draw-in) */}
                {layout.pillarNodes.map((pn) =>
                  pn.leafNodes.map((ln) => {
                    const isLeafActive =
                      hoveredLeafId === ln.item.id ||
                      (hoveredLeafId === null &&
                        hoveredPillar === null &&
                        selectedItemId === ln.item.id);
                    const isBranchHovered = hoveredPillar === pn.pillar;
                    const stroke = statusHex(ln.item.status, darkMode);
                    const targetOpacity = hasAnyFocus
                      ? isLeafActive || isBranchHovered
                        ? 0.98
                        : 0.22
                      : 0.62;
                    return (
                      <motion.path
                        key={`edge-leaf-${ln.item.id}`}
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: targetOpacity }}
                        transition={{
                          pathLength: {
                            duration: 0.38,
                            delay: 0.18 + Math.min(ln.leafIdx * 0.025, 0.36),
                            ease: EASE_EDITORIAL,
                          },
                          opacity: { duration: 0.2 },
                        }}
                        d={cubicPath(
                          pn.x + PILLAR_W,
                          pn.centerY,
                          ln.x,
                          ln.centerY
                        )}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={
                          isLeafActive ? 2.5 : isBranchHovered ? 2.1 : 1.55
                        }
                        strokeLinecap="round"
                        strokeDasharray={
                          ln.item.status === "unclear"
                            ? "5 4"
                            : ln.item.status === "missing"
                              ? "1.5 4.5"
                              : undefined
                        }
                      />
                    );
                  })
                )}
              </g>

              {/* Precision Connector Port Dots */}
              <g aria-hidden="true">
                <circle
                  cx={layout.rootX + ROOT_W}
                  cy={layout.rootCenterY}
                  r={3.5}
                  fill="#10B981"
                />
                {layout.pillarNodes.map((pn) => {
                  const st = readiness.pillarStates[pn.pillar];
                  const fill = statusHex(st, darkMode);
                  const isActiveBranch = activeFocusPillar === pn.pillar;
                  return (
                    <g key={`ports-${pn.pillar}`}>
                      <circle
                        cx={pn.x}
                        cy={pn.centerY}
                        r={isActiveBranch ? 3.2 : 2.6}
                        fill={fill}
                      />
                      {pn.leafNodes.length > 0 && (
                        <circle
                          cx={pn.x + PILLAR_W}
                          cy={pn.centerY}
                          r={isActiveBranch ? 3.2 : 2.6}
                          fill={fill}
                        />
                      )}
                      {pn.leafNodes.map((ln) => {
                        const lFill = statusHex(ln.item.status, darkMode);
                        const active =
                          hoveredLeafId === ln.item.id ||
                          selectedItemId === ln.item.id;
                        return (
                          <circle
                            key={`port-${ln.item.id}`}
                            cx={ln.x}
                            cy={ln.centerY}
                            r={active ? 3.5 : 2.5}
                            fill={lFill}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </g>

              {/* Root Node — springs in first (delay: 0), Warm Ink + Emerald Proof Dot */}
              <foreignObject
                x={layout.rootX - FO_PAD_ROOT}
                y={layout.rootY - FO_PAD_ROOT}
                width={ROOT_W + FO_PAD_ROOT * 2}
                height={ROOT_H + FO_PAD_ROOT * 2}
              >
                <div className="pointer-events-none h-full w-full p-[14px]">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.92, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{
                      type: "spring",
                      stiffness: 320,
                      damping: 26,
                      delay: 0,
                    }}
                    className="pointer-events-auto flex h-full w-full flex-col justify-between overflow-hidden rounded-xl border border-[#2F2C27] bg-[#181715] p-3 text-[#FCFAF7] shadow-[0_8px_24px_-8px_rgba(24,23,21,0.34)] dark:border-[#EAE4D9] dark:bg-[#F5F2EB] dark:text-[#141312] dark:shadow-[0_10px_28px_-8px_rgba(0,0,0,0.62)]"
                  >
                    <div>
                      <p className="flex items-center gap-1.5 text-[9.5px] font-semibold tracking-[0.08em] text-[#C9C3B8] uppercase dark:text-[#5C5951]">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[#10B981]"
                          aria-hidden="true"
                        />
                        <span>Client Request</span>
                      </p>
                      <p className="font-editorial mt-1.5 line-clamp-2 text-[14px] leading-tight font-medium tracking-[-0.01em] text-[#FCFAF7] dark:text-[#141312]">
                        {truncate(report.title, 34)}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-1 w-full overflow-hidden rounded-full bg-[#FCFAF7]/20 dark:bg-[#141312]/15">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${settledRatio * 100}%` }}
                          transition={{
                            duration: 0.45,
                            delay: 0.14,
                            ease: EASE_EDITORIAL,
                          }}
                          className="h-full rounded-full bg-[#10B981]"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[10px]">
                        <span className="font-mono font-semibold text-[#FCFAF7] tabular-nums dark:text-[#141312]">
                          {readiness.confirmedCount}/7 confirmed
                        </span>
                        {readiness.userEditedCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#4F46E5]/30 px-1.5 py-0.5 text-[9px] font-semibold text-[#E0E7FF] ring-1 ring-[#818CF8]/40 dark:bg-[#4F46E5]/15 dark:text-[#3730A3] dark:ring-[#4F46E5]/35">
                            <PencilLine
                              className="h-2.5 w-2.5"
                              aria-hidden="true"
                            />
                            +{readiness.userEditedCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </div>
              </foreignObject>

              {/* 7 Pillar Hub Nodes — fade/scale in after Root -> Pillar paths begin */}
              {layout.pillarNodes.map((pn) => {
                const meta = PILLAR_META[pn.pillar];
                const st = readiness.pillarStates[pn.pillar];
                const cCount = pn.allItems.filter(
                  (i) => i.status === "confirmed"
                ).length;
                const uCount = pn.allItems.filter(
                  (i) => i.status === "unclear"
                ).length;
                const mCount = pn.allItems.filter(
                  (i) => i.status === "missing"
                ).length;

                const borderCls =
                  st === "confirmed"
                    ? "border-solid border-[#10B981]"
                    : st === "user-edited"
                      ? "border-solid border-[#4F46E5] dark:border-[#818CF8]"
                      : st === "unclear"
                        ? "border-dashed border-[#D97706]"
                        : "border-dotted border-[#E11D48]";

                const isHighlighted = activeFocusPillar === pn.pillar;

                return (
                  <foreignObject
                    key={`pillar-${pn.pillar}`}
                    x={pn.x - FO_PAD}
                    y={pn.y - FO_PAD}
                    width={PILLAR_W + FO_PAD * 2}
                    height={PILLAR_H + FO_PAD * 2}
                  >
                    <div className="pointer-events-none h-full w-full p-[6px]">
                      <motion.button
                        type="button"
                        initial={{ opacity: 0, scale: 0.94, x: -6 }}
                        animate={{ opacity: 1, scale: 1, x: 0 }}
                        transition={{
                          duration: 0.34,
                          delay: 0.08 + pn.pillarIdx * 0.04,
                          ease: EASE_EDITORIAL,
                        }}
                        whileHover={{ y: -1.5 }}
                        onClick={() => togglePillar(pn.pillar)}
                        onMouseEnter={() => setHoveredPillar(pn.pillar)}
                        onMouseLeave={() => setHoveredPillar(null)}
                        onFocus={() => setHoveredPillar(pn.pillar)}
                        onBlur={() => setHoveredPillar(null)}
                        aria-expanded={!pn.isCollapsed}
                        aria-label={`${meta.label}, ${st === "user-edited" ? "Edited by you" : st}, ${pn.allItems.length} item${pn.allItems.length === 1 ? "" : "s"}. ${pn.isCollapsed ? "Expand" : "Collapse"} branch.`}
                        className={`pointer-events-auto flex h-full w-full items-center justify-between gap-2 rounded-xl border-[1.5px] bg-[#FFFFFF] px-3 py-1.5 text-left transition-[box-shadow,background-color] duration-150 hover:bg-[#FCFBF9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:bg-[#1B1A18] dark:hover:bg-[#23211E] dark:focus-visible:outline-[#F5F2EB] ${borderCls} ${
                          isHighlighted
                            ? "shadow-[0_6px_20px_-6px_rgba(24,23,21,0.16)] dark:shadow-[0_8px_22px_-6px_rgba(0,0,0,0.62)]"
                            : "shadow-[0_3px_12px_-4px_rgba(24,23,21,0.08)] dark:shadow-[0_4px_14px_-4px_rgba(0,0,0,0.45)]"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[11.5px] font-semibold text-[#181715] dark:text-[#F5F2EB]">
                              {meta.shortLabel}
                            </span>
                            {st === "user-edited" && (
                              <span
                                title="Edited by you in Draft Brief"
                                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#4F46E5]/12 text-[#4338CA] ring-1 ring-[#4F46E5]/30 dark:bg-[#4F46E5]/25 dark:text-[#C7D2FE] dark:ring-[#818CF8]/40"
                              >
                                <PencilLine
                                  className="h-2.5 w-2.5"
                                  aria-hidden="true"
                                />
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] font-semibold tabular-nums">
                            {cCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#047857] dark:text-[#6EE7B7]">
                                <span aria-hidden="true">✓</span>
                                {cCount}
                              </span>
                            )}
                            {uCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#92400E] dark:text-[#FCD34D]">
                                <span aria-hidden="true">?</span>
                                {uCount}
                              </span>
                            )}
                            {mCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[#BE123C] dark:text-[#FDA4AF]">
                                <span aria-hidden="true">!</span>
                                {mCount}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#5C5951] dark:text-[#A39E93]">
                          {pn.isCollapsed ? (
                            <ChevronRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                      </motion.button>
                    </div>
                  </foreignObject>
                );
              })}

              {/* Leaf Evidence Nodes (Tri-cue: Color + Icon + Border Style, cascading entrance) */}
              {layout.pillarNodes.map((pn) =>
                pn.leafNodes.map((ln) => {
                  const { item } = ln;
                  const isSelected = selectedItemId === item.id;
                  const isConfirmed = item.status === "confirmed";
                  const isUnclear = item.status === "unclear";
                  const isEdited = item.provenance === "user-edited";

                  const nodeCls = isConfirmed
                    ? "border-solid border-[#10B981] bg-[#F1FAF6] text-[#047857] hover:bg-[#E7F6EF] dark:border-[#34D399] dark:bg-[#17241E] dark:text-[#6EE7B7] dark:hover:bg-[#1B2C24]"
                    : isUnclear
                      ? "border-dashed border-[#D97706] bg-[#FCF5EA] text-[#92400E] hover:bg-[#F9EEDB] dark:border-[#F59E0B] dark:bg-[#241E15] dark:text-[#FCD34D] dark:hover:bg-[#2D2519]"
                      : "border-dotted border-[#E11D48] bg-[#FDF1F4] text-[#BE123C] hover:bg-[#FBE7EC] dark:border-[#FB7185] dark:bg-[#26181B] dark:text-[#FDA4AF] dark:hover:bg-[#301D21]";

                  const labelText = item.quote
                    ? truncate(item.quote, 29)
                    : truncate(item.summary, 29);

                  const displayLabel =
                    item.status === "missing"
                      ? "To be confirmed"
                      : item.quote
                        ? `“${labelText}”`
                        : labelText;

                  const statusWord = isConfirmed
                    ? "Confirmed"
                    : isUnclear
                      ? "Unclear"
                      : "To be confirmed";

                  return (
                    <foreignObject
                      key={`leaf-${item.id}`}
                      x={ln.x - FO_PAD}
                      y={ln.y - FO_PAD}
                      width={LEAF_W + FO_PAD * 2}
                      height={LEAF_H + FO_PAD * 2}
                    >
                      <div className="pointer-events-none h-full w-full p-[6px]">
                        <motion.button
                          type="button"
                          initial={{ opacity: 0, scale: 0.94, x: -6 }}
                          animate={{ opacity: 1, scale: 1, x: 0 }}
                          transition={{
                            duration: 0.3,
                            delay: 0.22 + Math.min(ln.leafIdx * 0.025, 0.36),
                            ease: EASE_EDITORIAL,
                          }}
                          whileHover={{ y: -1.5 }}
                          onClick={() => onSelectItem(item.id)}
                          onMouseEnter={() => setHoveredLeafId(item.id)}
                          onMouseLeave={() => setHoveredLeafId(null)}
                          onFocus={() => setHoveredLeafId(item.id)}
                          onBlur={() => setHoveredLeafId(null)}
                          aria-pressed={isSelected}
                          aria-label={`${statusWord}, ${PILLAR_META[item.pillar].shortLabel}: ${displayLabel}${isEdited ? " (Edited by you)" : ""}. Inspect evidence.`}
                          className={`pointer-events-auto flex h-full w-full items-center gap-2 rounded-xl border-[1.6px] px-2.5 text-left text-[11px] transition-[box-shadow,background-color] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:focus-visible:outline-[#F5F2EB] ${nodeCls} ${
                            isSelected
                              ? "shadow-[0_6px_18px_-6px_rgba(24,23,21,0.2)] ring-2 ring-[#181715] ring-offset-1 ring-offset-[#FCFAF7] dark:ring-[#F5F2EB] dark:ring-offset-[#141312]"
                              : "shadow-[0_2px_10px_-4px_rgba(24,23,21,0.08)] dark:shadow-[0_4px_12px_-4px_rgba(0,0,0,0.45)]"
                          }`}
                        >
                          {isConfirmed ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-[#10B981] dark:text-[#34D399]"
                              aria-hidden="true"
                            />
                          ) : isUnclear ? (
                            <HelpCircle
                              className="h-3.5 w-3.5 shrink-0 text-[#D97706] dark:text-[#F59E0B]"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertCircle
                              className="h-3.5 w-3.5 shrink-0 text-[#E11D48] dark:text-[#FB7185]"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`min-w-0 flex-1 truncate font-medium ${
                              item.quote ? "font-mono text-[10.5px]" : ""
                            }`}
                          >
                            {displayLabel}
                          </span>
                          {isEdited && (
                            <span
                              title="Edited by you"
                              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#4F46E5]/12 text-[#4338CA] dark:bg-[#4F46E5]/25 dark:text-[#C7D2FE]"
                            >
                              <PencilLine
                                className="h-2.5 w-2.5"
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </motion.button>
                      </div>
                    </foreignObject>
                  );
                })
              )}
            </svg>
          )}
        </div>

        {/* Floating Bottom Node Inspector Pill Strip */}
        <div className="z-10 shrink-0 px-3 pt-1 pb-3">
          <AnimatePresence mode="wait">
            {selectedItem ? (
              <motion.div
                key={selectedItem.id}
                initial={{ opacity: 0, y: 12, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.99 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF]/95 px-4 py-3 shadow-[0_10px_30px_-10px_rgba(24,23,21,0.14)] backdrop-blur-md dark:border-[#2F2C27] dark:bg-[#1B1A18]/95 dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.62)]"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
                        selectedItem.status === "confirmed"
                          ? "border-solid border-[#10B981]/60 bg-[#10B981]/10 text-[#047857] dark:border-[#34D399]/50 dark:bg-[#10B981]/15 dark:text-[#6EE7B7]"
                          : selectedItem.status === "unclear"
                            ? "border-dashed border-[#D97706]/70 bg-[#D97706]/10 text-[#92400E] dark:border-[#F59E0B]/60 dark:bg-[#D97706]/15 dark:text-[#FCD34D]"
                            : "border-dotted border-[#E11D48]/70 bg-[#E11D48]/10 text-[#BE123C] dark:border-[#FB7185]/60 dark:bg-[#E11D48]/15 dark:text-[#FDA4AF]"
                      }`}
                    >
                      {selectedItem.status === "confirmed" ? (
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      ) : selectedItem.status === "unclear" ? (
                        <HelpCircle className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-3 w-3" aria-hidden="true" />
                      )}
                      {selectedItem.status === "confirmed"
                        ? "Confirmed"
                        : selectedItem.status === "unclear"
                          ? "Unclear"
                          : "To be confirmed"}
                    </span>

                    <span className="font-editorial text-[14px] leading-none font-medium text-[#181715] dark:text-[#F5F2EB]">
                      {PILLAR_META[selectedItem.pillar].label}
                    </span>

                    {selectedIsEdited ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#4F46E5]/10 px-2 py-0.5 text-[10px] font-semibold text-[#4338CA] ring-1 ring-[#4F46E5]/25 dark:bg-[#4F46E5]/22 dark:text-[#C7D2FE] dark:ring-[#818CF8]/35">
                        <PencilLine className="h-2.5 w-2.5" aria-hidden="true" />
                        Edited by you
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#F4F0E8] px-2 py-0.5 text-[10px] font-medium text-[#5C5951] dark:bg-[#23211E] dark:text-[#A39E93]">
                        {formatProvenance(selectedItem.provenance)}
                      </span>
                    )}
                  </div>

                  <p className="text-[12.5px] leading-snug text-[#181715] dark:text-[#F5F2EB]">
                    {selectedItem.summary}
                  </p>

                  {selectedItem.quote && (
                    <p className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-block rounded-r-md border-l-2 bg-[#F4F0E8] px-2 py-1 font-mono text-[11.5px] text-[#181715] dark:bg-[#23211E] dark:text-[#F5F2EB] ${
                          selectedItem.status === "confirmed"
                            ? "border-[#10B981]"
                            : "border-[#D97706]"
                        }`}
                      >
                        “{selectedItem.quote}”
                      </span>
                      <span className="text-[10.5px] text-[#5C5951] dark:text-[#A39E93]">
                        Highlighted in source chat
                      </span>
                    </p>
                  )}

                  {selectedItem.whyUnclear && (
                    <p className="text-[11px] font-medium text-[#92400E] dark:text-[#FCD34D]">
                      Risk: {selectedItem.whyUnclear}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {linkedQuestion && (
                    <button
                      type="button"
                      onClick={() => onJumpToQuestions(linkedQuestion.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#D97706]/65 bg-[#D97706]/10 px-3 py-1.5 text-[11px] font-semibold text-[#92400E] transition-colors hover:bg-[#D97706]/18 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:border-[#F59E0B]/55 dark:bg-[#D97706]/18 dark:text-[#FCD34D] dark:hover:bg-[#D97706]/25 dark:focus-visible:outline-[#F5F2EB]"
                    >
                      <span>Client Question</span>
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                  {selectedItem.status === "missing" && (
                    <button
                      type="button"
                      onClick={onJumpToBrief}
                      className="inline-flex items-center gap-1 rounded-full bg-[#181715] px-3 py-1.5 text-[11px] font-semibold text-[#FCFAF7] transition-colors hover:bg-[#2C2A26] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#181715] dark:bg-[#F5F2EB] dark:text-[#141312] dark:hover:bg-[#E7E2D8] dark:focus-visible:outline-[#F5F2EB]"
                    >
                      <PencilLine className="h-3 w-3" aria-hidden="true" />
                      <span>Add to Brief</span>
                    </button>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="empty-inspector"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.16, ease: EASE_EDITORIAL }}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-2xl border border-[#EAE4D9] bg-[#FFFFFF]/92 px-3.5 py-2 text-[11px] text-[#5C5951] shadow-[0_4px_20px_rgba(24,23,21,0.06)] backdrop-blur-md sm:rounded-full dark:border-[#2F2C27] dark:bg-[#1B1A18]/92 dark:text-[#A39E93] dark:shadow-[0_6px_20px_rgba(0,0,0,0.45)]"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1 text-[#047857] dark:text-[#6EE7B7]">
                    <span
                      className="inline-block h-2.5 w-3.5 rounded-[3px] border border-solid border-[#10B981] bg-[#10B981]/12"
                      aria-hidden="true"
                    />
                    <span className="font-medium">✓ Confirmed</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#92400E] dark:text-[#FCD34D]">
                    <span
                      className="inline-block h-2.5 w-3.5 rounded-[3px] border border-dashed border-[#D97706] bg-[#D97706]/12"
                      aria-hidden="true"
                    />
                    <span className="font-medium">? Unclear</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#BE123C] dark:text-[#FDA4AF]">
                    <span
                      className="inline-block h-2.5 w-3.5 rounded-[3px] border border-dotted border-[#E11D48] bg-[#E11D48]/12"
                      aria-hidden="true"
                    />
                    <span className="font-medium">! Missing</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#4338CA] dark:text-[#C7D2FE]">
                    <PencilLine className="h-3 w-3" aria-hidden="true" />
                    <span className="font-medium">Edited</span>
                  </span>
                </div>
                <span className="text-[11px] text-[#5C5951] dark:text-[#A39E93]">
                  Click any node to inspect quote, risk, or Client Question.
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
