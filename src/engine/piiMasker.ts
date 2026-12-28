import type { PiiMaskResult, PiiMatch } from "../types/brief";

interface RawCandidate {
  type: PiiMatch["type"];
  original: string;
  start: number;
  end: number;
}

const URL_REGEX = /\b(?:https?:\/\/[^\s<>()"']+|www\.[^\s<>()"']+\.[A-Za-z]{2,}[^\s<>()"']*)/gi;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// Matches international or local phone numbers (at least 7 digits, allows +, (), spaces, dashes, dots)
const PHONE_REGEX =
  /(?<![\w$€£₹])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{2,4}[\s.-]\d{3,4}(?:[\s.-]\d{2,4})?(?![\w])/g;
// Matches labeled personal names like "Client: Alex Rivera", "From: Maya Lin", "Contact: Ravi Patel", "Hi, I'm Sarah"
const LABELED_NAME_REGEX =
  /\b(?:Client|From|Contact|Name)\s*:\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/g;
const INTRO_NAME_REGEX = /\b(?:I['’]m|my name is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/gi;

function looksLikePhone(str: string): boolean {
  const digits = str.replace(/\D/g, "");
  // Exclude dates like 2026-05-01 or tiny numbers
  if (/^\d{4}-\d{2}-\d{2}$/.test(str.trim())) return false;
  if (digits.length < 7 || digits.length > 15) return false;
  // Require at least one separator or leading +
  if (!/[\s.()+-]/.test(str)) return false;
  return true;
}

export function maskPii(text: string): PiiMaskResult {
  if (!text) {
    return { maskedText: "", matches: [], count: 0 };
  }

  const candidates: RawCandidate[] = [];

  for (const m of text.matchAll(URL_REGEX)) {
    if (m.index === undefined) continue;
    // Trim trailing punctuation like period or comma
    const cleaned = m[0].replace(/[.,;:!?)]+$/, "");
    if (cleaned.length > 0) {
      candidates.push({
        type: "URL",
        original: cleaned,
        start: m.index,
        end: m.index + cleaned.length,
      });
    }
  }

  for (const m of text.matchAll(EMAIL_REGEX)) {
    if (m.index === undefined) continue;
    candidates.push({
      type: "EMAIL",
      original: m[0],
      start: m.index,
      end: m.index + m[0].length,
    });
  }

  for (const m of text.matchAll(PHONE_REGEX)) {
    if (m.index === undefined) continue;
    const raw = m[0].trim();
    if (!looksLikePhone(raw)) continue;
    const leadingTrim = m[0].indexOf(raw);
    const start = m.index + leadingTrim;
    candidates.push({
      type: "PHONE",
      original: raw,
      start,
      end: start + raw.length,
    });
  }

  for (const m of text.matchAll(LABELED_NAME_REGEX)) {
    if (m.index === undefined) continue;
    const captured = m[1];
    if (!captured) continue;
    const rel = m[0].indexOf(captured);
    const start = m.index + rel;
    // Skip if captured looks like an email domain or keyword
    if (captured.includes("@") || /^(?:http|www)/i.test(captured)) continue;
    candidates.push({
      type: "NAME",
      original: captured,
      start,
      end: start + captured.length,
    });
  }

  for (const m of text.matchAll(INTRO_NAME_REGEX)) {
    if (m.index === undefined) continue;
    const captured = m[1];
    if (!captured) continue;
    // Require first letter capitalized in original text so "i'm building" isn't flagged
    if (!/^[A-Z]/.test(captured)) continue;
    const rel = m[0].indexOf(captured);
    const start = m.index + rel;
    candidates.push({
      type: "NAME",
      original: captured,
      start,
      end: start + captured.length,
    });
  }

  // Deduplicate overlaps by preferring higher-specificity order: EMAIL > URL > PHONE > NAME
  const priority: Record<PiiMatch["type"], number> = {
    EMAIL: 4,
    URL: 3,
    PHONE: 2,
    NAME: 1,
  };

  candidates.sort((a, b) => {
    const pDiff = priority[b.type] - priority[a.type];
    if (pDiff !== 0) return pDiff;
    return a.start - b.start;
  });

  const accepted: RawCandidate[] = [];
  for (const c of candidates) {
    const overlaps = accepted.some((a) => c.start < a.end && c.end > a.start);
    if (!overlaps) accepted.push(c);
  }

  // Sort left-to-right for stable numbering and substitution
  accepted.sort((a, b) => a.start - b.start);

  const counters: Record<PiiMatch["type"], number> = {
    EMAIL: 0,
    URL: 0,
    PHONE: 0,
    NAME: 0,
  };
  const seenTokenByValue = new Map<string, string>();
  const matches: PiiMatch[] = [];

  let maskedText = "";
  let cursor = 0;

  for (const c of accepted) {
    const key = `${c.type}:${c.original}`;
    let token = seenTokenByValue.get(key);
    if (!token) {
      counters[c.type] += 1;
      token = `[${c.type}_${counters[c.type]}]`;
      seenTokenByValue.set(key, token);
    }

    matches.push({
      type: c.type,
      token,
      original: c.original,
      start: c.start,
      end: c.end,
    });

    maskedText += text.slice(cursor, c.start) + token;
    cursor = c.end;
  }

  maskedText += text.slice(cursor);

  return {
    maskedText,
    matches,
    count: matches.length,
  };
}

export function unmaskPii(text: string, matches: PiiMatch[]): string {
  if (!text || matches.length === 0) return text;
  let result = text;
  const uniqueTokens = new Map<string, string>();
  for (const m of matches) {
    uniqueTokens.set(m.token, m.original);
  }
  for (const [token, original] of uniqueTokens.entries()) {
    result = result.split(token).join(original);
  }
  return result;
}
