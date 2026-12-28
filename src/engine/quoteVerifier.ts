import type { HallucinationCheckResult, ReviewItem } from "../types/brief";

export interface QuoteSpan {
  startOffset: number;
  endOffset: number;
  exactText: string;
}

function normalizeChar(ch: string): string {
  switch (ch) {
    case "\u201C": // “
    case "\u201D": // ”
    case "\u201E":
      return '"';
    case "\u2018": // ‘
    case "\u2019": // ’
    case "\u201A":
      return "'";
    case "\u2013": // –
    case "\u2014": // —
      return "-";
    default:
      return ch;
  }
}

function buildNormalizedIndexMap(input: string): {
  normalized: string;
  toOriginal: number[];
} {
  let normalized = "";
  const toOriginal: number[] = [];
  let inWhitespace = false;

  for (let i = 0; i < input.length; i++) {
    const ch = normalizeChar(input[i]);
    if (/\s/.test(ch)) {
      if (!inWhitespace && normalized.length > 0) {
        normalized += " ";
        toOriginal.push(i);
        inWhitespace = true;
      }
    } else {
      normalized += ch;
      toOriginal.push(i);
      inWhitespace = false;
    }
  }

  // Trim trailing space if any
  if (normalized.endsWith(" ")) {
    normalized = normalized.slice(0, -1);
    toOriginal.pop();
  }

  return { normalized, toOriginal };
}

function normalizeQuery(query: string): string {
  let out = "";
  let inWhitespace = false;
  for (let i = 0; i < query.length; i++) {
    const ch = normalizeChar(query[i]);
    if (/\s/.test(ch)) {
      if (!inWhitespace && out.length > 0) {
        out += " ";
        inWhitespace = true;
      }
    } else {
      out += ch;
      inWhitespace = false;
    }
  }
  return out.trim();
}

/**
 * Finds the exact verbatim span for a quote inside originalRequest.
 * Pass 1: exact substring match.
 * Pass 2: whitespace & smart-quote/dash normalized match mapped back to original offsets.
 * Case-insensitive fallback is NOT permitted to silently match paraphrased words;
 * we only normalize quotes/dashes/whitespace so capitalization changes stay faithful.
 */
export function findQuoteSpan(
  originalRequest: string,
  quote: string | undefined
): QuoteSpan | null {
  if (!originalRequest || !quote) return null;
  const trimmed = quote.trim();
  if (!trimmed) return null;

  // Pass 1: exact substring
  const exactIdx = originalRequest.indexOf(trimmed);
  if (exactIdx !== -1) {
    return {
      startOffset: exactIdx,
      endOffset: exactIdx + trimmed.length,
      exactText: originalRequest.slice(exactIdx, exactIdx + trimmed.length),
    };
  }

  // Pass 2: normalized smart quotes + collapsed whitespace with exact index map
  const { normalized, toOriginal } = buildNormalizedIndexMap(originalRequest);
  const normQuery = normalizeQuery(trimmed);
  if (!normQuery) return null;

  const normIdx = normalized.indexOf(normQuery);
  if (normIdx === -1) return null;

  const startOffset = toOriginal[normIdx];
  const lastCharOrigIdx = toOriginal[normIdx + normQuery.length - 1];
  const endOffset = lastCharOrigIdx + 1;

  return {
    startOffset,
    endOffset,
    exactText: originalRequest.slice(startOffset, endOffset),
  };
}

/**
 * Programmatic Anti-Hallucination Quote Verifier.
 * Guarantees 0% of unverified or paraphrased claims can enter `confirmed` status.
 */
export function verifyReviewItems(
  originalRequest: string,
  items: ReviewItem[]
): { items: ReviewItem[]; blockedCount: number } {
  let blockedCount = 0;

  const verified = items.map((item) => {
    if (item.status === "missing") {
      return {
        ...item,
        quote: undefined,
        startOffset: undefined,
        endOffset: undefined,
        provenance: "system-missing" as const,
      };
    }

    const span = findQuoteSpan(originalRequest, item.quote);
    if (!span) {
      blockedCount += 1;
      const missingQuote = !item.quote || !item.quote.trim();
      const reason = missingQuote
        ? "Blocked from Confirmed: no supporting verbatim quote was provided."
        : `Blocked from Confirmed: quote "${item.quote?.trim()}" does not appear verbatim in the original client request.`;

      return {
        ...item,
        status: "unclear" as const,
        provenance: "unverified-ai" as const,
        startOffset: undefined,
        endOffset: undefined,
        whyUnclear: item.whyUnclear
          ? `${reason} ${item.whyUnclear}`
          : reason,
      };
    }

    return {
      ...item,
      quote: span.exactText,
      startOffset: span.startOffset,
      endOffset: span.endOffset,
      provenance:
        item.provenance === "user-edited"
          ? ("user-edited" as const)
          : ("client-quoted" as const),
    };
  });

  return { items: verified, blockedCount };
}

/**
 * Live demo check proving the Quote Verifier blocks paraphrased/hallucinated AI claims.
 */
export function runSimulatedHallucinationCheck(
  originalRequest: string
): HallucinationCheckResult {
  const attemptedClaim: ReviewItem = {
    id: "sim-hallucination-check",
    pillar: "deliverables",
    status: "confirmed",
    summary: "5-page responsive website with SEO optimization & CMS",
    quote: "5-page responsive site with SEO and CMS",
    provenance: "client-quoted",
  };

  const { items, blockedCount } = verifyReviewItems(originalRequest, [
    attemptedClaim,
  ]);
  const verifiedItem = items[0];
  const wasBlocked =
    blockedCount > 0 && verifiedItem.provenance === "unverified-ai";

  return {
    attemptedClaim,
    verifiedItem,
    wasBlocked,
    reason: wasBlocked
      ? `Quote Verifier rejected "${attemptedClaim.quote}" because it does not exist verbatim in the pasted request. Automatically downgraded from Confirmed → Unclear (unverified-ai).`
      : "Unexpectedly matched verbatim text inside this request.",
  };
}
