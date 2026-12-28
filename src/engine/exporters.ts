import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefReadyReport,
  type PillarId,
  type ReplyTone,
} from "../types/brief";
import { maskPii } from "./piiMasker";

export type PillarReadinessState =
  | "confirmed"
  | "user-edited"
  | "unclear"
  | "missing";

export interface ReadinessSummary {
  confirmedCount: number;
  userEditedCount: number;
  unclearOnlyCount: number;
  missingCount: number;
  settledCount: number;
  totalPillars: number;
  isReadyToQuote: boolean;
  pillarStates: Record<PillarId, PillarReadinessState>;
}

export function computeReadiness(report: BriefReadyReport): ReadinessSummary {
  const pillarStates = {} as Record<PillarId, PillarReadinessState>;
  let confirmedCount = 0;
  let userEditedCount = 0;
  let unclearOnlyCount = 0;
  let missingCount = 0;

  for (const pillar of PILLAR_ORDER) {
    const field = report.briefFields[pillar];
    if (
      field &&
      field.provenance === "user-edited" &&
      field.value.trim().length > 0 &&
      field.value.trim().toLowerCase() !== "to be confirmed"
    ) {
      pillarStates[pillar] = "user-edited";
      userEditedCount += 1;
      continue;
    }

    const hasConfirmed = report.items.some(
      (i) =>
        i.pillar === pillar &&
        i.status === "confirmed" &&
        i.provenance === "client-quoted"
    );
    if (hasConfirmed) {
      pillarStates[pillar] = "confirmed";
      confirmedCount += 1;
      continue;
    }

    const hasUnclear = report.items.some(
      (i) => i.pillar === pillar && i.status === "unclear"
    );
    if (hasUnclear) {
      pillarStates[pillar] = "unclear";
      unclearOnlyCount += 1;
      continue;
    }

    pillarStates[pillar] = "missing";
    missingCount += 1;
  }

  const settledCount = confirmedCount + userEditedCount;

  return {
    confirmedCount,
    userEditedCount,
    unclearOnlyCount,
    missingCount,
    settledCount,
    totalPillars: PILLAR_ORDER.length,
    isReadyToQuote: settledCount === PILLAR_ORDER.length,
    pillarStates,
  };
}

function provenanceLabel(prov: string): string {
  switch (prov) {
    case "client-quoted":
      return "Client-quoted";
    case "user-edited":
      return "Edited by you";
    case "unverified-ai":
      return "Unverified AI (Blocked)";
    default:
      return "Missing / To be confirmed";
  }
}

export function formatPlainTextBrief(report: BriefReadyReport): string {
  const r = computeReadiness(report);
  const lines: string[] = [
    `BRIEFREADY DRAFT BRIEF — ${report.title}`,
    `Readiness: ${r.confirmedCount}/${r.totalPillars} client-confirmed` +
      (r.userEditedCount > 0 ? ` (+${r.userEditedCount} edited by you)` : "") +
      ` — ${r.isReadyToQuote ? "Ready to quote" : "NOT ready to quote"}`,
    "",
    "CORE BRIEF FIELDS",
    "-----------------",
  ];

  for (const pillar of PILLAR_ORDER) {
    const field = report.briefFields[pillar];
    lines.push(
      `${PILLAR_META[pillar].label} [${provenanceLabel(field.provenance)}]: ${field.value}`
    );
  }

  const confirmedDel = report.deliverablesChecklist.filter((d) => d.confirmed);
  const pendingDel = report.deliverablesChecklist.filter((d) => !d.confirmed);

  lines.push("", "CONFIRMED DELIVERABLES", "----------------------");
  if (confirmedDel.length === 0) {
    lines.push("- To be confirmed");
  } else {
    confirmedDel.forEach((d) => {
      lines.push(`[${d.done ? "x" : " "}] ${d.text}`);
    });
  }

  if (pendingDel.length > 0) {
    lines.push("", "PENDING CONFIRMATION / ADDED", "----------------------------");
    pendingDel.forEach((d) => {
      lines.push(`[${d.done ? "x" : " "}] ${d.text} [${provenanceLabel(d.provenance)}]`);
    });
  }

  return lines.join("\n");
}

export function formatMarkdownBrief(report: BriefReadyReport): string {
  const r = computeReadiness(report);
  const lines: string[] = [
    `# ${report.title} — Draft Brief`,
    "",
    `**Scope Readiness:** ${r.confirmedCount}/${r.totalPillars} client-confirmed` +
      (r.userEditedCount > 0 ? ` (+${r.userEditedCount} edited by you)` : "") +
      ` — **${r.isReadyToQuote ? "Ready to quote" : "NOT ready to quote"}**`,
    "",
    "## Core Brief",
  ];

  for (const pillar of PILLAR_ORDER) {
    const field = report.briefFields[pillar];
    lines.push(
      `- **${PILLAR_META[pillar].label}** _(${provenanceLabel(field.provenance)})_: ${field.value}`
    );
  }

  lines.push("", "## Deliverables Checklist");
  const confirmedDel = report.deliverablesChecklist.filter((d) => d.confirmed);
  const pendingDel = report.deliverablesChecklist.filter((d) => !d.confirmed);

  lines.push("", "### Confirmed (Client-Quoted)");
  if (confirmedDel.length === 0) {
    lines.push("- [ ] To be confirmed");
  } else {
    confirmedDel.forEach((d) => {
      lines.push(
        `- [${d.done ? "x" : " "}] ${d.text}${d.quote ? ` — _"${d.quote}"_` : ""}`
      );
    });
  }

  if (pendingDel.length > 0) {
    lines.push("", "### Pending Confirmation / Added");
    pendingDel.forEach((d) => {
      lines.push(
        `- [${d.done ? "x" : " "}] ${d.text} _(${provenanceLabel(d.provenance)})_`
      );
    });
  }

  lines.push(
    "",
    "## Original Client Request (Verbatim)",
    ...report.originalRequest.split(/\r?\n/).map((l) => `> ${l}`)
  );

  return lines.join("\n");
}

export function formatClientReply(
  report: BriefReadyReport,
  tone: ReplyTone
): string {
  const included = report.clientQuestions.filter((q) => q.included);
  const confirmedQuotes = report.items
    .filter((i) => i.status === "confirmed" && i.quote)
    .slice(0, 3)
    .map((i) => `"${i.quote}"`);

  const scopeAck =
    confirmedQuotes.length > 0
      ? `Based on your message (${confirmedQuotes.join(", ")}), `
      : "Thanks for sharing your project request. ";

  const numberedQuestions =
    included.length > 0
      ? included.map((q, idx) => `${idx + 1}. ${q.question}`).join("\n")
      : "1. Could you confirm your target timeline, deliverables list, and budget range?";

  if (tone === "friendly") {
    return [
      `Hi there!`,
      "",
      `Thanks so much for reaching out — excited to help with ${report.title}! ${scopeAck}before I put together an accurate quote and timeline, could you quickly clarify a few details?`,
      "",
      numberedQuestions,
      "",
      `Once I have those, I'll send over a clear scope summary and next steps. No rush — happy to hop on a quick 10-minute call if that's easier!`,
      "",
      `Best,`,
      `[Your Name]`,
    ].join("\n");
  }

  if (tone === "direct") {
    return [
      `Hi,`,
      "",
      `To quote ${report.title} accurately, please confirm:`,
      "",
      numberedQuestions,
      "",
      `Once confirmed, I'll share the final scope, timeline, and estimate.`,
      "",
      `Thanks,`,
      `[Your Name]`,
    ].join("\n");
  }

  // formal
  return [
    `Hello,`,
    "",
    `Thank you for your inquiry regarding ${report.title}. ${scopeAck}to ensure our proposal accurately reflects your requirements without assumptions, we kindly request clarification on the following points:`,
    "",
    numberedQuestions,
    "",
    `Upon receiving your confirmation, we will prepare a formal scope of work, schedule, and quotation for your approval.`,
    "",
    `Kind regards,`,
    `[Your Name]`,
  ].join("\n");
}

export function formatAgentMd(
  report: BriefReadyReport,
  options?: { maskPii?: boolean }
): string {
  const shouldMask = Boolean(options?.maskPii);
  const sanitize = (s: string) => (shouldMask ? maskPii(s).maskedText : s);

  const r = computeReadiness(report);
  const confirmedItems = report.items.filter(
    (i) => i.status === "confirmed" && i.provenance === "client-quoted"
  );
  const userEditedFields = PILLAR_ORDER.filter(
    (p) =>
      report.briefFields[p].provenance === "user-edited" &&
      report.briefFields[p].value.trim().length > 0 &&
      report.briefFields[p].value.trim().toLowerCase() !== "to be confirmed"
  );
  const unconfirmedItems = report.items.filter(
    (i) => i.status === "missing" || i.status === "unclear"
  );
  const confirmedDeliverables = report.deliverablesChecklist.filter(
    (d) => d.confirmed
  );

  const lines: string[] = [
    `# Project Brief — ${sanitize(report.title)}`,
    `Status: ${r.confirmedCount}/${r.totalPillars} core pillars confirmed (${
      r.isReadyToQuote ? "Ready to build" : "NOT ready to build"
    })`,
    ...(r.userEditedCount > 0
      ? [`User-Edited Pillars: ${r.userEditedCount} (not client-quoted)`]
      : []),
    "",
    "## Confirmed Scope (Quoted Evidence)",
  ];

  if (confirmedItems.length === 0) {
    lines.push("- None confirmed yet — awaiting client clarification.");
  } else {
    for (const item of confirmedItems) {
      lines.push(`- [${PILLAR_META[item.pillar].shortLabel}] ${sanitize(item.summary)}`);
      if (item.quote) {
        lines.push(`  > "${sanitize(item.quote)}"`);
      }
    }
  }

  lines.push("", "## User-Edited Additions (Not Client-Quoted)");
  if (userEditedFields.length === 0) {
    lines.push("- None.");
  } else {
    for (const pillar of userEditedFields) {
      lines.push(
        `- [${PILLAR_META[pillar].label}] ${sanitize(report.briefFields[pillar].value)} [Edited by you]`
      );
    }
  }

  lines.push("", "## DO NOT ASSUME — To Be Confirmed");
  if (unconfirmedItems.length === 0) {
    lines.push("- All 7 core pillars have been confirmed or edited.");
  } else {
    for (const item of unconfirmedItems) {
      // Skip missing pillar line if user already manually filled that pillar
      if (
        item.status === "missing" &&
        userEditedFields.includes(item.pillar)
      ) {
        continue;
      }
      const tag =
        item.provenance === "unverified-ai"
          ? " [UNVERIFIED AI — BLOCKED]"
          : item.status === "unclear"
            ? " [UNCLEAR]"
            : " [MISSING]";
      lines.push(
        `- [${PILLAR_META[item.pillar].shortLabel}] ${sanitize(item.summary)}: To be confirmed${tag}`
      );
    }
  }

  lines.push("", "## Deliverables Checklist");
  if (confirmedDeliverables.length === 0) {
    lines.push("- [ ] Confirm deliverables with client before coding");
  } else {
    for (const d of confirmedDeliverables) {
      lines.push(`- [${d.done ? "x" : " "}] ${sanitize(d.text)}`);
    }
  }

  const blockingQuestions = report.clientQuestions
    .filter((q) => q.included)
    .slice(0, 5);

  lines.push("", "## Execution Gate (Before Coding)");
  if (blockingQuestions.length === 0) {
    lines.push("- Confirm open items above before implementing unconfirmed scope.");
  } else {
    blockingQuestions.forEach((q, idx) => {
      lines.push(
        `${idx + 1}. [${q.priority.toUpperCase()}] ${sanitize(q.question)}`
      );
    });
  }

  lines.push(
    "",
    "## Instructions for AI Coding Agents",
    'Do NOT invent pages, auth, databases, timelines, copy, or pricing for any item listed under "DO NOT ASSUME". Ask the human operator before implementing unconfirmed scope.'
  );

  return lines.join("\n");
}

export function formatUpgradedPrompt(report: BriefReadyReport): string {
  const r = computeReadiness(report);
  const confirmedItems = report.items.filter(
    (i) => i.status === "confirmed" && i.provenance === "client-quoted"
  );
  const userEditedFields = PILLAR_ORDER.filter(
    (p) =>
      report.briefFields[p].provenance === "user-edited" &&
      report.briefFields[p].value.trim().length > 0 &&
      report.briefFields[p].value.trim().toLowerCase() !== "to be confirmed"
  );
  const unresolvedItems = report.items.filter(
    (i) =>
      (i.status === "unclear" || i.status === "missing") &&
      !(i.status === "missing" && userEditedFields.includes(i.pillar))
  );

  const lines: string[] = [
    `# ${report.title} — BriefReady Upgraded Brief`,
    `Readiness: ${r.confirmedCount}/${r.totalPillars} client-confirmed` +
      (r.userEditedCount > 0 ? ` (+${r.userEditedCount} confirmed by you)` : "") +
      ` — ${r.isReadyToQuote ? "Ready to build" : "NOT ready to build"}`,
    "",
    "## Confirmed Scope (Quoted from Original Request)",
  ];

  if (confirmedItems.length === 0) {
    lines.push("- None confirmed in the original request yet.");
  } else {
    for (const item of confirmedItems) {
      lines.push(`- [${PILLAR_META[item.pillar].shortLabel}] ${item.summary}`);
      if (item.quote) {
        lines.push(`  > "${item.quote}"`);
      }
    }
  }

  lines.push("", "## Confirmed via Quick-Fix / Follow-Up (Edited by You)");
  if (userEditedFields.length === 0) {
    lines.push("- None yet.");
  } else {
    for (const pillar of userEditedFields) {
      lines.push(
        `- [${PILLAR_META[pillar].label}] ${report.briefFields[pillar].value} (Edited by you)`
      );
    }
  }

  lines.push("", "## Still To Be Confirmed — DO NOT ASSUME");
  if (unresolvedItems.length === 0) {
    lines.push("- All 7 core pillars are settled (no unresolved gaps or unclear phrases).");
  } else {
    for (const item of unresolvedItems) {
      const tag =
        item.provenance === "unverified-ai"
          ? "[UNVERIFIED AI — BLOCKED]"
          : item.status === "unclear"
            ? "[UNCLEAR]"
            : "[MISSING]";
      lines.push(
        `- [${PILLAR_META[item.pillar].shortLabel}] ${item.summary} ${tag}`
      );
    }
  }

  const checklistItems = report.deliverablesChecklist.filter((d) => {
    const pendingMatch = /^del-pending-(.+)$/.exec(d.id);
    if (pendingMatch && userEditedFields.includes(pendingMatch[1] as PillarId)) {
      return false;
    }
    return true;
  });

  lines.push("", "## Deliverables Checklist");
  if (checklistItems.length === 0) {
    lines.push("- [ ] Confirm deliverables before building");
  } else {
    for (const d of checklistItems) {
      const suffix =
        d.provenance === "user-edited"
          ? " (Edited by you)"
          : d.confirmed && d.quote
            ? ` — _"${d.quote}"_`
            : "";
      lines.push(`- [${d.done ? "x" : " "}] ${d.text}${suffix}`);
    }
  }

  lines.push(
    "",
    'Do NOT invent scope for items listed under "Still To Be Confirmed".'
  );

  return lines.join("\n");
}
