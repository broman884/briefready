import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefReadyReport,
  type ClientQuestion,
  type DeliverableItem,
  type FollowUpTurn,
  type PillarId,
  type ReviewItem,
} from "../types/brief";
import { analyzeDeterministic } from "./deterministic";
import { computeReadiness } from "./exporters";
import { verifyReviewItems } from "./quoteVerifier";

export interface FollowUpResult {
  report: BriefReadyReport;
  resolvedPillars: PillarId[];
  summary: string;
}

function uncheckMissingQuestions(
  questions: ClientQuestion[],
  items: ReviewItem[],
  pillar: PillarId
): ClientQuestion[] {
  const missingIds = new Set<string>([`missing-${pillar}`]);
  for (const item of items) {
    if (item.pillar === pillar && item.status === "missing") {
      missingIds.add(item.id);
    }
  }

  return questions.map((q) =>
    missingIds.has(q.linkedItemId) ? { ...q, included: false } : q
  );
}

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/**
 * Resolves a single pillar using a user-selected Quick-Pick option.
 * Strictly stamps provenance as "user-edited" (never "client-quoted")
 * and appends no fabricated quote to report.items.
 */
export function applyQuickPick(
  report: BriefReadyReport,
  pillar: PillarId,
  value: string
): BriefReadyReport {
  const trimmed = value.trim();
  if (!trimmed) return report;

  return {
    ...report,
    briefFields: {
      ...report.briefFields,
      [pillar]: {
        value: trimmed,
        provenance: "user-edited",
      },
    },
    clientQuestions: uncheckMissingQuestions(
      report.clientQuestions,
      report.items,
      pillar
    ),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Extracts concrete verbatim details from a conversational follow-up message.
 * Any resolved pillar or added deliverable is stamped "user-edited" (never
 * falsely promoted to "client-quoted" from the original locked request).
 */
export function applyFollowUpMessage(
  report: BriefReadyReport,
  followUpText: string
): FollowUpResult {
  const trimmed = followUpText.trim();
  const timestamp = new Date().toISOString();
  const turnId = `fu-${Date.now().toString(36)}-${(report.followUps?.length ?? 0) + 1}`;

  if (!trimmed) {
    const readiness = computeReadiness(report);
    const missingHints = PILLAR_ORDER.filter(
      (p) =>
        readiness.pillarStates[p] === "missing" ||
        readiness.pillarStates[p] === "unclear"
    )
      .slice(0, 2)
      .map((p) => PILLAR_META[p].shortLabel);

    const summary =
      missingHints.length > 0
        ? `No details entered yet — try clarifying ${missingHints.join(" or ")}.`
        : "No details entered yet — all 7 pillars are already settled.";

    return {
      report,
      resolvedPillars: [],
      summary,
    };
  }

  const analysis = analyzeDeterministic(trimmed);
  const { items: verifiedItems } = verifyReviewItems(trimmed, analysis.items);

  const confirmedByPillar = new Map<PillarId, ReviewItem[]>();
  for (const item of verifiedItems) {
    if (
      item.status === "confirmed" &&
      item.provenance === "client-quoted" &&
      item.quote &&
      item.quote.trim().length > 0
    ) {
      const list = confirmedByPillar.get(item.pillar) ?? [];
      list.push(item);
      confirmedByPillar.set(item.pillar, list);
    }
  }

  const resolvedPillars = PILLAR_ORDER.filter((pillar) =>
    confirmedByPillar.has(pillar)
  );

  const nextBriefFields = { ...report.briefFields };
  let nextQuestions = report.clientQuestions;

  for (const pillar of resolvedPillars) {
    const pillarItems = confirmedByPillar.get(pillar) ?? [];
    const uniqueQuotes = Array.from(
      new Set(
        pillarItems
          .map((item) => item.quote?.trim())
          .filter((quote): quote is string => Boolean(quote))
      )
    ).map(capitalize);

    nextBriefFields[pillar] = {
      value: uniqueQuotes.join(" · "),
      provenance: "user-edited",
    };

    nextQuestions = uncheckMissingQuestions(nextQuestions, report.items, pillar);
  }

  // Add newly mentioned deliverables/features marked user-edited & unconfirmed
  const existingDeliverableKeys = new Set(
    report.deliverablesChecklist.map((d) => d.text.trim().toLowerCase())
  );
  const addedDeliverables: DeliverableItem[] = [];
  let addCounter = 0;

  for (const item of verifiedItems) {
    if (
      (item.pillar !== "deliverables" && item.pillar !== "features") ||
      item.status !== "confirmed" ||
      item.provenance !== "client-quoted" ||
      !item.quote
    ) {
      continue;
    }

    const label = capitalize(item.quote.trim());
    const key = label.toLowerCase();
    if (existingDeliverableKeys.has(key)) continue;

    existingDeliverableKeys.add(key);
    addCounter += 1;
    addedDeliverables.push({
      id: `del-${turnId}-${addCounter}`,
      text: label,
      confirmed: false,
      done: false,
      quote: item.quote.trim(),
      provenance: "user-edited",
    });
  }

  const draftUpdated: BriefReadyReport = {
    ...report,
    briefFields: nextBriefFields,
    deliverablesChecklist:
      addedDeliverables.length > 0
        ? [...report.deliverablesChecklist, ...addedDeliverables]
        : report.deliverablesChecklist,
    clientQuestions: nextQuestions,
    updatedAt: timestamp,
  };

  const readiness = computeReadiness(draftUpdated);

  let summary: string;
  if (resolvedPillars.length > 0) {
    const labels = resolvedPillars
      .map((p) => PILLAR_META[p].shortLabel)
      .join(", ");
    const noun = resolvedPillars.length === 1 ? "pillar" : "pillars";
    summary = `Updated ${resolvedPillars.length} ${noun} (${labels}) — now ${readiness.settledCount}/${readiness.totalPillars} settled.`;
  } else {
    const unresolved = PILLAR_ORDER.filter(
      (p) => readiness.pillarStates[p] === "missing"
    );
    const fallbackUnresolved =
      unresolved.length > 0
        ? unresolved
        : PILLAR_ORDER.filter((p) => readiness.pillarStates[p] === "unclear");
    const targetLabels = fallbackUnresolved
      .slice(0, 2)
      .map((p) => PILLAR_META[p].shortLabel);

    summary =
      targetLabels.length > 0
        ? `No new concrete facts detected — try clarifying ${targetLabels.join(" or ")} (e.g., a date, budget, deliverable, or who provides assets).`
        : "No new concrete facts detected — all 7 pillars are already settled.";
  }

  const turn: FollowUpTurn = {
    id: turnId,
    userText: trimmed,
    summary,
    resolvedPillars,
    timestamp,
  };

  const updatedReport: BriefReadyReport = {
    ...draftUpdated,
    followUps: [...(report.followUps ?? []), turn],
  };

  return {
    report: updatedReport,
    resolvedPillars,
    summary,
  };
}
