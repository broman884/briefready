import { VAGUE_LEXICON } from "../data/vagueLexicon";
import {
  PILLAR_META,
  PILLAR_ORDER,
  type ClientQuestion,
  type DeliverableItem,
  type PillarId,
  type ReviewItem,
} from "../types/brief";

export const SOFT_LENGTH_WARNING = 8000;
export const HARD_LENGTH_CAP = 25000;

export interface DeterministicAnalysisResult {
  title: string;
  items: ReviewItem[];
  deliverablesChecklist: DeliverableItem[];
  clientQuestions: ClientQuestion[];
  truncatedWarning?: string;
}

interface PatternRule {
  pillar: PillarId;
  regex: RegExp;
  summarize: (match: string) => string;
  deliverable?: boolean;
}

const GOAL_PATTERNS: PatternRule[] = [
  {
    pillar: "goal",
    regex:
      /\b(?:build|create|make|develop|design|launch|ship)\s+(?:a|an|the|our|my)?\s*(?:[\w'-]+\s+){0,5}?(?:website|site|web app|app|dashboard|landing page|platform|portal|store|shop|blog|portfolio|redesign|MVP)\b(?:\s+(?:for|to)\s+[^.,;\n!?]{2,45})?/gi,
    summarize: (m) => `Explicit goal: ${cleanSnippet(m)}`,
  },
  {
    pillar: "goal",
    regex:
      /\b(?:redesign|revamp|rebuild|refresh|update)\s+(?:our|my|the)\s+(?:[\w'-]+\s+){0,3}?(?:landing page|website|site|homepage|app|dashboard|store|product)\b/gi,
    summarize: (m) => `Explicit redesign goal: ${cleanSnippet(m)}`,
  },
  {
    pillar: "goal",
    regex:
      /\b(?:need|want)\s+(?:a|an|to\s+add)\s+(?:[\w'-]+\s+){0,6}?(?:dashboard|website|landing page|app|portal|tool|store|page|screen|feature)(?:\s+(?:for|to)\s+[^.,;\n!?]{2,45})?/gi,
    summarize: (m) => `Stated request: ${cleanSnippet(m)}`,
  },
];

const DELIVERABLE_PATTERNS: PatternRule[] = [
  {
    pillar: "deliverables",
    regex: /\b\d{1,3}\s*(?:-|\s)?\s*(?:pages?|screens?|views?|templates?|emails?|mockups?|wireframes?)\b/gi,
    summarize: (m) => `Deliverable count stated: ${cleanSnippet(m)}`,
    deliverable: true,
  },
  {
    pillar: "deliverables",
    regex: /\b(?:a|an|the|our)?\s*weekly\s+[\w\s'-]{2,28}\s+screen\b/gi,
    summarize: (m) => `Screen deliverable: ${cleanSnippet(m)}`,
    deliverable: true,
  },
  {
    pillar: "deliverables",
    regex: /\b(?:landing page|homepage|home page|pricing table|pricing page|contact page|about page|checkout page|booking page|menu|admin panel|dashboard|portfolio|blog|online store|e-commerce store|web app|mobile app|iOS app|Android app|website|site|newsletter|pitch deck|logo)\b/gi,
    summarize: (m) => `Deliverable: ${capitalize(cleanSnippet(m))}`,
    deliverable: true,
  },
];

const FEATURE_PATTERNS: PatternRule[] = [
  {
    pillar: "features",
    regex:
      /\b(?:contact form|signup form|sign-up form|login|authentication|auth|user accounts?|push notifications?|email notifications?|task tracking|tracking\s+\d+\s+team members'?\s+tasks|search bar|search|filters?|filtering|sorting|dark mode|light mode|payments?|stripe|paypal|checkout|cart|booking system|calendar|scheduling|chat|messaging|file upload|export(?:\s+to\s+(?:csv|pdf))?|analytics|dashboard charts|maps?|geolocation|newsletter signup|pricing table|FAQ|testimonials|gallery|reviews?|comments?|ratings?|multi-language|translations?|role-based access|permissions|API integration|webhook|CMS|blog editor|drag[- ]and[- ]drop|offline mode|streak tracking)\b/gi,
    summarize: (m) => `Feature stated: ${capitalize(cleanSnippet(m))}`,
  },
];

const CONTENT_PATTERNS: PatternRule[] = [
  {
    pillar: "content_assets",
    regex:
      /\b(?:keep\s+(?:our|the)\s+(?:current|existing)\s+[\w\s,&-]{2,35}|must\s+match\s+(?:our|the)\s+existing\s+[\w\s,&-]{2,35}|use\s+(?:our|the)\s+(?:current|existing)\s+[\w\s,&-]{2,35}|(?:we|i)\s+(?:will|'ll)\s+(?:provide|supply|send|share)\s+[\w\s,&-]{2,40}|brand\s+guidelines\s+(?:attached|ready|available))\b/gi,
    summarize: (m) => `Asset/brand direction: ${cleanSnippet(m)}`,
  },
  {
    pillar: "content_assets",
    regex:
      /\b(?:(?:client|they|she|he|we|i)(?:'ll|\s+(?:will|can))?\s+(?:provide|provides|supply|supplies|send|sends|share|shares|write|writes|draft|drafts|handle|handles)\s+(?:the\s+|our\s+|their\s+|final\s+|all\s+)?(?:photos?|images?|copy|text|content|assets?|logos?|brand\s+guidelines)(?:\s+(?:and|&)\s+(?:photos?|images?|copy|text|content|assets?|logos?))?|(?:photos?|images?|copy|assets?|logos?)\s+(?:are\s+)?ready)\b/gi,
    summarize: (m) => `Asset/copy ownership: ${cleanSnippet(m)}`,
  },
];

const TIMELINE_EXPLICIT_PATTERNS: PatternRule[] = [
  {
    pillar: "timeline",
    regex:
      /\b(?:by|before|on|deadline|due|launch(?:ing)?(?:\s+on)?)\s+(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/gi,
    summarize: (m) => `Explicit date: ${cleanSnippet(m)}`,
  },
  {
    pillar: "timeline",
    regex:
      /\b(?:(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+\d{4})?|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/gi,
    summarize: (m) => `Explicit date: ${cleanSnippet(m)}`,
  },
  {
    pillar: "timeline",
    regex: /\b(?:by|before|on)\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/gi,
    summarize: (m) => `Explicit weekday target: ${cleanSnippet(m)}`,
  },
  {
    pillar: "timeline",
    regex: /\b(?:in|within)\s+\d{1,3}\s+(?:business\s+)?(?:days?|weeks?|months?)\b/gi,
    summarize: (m) => `Stated duration: ${cleanSnippet(m)}`,
  },
  {
    pillar: "timeline",
    regex: /\b\d{1,3}\s+(?:business\s+)?(?:days?|weeks?|months?)\b/gi,
    summarize: (m) => `Stated duration: ${cleanSnippet(m)}`,
  },
];

const BUDGET_CONSTRAINTS_PATTERNS: PatternRule[] = [
  {
    pillar: "budget_constraints",
    regex:
      /\b(?:fixed\s+)?budget(?:\s+(?:is|of|:))?\s*(?:[$€£₹]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*[kK])?|\b(?:USD|EUR|GBP|INR)\s*\d[\d,]*(?:\s*[kK])?\b)/gi,
    summarize: (m) => `Explicit budget figure: ${cleanSnippet(m)}`,
  },
  {
    pillar: "budget_constraints",
    regex: /(?:[$€£₹]\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*[kK])?|\b(?:USD|EUR|GBP|INR)\s*\d[\d,]*(?:\s*[kK])?\b)/g,
    summarize: (m) => `Explicit budget figure: ${cleanSnippet(m)}`,
  },
  {
    pillar: "budget_constraints",
    regex: /\b\d{1,5}\s+(?:team\s+members?|users?|employees?|seats?|admins?|clients?)\b/gi,
    summarize: (m) => `Scale constraint: ${cleanSnippet(m)}`,
  },
  {
    pillar: "budget_constraints",
    regex:
      /\b(?:iOS(?:\s+app)?|Android(?:\s+app)?|React(?:\.js)?|Next\.js|Vue|Angular|Svelte|WordPress|Webflow|Shopify|Framer|Flutter|React\s+Native|Firebase|Supabase|Postgres(?:QL)?|Node\.js|Python|Tailwind|no\s+backend|static\s+site|must\s+match\s+(?:our|the)\s+existing\s+dark\s+theme|WCAG\s+AA|GDPR|HIPAA)\b/gi,
    summarize: (m) => `Platform/tech constraint: ${cleanSnippet(m)}`,
  },
];

const DOD_PATTERNS: PatternRule[] = [
  {
    pillar: "definition_of_done",
    regex:
      /\b(?:\d+\s+rounds?\s+of\s+revisions?(?:\s+included)?(?:\s+before\s+[\w\s]+)?|TestFlight\s+handoff|source\s+code\s+handoff|Figma\s+(?:files?|handoff)|deploy(?:ed)?\s+to\s+[\w.-]+|live\s+on\s+[\w.-]+|App\s+Store\s+submission|Google\s+Play\s+submission|sign[- ]off|QA\s+testing|hand\s?off\s+documentation)\b/gi,
    summarize: (m) => `Handoff / done criteria: ${cleanSnippet(m)}`,
  },
  {
    pillar: "definition_of_done",
    regex:
      /\b(?:\d+\s+(?:revision\s+rounds?|revisions?)|hand(?:ing)?\s?off\s+(?:the\s+)?source\s+code)\b/gi,
    summarize: (m) => `Handoff / done criteria: ${cleanSnippet(m)}`,
  },
];

function cleanSnippet(s: string): string {
  return s.replace(/\s+/g, " ").trim().replace(/^[,\s.:;-]+|[,\s.:;-]+$/g, "");
}

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function deriveTitle(text: string): string {
  const firstLine = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(
      (l) =>
        l.length > 4 &&
        !/^(?:client|from|current site|contact|subject)\s*:/i.test(l)
    );

  if (!firstLine) return "Untitled Client Request";

  const lowered = firstLine.toLowerCase();
  if (lowered.includes("bakery")) return "Bakery Website";
  if (lowered.includes("landing page") && lowered.includes("redesign")) {
    return "Landing Page Redesign";
  }
  if (lowered.includes("dashboard") && lowered.includes("task")) {
    return "Team Task Dashboard";
  }
  if (lowered.includes("push notifications") || lowered.includes("workout streak")) {
    return "Mobile Feature Add-on";
  }

  // Generic concise title from first 6 words
  const words = firstLine
    .replace(/^(?:hi|hello|hey)[,!\s]+/i, "")
    .replace(/[^A-Za-z0-9\s'-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 6);
  const title = words.join(" ").trim();
  return title.length > 2 ? capitalize(title) : "Client Project Request";
}

function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

export function analyzeDeterministic(rawText: string): DeterministicAnalysisResult {
  const original = rawText ?? "";
  let truncatedWarning: string | undefined;
  let text = original;

  if (original.length > HARD_LENGTH_CAP) {
    text = original.slice(0, HARD_LENGTH_CAP);
    truncatedWarning = `Input exceeded ${HARD_LENGTH_CAP.toLocaleString()} characters; analyzed the first ${HARD_LENGTH_CAP.toLocaleString()} characters for responsiveness.`;
  } else if (original.length > SOFT_LENGTH_WARNING) {
    truncatedWarning = `Large request (${original.length.toLocaleString()} characters). Review spans carefully for any secondary clauses.`;
  }

  if (!text.trim()) {
    const emptyItems: ReviewItem[] = PILLAR_ORDER.map((pillar) => ({
      id: `missing-${pillar}`,
      pillar,
      status: "missing",
      summary: PILLAR_META[pillar].missingSummary,
      provenance: "system-missing",
    }));

    return {
      title: "Untitled Client Request",
      items: emptyItems,
      deliverablesChecklist: [],
      clientQuestions: PILLAR_ORDER.slice(0, 4).map((pillar, idx) => ({
        id: `q-missing-${pillar}`,
        priority: idx < 3 ? "blocker" : "high",
        question: PILLAR_META[pillar].missingQuestion,
        linkedItemId: `missing-${pillar}`,
        included: true,
      })),
      truncatedWarning,
    };
  }

  const confirmedItems: ReviewItem[] = [];
  const deliverableEntries: DeliverableItem[] = [];
  const seenDeliverableKey = new Set<string>();
  const acceptedConfirmedSpansByPillar = new Map<
    PillarId,
    Array<{ start: number; end: number }>
  >();

  let itemCounter = 0;

  const collectFromRules = (rules: PatternRule[], maxPerPillar = 6) => {
    for (const rule of rules) {
      const existingSpans = acceptedConfirmedSpansByPillar.get(rule.pillar) ?? [];
      if (existingSpans.length >= maxPerPillar) continue;

      const matches = [...text.matchAll(rule.regex)];
      for (const m of matches) {
        if (m.index === undefined) continue;
        const rawMatch = m[0];
        const cleaned = cleanSnippet(rawMatch);
        if (cleaned.length < 2) continue;

        const relStart = rawMatch.indexOf(cleaned);
        const startOffset = m.index + (relStart >= 0 ? relStart : 0);
        const endOffset = startOffset + cleaned.length;

        // Avoid duplicate/overlapping confirmed spans inside the same pillar
        const hasOverlap = existingSpans.some((sp) =>
          overlaps(startOffset, endOffset, sp.start, sp.end)
        );
        if (hasOverlap) continue;

        // Skip goal duplicates if we already got a strong goal
        if (rule.pillar === "goal" && existingSpans.length >= 1) continue;

        itemCounter += 1;
        const itemId = `conf-${rule.pillar}-${itemCounter}`;
        confirmedItems.push({
          id: itemId,
          pillar: rule.pillar,
          status: "confirmed",
          summary: rule.summarize(cleaned),
          quote: text.slice(startOffset, endOffset),
          startOffset,
          endOffset,
          provenance: "client-quoted",
        });

        existingSpans.push({ start: startOffset, end: endOffset });
        acceptedConfirmedSpansByPillar.set(rule.pillar, existingSpans);

        if (rule.deliverable) {
          const normKey = cleaned.toLowerCase();
          if (!seenDeliverableKey.has(normKey)) {
            seenDeliverableKey.add(normKey);
            deliverableEntries.push({
              id: `del-${itemCounter}`,
              text: capitalize(cleaned),
              confirmed: true,
              done: false,
              quote: text.slice(startOffset, endOffset),
              provenance: "client-quoted",
            });
          }
        }

        if (existingSpans.length >= maxPerPillar) break;
      }
    }
  };

  collectFromRules(GOAL_PATTERNS, 1);
  collectFromRules(DELIVERABLE_PATTERNS, 6);
  collectFromRules(FEATURE_PATTERNS, 6);
  collectFromRules(CONTENT_PATTERNS, 4);
  collectFromRules(TIMELINE_EXPLICIT_PATTERNS, 3);
  collectFromRules(BUDGET_CONSTRAINTS_PATTERNS, 5);
  collectFromRules(DOD_PATTERNS, 4);

  // Also promote "menu" / "contact form" / "push notifications" into deliverables checklist if missing from deliverables
  for (const item of confirmedItems) {
    if (item.pillar === "features" && item.quote) {
      const key = item.quote.toLowerCase();
      if (!seenDeliverableKey.has(key)) {
        seenDeliverableKey.add(key);
        deliverableEntries.push({
          id: `del-feat-${item.id}`,
          text: capitalize(item.quote),
          confirmed: true,
          done: false,
          quote: item.quote,
          provenance: "client-quoted",
        });
      }
    }
  }

  // Scan Vague Term Lexicon for Unclear items
  const unclearItems: ReviewItem[] = [];
  const unclearQuestions: Array<{
    priority: "blocker" | "high" | "optional";
    question: string;
    linkedItemId: string;
  }> = [];
  const acceptedUnclearSpans: Array<{ start: number; end: number }> = [];

  for (const rule of VAGUE_LEXICON) {
    const flags = rule.caseSensitive ? "g" : "gi";
    const source = rule.isRegex ? rule.pattern : `\\b${escapeRegex(rule.pattern)}\\b`;
    const regex = new RegExp(source, flags);
    const match = regex.exec(text);
    if (!match || match.index === undefined) continue;

    const matchedText = cleanSnippet(match[0]);
    if (!matchedText) continue;
    const relStart = match[0].indexOf(matchedText);
    const startOffset = match.index + (relStart >= 0 ? relStart : 0);
    const endOffset = startOffset + matchedText.length;

    // Prefer longer/earlier vague phrase without duplicate overlap
    if (acceptedUnclearSpans.some((sp) => overlaps(startOffset, endOffset, sp.start, sp.end))) {
      continue;
    }

    acceptedUnclearSpans.push({ start: startOffset, end: endOffset });
    itemCounter += 1;
    const itemId = `unc-${rule.id}-${itemCounter}`;
    unclearItems.push({
      id: itemId,
      pillar: rule.pillar,
      status: "unclear",
      summary: `Vague phrase: "${matchedText}"`,
      quote: text.slice(startOffset, endOffset),
      startOffset,
      endOffset,
      whyUnclear: rule.whyUnclear,
      provenance: "client-quoted",
    });

    unclearQuestions.push({
      priority: rule.priority,
      question: rule.suggestedQuestion,
      linkedItemId: itemId,
    });
  }

  // Identify Missing Pillars (zero confirmed items)
  const missingItems: ReviewItem[] = [];
  const missingQuestions: Array<{
    priority: "blocker" | "high" | "optional";
    question: string;
    linkedItemId: string;
  }> = [];

  for (const pillar of PILLAR_ORDER) {
    const hasConfirmed = confirmedItems.some((i) => i.pillar === pillar);
    if (!hasConfirmed) {
      const meta = PILLAR_META[pillar];
      const itemId = `missing-${pillar}`;
      missingItems.push({
        id: itemId,
        pillar,
        status: "missing",
        summary: meta.missingSummary,
        provenance: "system-missing",
      });

      // Avoid asking duplicate timeline blocker if already raised via vague phrase on same pillar
      const hasUnclearBlockerOnPillar = unclearItems.some(
        (u) => u.pillar === pillar
      );
      missingQuestions.push({
        priority: hasUnclearBlockerOnPillar ? "optional" : meta.missingPriority,
        question: meta.missingQuestion,
        linkedItemId: itemId,
      });
    }
  }

  // Add pending confirmation items to Deliverables Checklist for unresolved key pillars
  const pendingPillars: Array<{ pillar: PillarId; text: string }> = [
    { pillar: "deliverables", text: "Confirm exact page/screen count & sitemap" },
    { pillar: "content_assets", text: "Confirm owner for copy, photos, and brand assets" },
    { pillar: "timeline", text: "Confirm exact launch date & review milestones" },
    { pillar: "definition_of_done", text: "Confirm acceptance criteria, revisions & handoff" },
  ];

  for (const p of pendingPillars) {
    const hasConfirmed = confirmedItems.some((i) => i.pillar === p.pillar);
    if (!hasConfirmed) {
      deliverableEntries.push({
        id: `del-pending-${p.pillar}`,
        text: `${p.text} — To be confirmed`,
        confirmed: false,
        done: false,
        provenance: "system-missing",
      });
    }
  }

  // Deduplicate & prioritise Client Questions; cap default included to top 4 (range 3-5)
  const priorityRank: Record<"blocker" | "high" | "optional", number> = {
    blocker: 0,
    high: 1,
    optional: 2,
  };

  const combined = [...unclearQuestions, ...missingQuestions].sort(
    (a, b) => priorityRank[a.priority] - priorityRank[b.priority]
  );

  const seenQuestionText = new Set<string>();
  const clientQuestions: ClientQuestion[] = [];
  for (const q of combined) {
    const norm = q.question.toLowerCase();
    if (seenQuestionText.has(norm)) continue;
    seenQuestionText.add(norm);
    clientQuestions.push({
      id: `q-${clientQuestions.length + 1}`,
      priority: q.priority,
      question: q.question,
      linkedItemId: q.linkedItemId,
      included: clientQuestions.length < 4,
    });
  }

  return {
    title: deriveTitle(text),
    items: [...confirmedItems, ...unclearItems, ...missingItems],
    deliverablesChecklist: deliverableEntries,
    clientQuestions,
    truncatedWarning,
  };
}
