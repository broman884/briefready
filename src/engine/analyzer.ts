import {
  PILLAR_META,
  PILLAR_ORDER,
  type BriefFieldState,
  type BriefReadyReport,
  type ClientQuestion,
  type DeliverableItem,
  type PiiMaskResult,
  type PillarId,
  type ReviewItem,
} from "../types/brief";
import { analyzeDeterministic } from "./deterministic";
import { extractWithGemini } from "./llmClient";
import { maskPii, unmaskPii } from "./piiMasker";
import { findQuoteSpan, verifyReviewItems } from "./quoteVerifier";

export interface AnalyzeOptions {
  maskPii: boolean;
  geminiApiKey?: string;
  preferLlm?: boolean;
  useFirebaseAi?: boolean;
}

export interface AnalyzeOutput {
  report: BriefReadyReport;
  piiResult: PiiMaskResult;
  fallbackNotice?: string;
}

function buildBriefFields(items: ReviewItem[]): Record<PillarId, BriefFieldState> {
  const fields = {} as Record<PillarId, BriefFieldState>;

  for (const pillar of PILLAR_ORDER) {
    const confirmed = items.filter(
      (i) =>
        i.pillar === pillar &&
        i.status === "confirmed" &&
        i.provenance === "client-quoted"
    );

    if (confirmed.length > 0) {
      const uniqueQuotes = Array.from(
        new Set(
          confirmed
            .map((c) => c.quote?.trim())
            .filter((q): q is string => Boolean(q))
        )
      ).map((q) => q.charAt(0).toUpperCase() + q.slice(1));
      fields[pillar] = {
        value: uniqueQuotes.join(" · "),
        provenance: "client-quoted",
      };
    } else {
      fields[pillar] = {
        value: "To be confirmed",
        provenance: "system-missing",
      };
    }
  }

  return fields;
}

function dedupeVerifiedItems(items: ReviewItem[]): ReviewItem[] {
  const seen = new Set<string>();
  const result: ReviewItem[] = [];
  for (const item of items) {
    const basis = (item.quote ?? item.summary).trim().toLowerCase();
    const key = `${item.pillar}|${item.status}|${basis}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function ensureAllPillarsRepresented(items: ReviewItem[]): ReviewItem[] {
  const result = [...items];
  for (const pillar of PILLAR_ORDER) {
    const hasConfirmed = result.some(
      (i) => i.pillar === pillar && i.status === "confirmed"
    );
    const hasMissing = result.some(
      (i) => i.pillar === pillar && i.status === "missing"
    );
    if (!hasConfirmed && !hasMissing) {
      result.push({
        id: `missing-${pillar}`,
        pillar,
        status: "missing",
        summary: PILLAR_META[pillar].missingSummary,
        provenance: "system-missing",
      });
    }
  }
  return result;
}

function friendlyFallbackReason(err: unknown): string {
  const msg = err instanceof Error ? err.message : "Network or service error";
  if (/PERMISSION_DENIED|AI Logic|not enabled|403/i.test(msg)) {
    return "Firebase AI Logic is not yet enabled on this project — used Local Offline Mode seamlessly.";
  }
  if (/timeout/i.test(msg)) {
    return "Gemini request timed out — used Local Offline Mode seamlessly.";
  }
  return `Gemini unavailable (${msg}) — used Local Offline Mode seamlessly.`;
}

export async function analyzeRequest(
  originalRequest: string,
  options: AnalyzeOptions
): Promise<AnalyzeOutput> {
  const piiResult = options.maskPii
    ? maskPii(originalRequest)
    : { maskedText: originalRequest, matches: [], count: 0 };

  const textForEngine = options.maskPii ? piiResult.maskedText : originalRequest;

  let title: string;
  let rawItems: ReviewItem[];
  let rawDeliverables: DeliverableItem[];
  let rawQuestions: ClientQuestion[];
  let rawQuickPicks: Partial<Record<PillarId, string[]>> | undefined;
  let truncatedWarning: string | undefined;
  let analysisMode: BriefReadyReport["analysisMode"] = "local-deterministic";
  let fallbackNotice: string | undefined;

  const hasCustomKey = Boolean(
    options.geminiApiKey && options.geminiApiKey.trim().length > 0
  );
  const canTryLlm = Boolean(options.preferLlm) && Boolean(originalRequest.trim());

  if (canTryLlm) {
    try {
      if (hasCustomKey && options.geminiApiKey) {
        const llm = await extractWithGemini(textForEngine, options.geminiApiKey);
        title = llm.title;
        rawItems = llm.items;
        rawDeliverables = llm.deliverablesChecklist;
        rawQuestions = llm.clientQuestions;
        rawQuickPicks = llm.quickPicks;
        analysisMode = "llm-verified";
      } else if (options.useFirebaseAi !== false) {
        // Dynamic import keeps Node unit tests clean when preferLlm is false
        const { extractWithFirebaseAi, isFirebaseAiConfigured } = await import(
          "./firebaseAi"
        );
        if (!isFirebaseAiConfigured()) {
          throw new Error("Firebase AI Logic config is missing.");
        }
        const llm = await extractWithFirebaseAi(textForEngine);
        title = llm.title;
        rawItems = llm.items;
        rawDeliverables = llm.deliverablesChecklist;
        rawQuestions = llm.clientQuestions;
        rawQuickPicks = llm.quickPicks;
        analysisMode = "llm-verified";
      } else {
        throw new Error("No LLM backend enabled.");
      }
    } catch (err) {
      fallbackNotice = friendlyFallbackReason(err);
      const local = analyzeDeterministic(originalRequest);
      title = local.title;
      rawItems = local.items;
      rawDeliverables = local.deliverablesChecklist;
      rawQuestions = local.clientQuestions;
      truncatedWarning = local.truncatedWarning;
      analysisMode = "local-deterministic";
    }
  } else {
    const local = analyzeDeterministic(originalRequest);
    title = local.title;
    rawItems = local.items;
    rawDeliverables = local.deliverablesChecklist;
    rawQuestions = local.clientQuestions;
    truncatedWarning = local.truncatedWarning;
  }

  // If LLM ran on masked text, unmask back to original before programmatic Quote Verification
  if (analysisMode === "llm-verified" && options.maskPii && piiResult.matches.length > 0) {
    title = unmaskPii(title, piiResult.matches);
    rawItems = rawItems.map((item) => ({
      ...item,
      summary: unmaskPii(item.summary, piiResult.matches),
      quote: item.quote ? unmaskPii(item.quote, piiResult.matches) : undefined,
      whyUnclear: item.whyUnclear
        ? unmaskPii(item.whyUnclear, piiResult.matches)
        : undefined,
    }));
    rawDeliverables = rawDeliverables.map((d) => ({
      ...d,
      text: unmaskPii(d.text, piiResult.matches),
      quote: d.quote ? unmaskPii(d.quote, piiResult.matches) : undefined,
    }));
    rawQuestions = rawQuestions.map((q) => ({
      ...q,
      question: unmaskPii(q.question, piiResult.matches),
    }));
    if (rawQuickPicks) {
      const unmasked: Partial<Record<PillarId, string[]>> = {};
      for (const [k, list] of Object.entries(rawQuickPicks)) {
        if (Array.isArray(list)) {
          unmasked[k as PillarId] = list.map((s) =>
            unmaskPii(s, piiResult.matches)
          );
        }
      }
      rawQuickPicks = unmasked;
    }
  }

  // Run mandatory programmatic Quote Verifier on every single item against originalRequest
  const { items: verifiedItems, blockedCount } = verifyReviewItems(
    originalRequest,
    rawItems
  );

  // Verify deliverable quotes as well
  const verifiedDeliverables: DeliverableItem[] = rawDeliverables.map((d) => {
    if (!d.confirmed) return d;
    const span = findQuoteSpan(originalRequest, d.quote);
    if (!span) {
      return {
        ...d,
        confirmed: false,
        quote: undefined,
        provenance: "unverified-ai" as const,
      };
    }
    return {
      ...d,
      quote: span.exactText,
      provenance: "client-quoted" as const,
    };
  });

  const dedupedItems = dedupeVerifiedItems(verifiedItems);
  const completeItems = ensureAllPillarsRepresented(dedupedItems);
  const briefFields = buildBriefFields(completeItems);

  const report: BriefReadyReport = {
    id: `br-${Date.now().toString(36)}`,
    title,
    originalRequest,
    analysisMode,
    piiMasked: options.maskPii,
    piiCount: piiResult.count,
    items: completeItems,
    briefFields,
    deliverablesChecklist: verifiedDeliverables,
    clientQuestions: rawQuestions,
    quickPicks: rawQuickPicks,
    truncatedWarning,
    blockedHallucinationCount: blockedCount,
    updatedAt: new Date().toISOString(),
  };

  return { report, piiResult, fallbackNotice };
}
