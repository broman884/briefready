import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefReadyReport,
  type PillarId,
  type ReviewItem,
} from "../types/brief";
import { computeReadiness } from "./exporters";

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeMermaid(raw: string): string {
  return raw
    .replace(/\r?\n/g, " ")
    .replace(/"/g, "'")
    .replace(/[\[\]{}()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function truncate(s: string, max: number): string {
  const clean = s.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function cubicPath(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
}

/**
 * Generates a valid Mermaid flowchart LR execution graph mapping
 * Client Request -> 7 Core Pillars -> Evidence Nodes -> Execution Gate.
 */
export function buildMermaidGraph(report: BriefReadyReport): string {
  const r = computeReadiness(report);
  const lines: string[] = [
    "flowchart LR",
    `  ROOT["Client Request: ${escapeMermaid(truncate(report.title, 36))} (${r.confirmedCount}/7 Confirmed)"]`,
  ];

  const gateDeps: string[] = [];

  PILLAR_ORDER.forEach((pillar, pIdx) => {
    const pNode = `P${pIdx}`;
    const state = r.pillarStates[pillar];
    const meta = PILLAR_META[pillar];
    const suffix =
      state === "user-edited"
        ? " [Edited by you]"
        : state === "confirmed"
          ? " [Confirmed]"
          : state === "unclear"
            ? " [Unclear]"
            : " [To be confirmed]";

    lines.push(
      `  ${pNode}["${escapeMermaid(meta.shortLabel + suffix)}"]`
    );
    lines.push(`  ROOT --> ${pNode}`);

    const items = report.items.filter((i) => i.pillar === pillar);
    items.forEach((item, iIdx) => {
      const iNode = `I${pIdx}_${iIdx}`;
      const rawLabel =
        item.status === "missing"
          ? "To be confirmed"
          : item.quote
            ? `"${item.quote}"`
            : item.summary;
      const prefix =
        item.status === "confirmed"
          ? "OK: "
          : item.status === "unclear"
            ? "UNCLEAR: "
            : "MISSING: ";
      lines.push(
        `  ${iNode}["${escapeMermaid(prefix + truncate(rawLabel, 34))}"]`
      );
      if (item.status === "confirmed") {
        lines.push(`  ${pNode} --> ${iNode}`);
      } else {
        lines.push(`  ${pNode} -.-> ${iNode}`);
        gateDeps.push(iNode);
      }
    });
  });

  if (gateDeps.length > 0) {
    lines.push(
      `  GATE["Execution Gate: Clarify ${gateDeps.length} open item(s) before building unconfirmed scope"]`
    );
    gateDeps.slice(0, 6).forEach((id) => {
      lines.push(`  ${id} -.-> GATE`);
    });
    lines.push(`  GATE --> BUILD["Build Confirmed & Approved Scope"]`);
  } else {
    lines.push(`  ROOT --> BUILD["Ready to Build Approved Scope"]`);
  }

  return lines.join("\n");
}

/**
 * Generates a 100% pure standalone SVG (zero <foreignObject>, zero external CSS)
 * so it opens in any SVG viewer and converts cleanly to high-DPI PNG via <canvas>.
 */
export function buildStandaloneSvg(
  report: BriefReadyReport,
  darkMode = false
): string {
  const r = computeReadiness(report);

  const pal = darkMode
    ? {
        bg: "#09090b",
        headerBg: "#18181b",
        border: "#27272a",
        text: "#f4f4f5",
        muted: "#a1a1aa",
        rootBg: "#18181b",
        rootStroke: "#34d399",
        rootText: "#f4f4f5",
        pillarBg: "#18181b",
        confBg: "#064e3b",
        confStroke: "#34d399",
        confText: "#ecfdf5",
        uncBg: "#78350f",
        uncStroke: "#fbbf24",
        uncText: "#fef3c7",
        misBg: "#18181b",
        misStroke: "#fb7185",
        misText: "#fecdd3",
        editStroke: "#818cf8",
        editText: "#c7d2fe",
        dot: "#27272a",
      }
    : {
        bg: "#faf9f6",
        headerBg: "#ffffff",
        border: "#e4e4e7",
        text: "#18181b",
        muted: "#71717a",
        rootBg: "#18181b",
        rootStroke: "#18181b",
        rootText: "#ffffff",
        pillarBg: "#ffffff",
        confBg: "#ecfdf5",
        confStroke: "#10b981",
        confText: "#064e3b",
        uncBg: "#fffbeb",
        uncStroke: "#f59e0b",
        uncText: "#78350f",
        misBg: "#ffffff",
        misStroke: "#f43f5e",
        misText: "#881337",
        editStroke: "#6366f1",
        editText: "#3730a3",
        dot: "#d4d4d8",
      };

  const HEADER_H = 64;
  const FOOTER_H = 44;
  const COL_ROOT_X = 32;
  const ROOT_W = 190;
  const ROOT_H = 94;
  const COL_PILLAR_X = 286;
  const PILLAR_W = 196;
  const PILLAR_H = 52;
  const COL_LEAF_X = 548;
  const LEAF_W = 290;
  const LEAF_H = 40;
  const ROW_GAP = 10;
  const PILLAR_GAP = 16;
  const TOP_PAD = HEADER_H + 24;
  const SVG_W = 876;

  let cursorY = TOP_PAD;
  const pillarLayouts: Array<{
    pillar: PillarId;
    x: number;
    y: number;
    centerY: number;
    items: ReviewItem[];
    leaves: Array<{ item: ReviewItem; x: number; y: number; centerY: number }>;
  }> = [];

  for (const pillar of PILLAR_ORDER) {
    const items = report.items.filter((i) => i.pillar === pillar);
    const leavesBlockH =
      items.length > 0
        ? items.length * LEAF_H + (items.length - 1) * ROW_GAP
        : PILLAR_H;
    const blockH = Math.max(PILLAR_H, leavesBlockH);
    const pY = cursorY + (blockH - PILLAR_H) / 2;
    const startLeafY = cursorY + (blockH - leavesBlockH) / 2;

    const leaves = items.map((item, idx) => {
      const ly = startLeafY + idx * (LEAF_H + ROW_GAP);
      return { item, x: COL_LEAF_X, y: ly, centerY: ly + LEAF_H / 2 };
    });

    pillarLayouts.push({
      pillar,
      x: COL_PILLAR_X,
      y: pY,
      centerY: pY + PILLAR_H / 2,
      items,
      leaves,
    });

    cursorY += blockH + PILLAR_GAP;
  }

  const contentBottom = cursorY - PILLAR_GAP + 24;
  const SVG_H = Math.max(420, contentBottom + FOOTER_H);
  const rootY = TOP_PAD + (contentBottom - TOP_PAD) / 2 - ROOT_H / 2;
  const rootCenterY = rootY + ROOT_H / 2;

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_W} ${SVG_H}" width="${SVG_W}" height="${SVG_H}" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif">`,
    `<defs>`,
    `  <pattern id="br-dots" width="20" height="20" patternUnits="userSpaceOnUse">`,
    `    <circle cx="1" cy="1" r="0.9" fill="${pal.dot}" opacity="0.55" />`,
    `  </pattern>`,
    `</defs>`,
    `<rect width="${SVG_W}" height="${SVG_H}" fill="${pal.bg}" />`,
    `<rect y="${HEADER_H}" width="${SVG_W}" height="${SVG_H - HEADER_H - FOOTER_H}" fill="url(#br-dots)" />`,
    // Header Banner
    `<rect width="${SVG_W}" height="${HEADER_H}" fill="${pal.headerBg}" />`,
    `<line x1="0" y1="${HEADER_H}" x2="${SVG_W}" y2="${HEADER_H}" stroke="${pal.border}" stroke-width="1" />`,
    `<text x="32" y="29" font-size="16" font-weight="700" fill="${pal.text}">BriefReady — Scope &amp; Execution Graph</text>`,
    `<text x="32" y="49" font-size="12" fill="${pal.muted}">${escapeXml(
      truncate(report.title, 54)
    )} · ${r.confirmedCount}/7 client-confirmed${
      r.userEditedCount > 0 ? ` (+${r.userEditedCount} edited by you)` : ""
    } · ${r.isReadyToQuote ? "Ready to Quote" : "NOT Ready to Quote"}</text>`,
  ];

  // Edges: Root -> Pillars
  for (const pl of pillarLayouts) {
    const st = r.pillarStates[pl.pillar];
    const stroke =
      st === "confirmed"
        ? pal.confStroke
        : st === "user-edited"
          ? pal.editStroke
          : st === "unclear"
            ? pal.uncStroke
            : pal.misStroke;
    const dash =
      st === "unclear"
        ? ` stroke-dasharray="5 4"`
        : st === "missing"
          ? ` stroke-dasharray="2 4"`
          : "";
    parts.push(
      `<path d="${cubicPath(COL_ROOT_X + ROOT_W, rootCenterY, pl.x, pl.centerY)}" fill="none" stroke="${stroke}" stroke-width="1.8" stroke-opacity="0.7"${dash} />`
    );
  }

  // Edges: Pillar -> Leaves
  for (const pl of pillarLayouts) {
    for (const ln of pl.leaves) {
      const stroke =
        ln.item.status === "confirmed"
          ? pal.confStroke
          : ln.item.status === "unclear"
            ? pal.uncStroke
            : pal.misStroke;
      const dash =
        ln.item.status === "unclear"
          ? ` stroke-dasharray="5 3"`
          : ln.item.status === "missing"
            ? ` stroke-dasharray="2 3"`
            : "";
      parts.push(
        `<path d="${cubicPath(pl.x + PILLAR_W, pl.centerY, ln.x, ln.centerY)}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-opacity="0.7"${dash} />`
      );
    }
  }

  // Root Node
  parts.push(
    `<rect x="${COL_ROOT_X}" y="${rootY}" width="${ROOT_W}" height="${ROOT_H}" rx="12" fill="${pal.rootBg}" stroke="${pal.rootStroke}" stroke-width="2" />`,
    `<text x="${COL_ROOT_X + 16}" y="${rootY + 26}" font-size="9.5" font-weight="700" letter-spacing="0.8" fill="#34d399">CLIENT REQUEST</text>`,
    `<text x="${COL_ROOT_X + 16}" y="${rootY + 49}" font-size="13" font-weight="700" fill="${pal.rootText}">${escapeXml(
      truncate(report.title, 22)
    )}</text>`,
    `<text x="${COL_ROOT_X + 16}" y="${rootY + 74}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" fill="#d4d4d8">${r.confirmedCount}/7 confirmed${
      r.userEditedCount > 0 ? ` · +${r.userEditedCount} edit` : ""
    }</text>`
  );

  // Pillar Hub Nodes
  for (const pl of pillarLayouts) {
    const meta = PILLAR_META[pl.pillar];
    const st = r.pillarStates[pl.pillar];
    const stroke =
      st === "confirmed"
        ? pal.confStroke
        : st === "user-edited"
          ? pal.editStroke
          : st === "unclear"
            ? pal.uncStroke
            : pal.misStroke;
    const dash =
      st === "unclear"
        ? ` stroke-dasharray="5 3"`
        : st === "missing"
          ? ` stroke-dasharray="2 3"`
          : "";
    const cCount = pl.items.filter((i) => i.status === "confirmed").length;
    const uCount = pl.items.filter((i) => i.status === "unclear").length;
    const mCount = pl.items.filter((i) => i.status === "missing").length;
    const stats = [
      cCount > 0 ? `✓ ${cCount}` : "",
      uCount > 0 ? `? ${uCount}` : "",
      mCount > 0 ? `! ${mCount}` : "",
    ]
      .filter(Boolean)
      .join("   ");

    parts.push(
      `<rect x="${pl.x}" y="${pl.y}" width="${PILLAR_W}" height="${PILLAR_H}" rx="10" fill="${pal.pillarBg}" stroke="${stroke}" stroke-width="1.6"${dash} />`,
      `<text x="${pl.x + 14}" y="${pl.y + 22}" font-size="12" font-weight="600" fill="${pal.text}">${escapeXml(
        meta.shortLabel + (st === "user-edited" ? " ✎" : "")
      )}</text>`,
      `<text x="${pl.x + 14}" y="${pl.y + 39}" font-size="10.5" fill="${
        st === "user-edited" ? pal.editText : pal.muted
      }">${escapeXml(
        st === "user-edited" ? `${stats} · Edited by you` : stats
      )}</text>`
    );
  }

  // Leaf Evidence Nodes
  for (const pl of pillarLayouts) {
    for (const ln of pl.leaves) {
      const { item } = ln;
      const fill =
        item.status === "confirmed"
          ? pal.confBg
          : item.status === "unclear"
            ? pal.uncBg
            : pal.misBg;
      const stroke =
        item.status === "confirmed"
          ? pal.confStroke
          : item.status === "unclear"
            ? pal.uncStroke
            : pal.misStroke;
      const textFill =
        item.status === "confirmed"
          ? pal.confText
          : item.status === "unclear"
            ? pal.uncText
            : pal.misText;
      const dash =
        item.status === "unclear"
          ? ` stroke-dasharray="5 3"`
          : item.status === "missing"
            ? ` stroke-dasharray="2 3"`
            : "";
      const icon =
        item.status === "confirmed"
          ? "✓"
          : item.status === "unclear"
            ? "?"
            : "!";
      const label =
        item.status === "missing"
          ? "To be confirmed"
          : item.quote
            ? `"${truncate(item.quote, 34)}"`
            : truncate(item.summary, 34);

      parts.push(
        `<rect x="${ln.x}" y="${ln.y}" width="${LEAF_W}" height="${LEAF_H}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="1.6"${dash} />`,
        `<text x="${ln.x + 13}" y="${ln.y + 24.5}" font-size="12" font-weight="700" fill="${stroke}">${icon}</text>`,
        `<text x="${ln.x + 28}" y="${ln.y + 24.5}" font-size="11.5" font-weight="500" fill="${textFill}">${escapeXml(
          label
        )}</text>`
      );
    }
  }

  // Footer Legend
  const fy = SVG_H - FOOTER_H;
  parts.push(
    `<rect y="${fy}" width="${SVG_W}" height="${FOOTER_H}" fill="${pal.headerBg}" />`,
    `<line x1="0" y1="${fy}" x2="${SVG_W}" y2="${fy}" stroke="${pal.border}" stroke-width="1" />`,
    `<rect x="32" y="${fy + 16}" width="12" height="12" rx="3" fill="${pal.confBg}" stroke="${pal.confStroke}" stroke-width="1.5" />`,
    `<text x="50" y="${fy + 26}" font-size="11" fill="${pal.muted}">Solid Green = ✓ Confirmed (Quoted)</text>`,
    `<rect x="275" y="${fy + 16}" width="12" height="12" rx="3" fill="${pal.uncBg}" stroke="${pal.uncStroke}" stroke-width="1.5" stroke-dasharray="3 2" />`,
    `<text x="293" y="${fy + 26}" font-size="11" fill="${pal.muted}">Dashed Amber = ? Unclear</text>`,
    `<rect x="466" y="${fy + 16}" width="12" height="12" rx="3" fill="${pal.misBg}" stroke="${pal.misStroke}" stroke-width="1.5" stroke-dasharray="2 2" />`,
    `<text x="484" y="${fy + 26}" font-size="11" fill="${pal.muted}">Dotted Red = ! To be confirmed</text>`,
    `<text x="${SVG_W - 32}" y="${fy + 26}" text-anchor="end" font-size="10.5" fill="${pal.muted}">Generated by BriefReady (zero assumptions)</text>`,
    `</svg>`
  );

  return parts.join("\n");
}
