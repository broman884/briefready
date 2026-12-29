import {
  PILLAR_ORDER,
  type ClientQuestion,
  type DeliverableItem,
  type ItemStatus,
  type PillarId,
  type ReviewItem,
} from "../types/brief";

export interface LlmExtractionResult {
  title: string;
  items: ReviewItem[];
  deliverablesChecklist: DeliverableItem[];
  clientQuestions: ClientQuestion[];
  quickPicks?: Partial<Record<PillarId, string[]>>;
}

export interface LlmFollowUpResult {
  updates: Partial<Record<PillarId, string>>;
  deliverables: string[];
  summary?: string;
}

const VALID_PILLARS = new Set<string>(PILLAR_ORDER);
const VALID_STATUS = new Set<string>(["confirmed", "unclear", "missing"]);
const VALID_PRIORITY = new Set<string>(["blocker", "high", "optional"]);

export const BRIEFREADY_SYSTEM_PROMPT = `You are BriefReady, an evidence-first project brief auditor.
Given a pasted client project request, extract ONLY explicitly stated facts.
Rules:
1. NEVER invent pages, features, deadlines, tech stacks, budgets, or content ownership.
2. Every item with status "confirmed" or "unclear" MUST include a "quote" that is an EXACT verbatim substring from the pasted text (exact punctuation & casing).
3. Subjective or ambiguous terms (e.g., modern, simple, quickly, ASAP, affordable, like Notion, by next month, convert better) MUST be labeled "unclear" with a short "whyUnclear" explanation.
4. Any of the 7 pillars without explicit client facts must have an item with status "missing".
5. Pillars must be one of: goal, deliverables, features, content_assets, timeline, budget_constraints, definition_of_done.
6. Include "quickPicks": for each missing or unclear pillar, suggest exactly 3 concise, concrete options (max 55 chars each) tailored specifically to THIS project's actual domain (e.g., engine/art/levels/combat for a game, platforms/screens for a mobile app, pages/CMS for a website). Never suggest website-only options for non-website projects.

Return ONLY valid JSON matching this shape:
{
  "title": "Concise 2-5 word title",
  "items": [
    {
      "pillar": "goal|deliverables|features|content_assets|timeline|budget_constraints|definition_of_done",
      "status": "confirmed|unclear|missing",
      "summary": "Short clear summary",
      "quote": "EXACT verbatim substring from input (omit only for missing)",
      "whyUnclear": "Required when status is unclear"
    }
  ],
  "deliverables": [
    { "text": "Deliverable", "confirmed": true, "quote": "exact quote" }
  ],
  "questions": [
    { "priority": "blocker|high|optional", "question": "Specific client question", "pillar": "timeline" }
  ],
  "quickPicks": {
    "timeline": ["Option 1", "Option 2", "Option 3"]
  }
}`;

export const BRIEFREADY_FOLLOWUP_PROMPT = `You are BriefReady refining an existing project brief from a user's follow-up note or pasted client reply.
Rules:
1. Extract ONLY facts explicitly stated in the FOLLOW-UP text. NEVER invent or guess details.
2. Map each explicit detail to one of the 7 pillars: goal, deliverables, features, content_assets, timeline, budget_constraints, definition_of_done.
3. For each updated pillar, return a short clean factual phrase drawn strictly from the follow-up text.
4. Return empty "updates" if the follow-up does not settle any concrete detail (e.g., "sounds good" or "thanks").

Return ONLY valid JSON matching this shape:
{
  "updates": {
    "timeline": "Launch May 15"
  },
  "deliverables": ["Optional newly stated deliverable"],
  "summary": "One crisp sentence summarizing what was updated (no invented facts)."
}`;

export function validateLlmPayload(raw: unknown): LlmExtractionResult {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid LLM response: expected JSON object.");
  }
  const obj = raw as Record<string, unknown>;
  const title =
    typeof obj.title === "string" && obj.title.trim().length > 0
      ? obj.title.trim().slice(0, 80)
      : "Client Project Request";

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  if (rawItems.length === 0) {
    throw new Error("Invalid LLM response: items array is empty.");
  }

  const items: ReviewItem[] = [];
  rawItems.forEach((entry, idx) => {
    if (!entry || typeof entry !== "object") return;
    const rec = entry as Record<string, unknown>;
    if (
      typeof rec.pillar !== "string" ||
      !VALID_PILLARS.has(rec.pillar) ||
      typeof rec.status !== "string" ||
      !VALID_STATUS.has(rec.status) ||
      typeof rec.summary !== "string"
    ) {
      return;
    }

    const status = rec.status as ItemStatus;
    items.push({
      id: `llm-item-${idx + 1}`,
      pillar: rec.pillar as PillarId,
      status,
      summary: rec.summary.trim(),
      quote: typeof rec.quote === "string" ? rec.quote : undefined,
      whyUnclear:
        typeof rec.whyUnclear === "string" ? rec.whyUnclear.trim() : undefined,
      provenance:
        status === "missing" ? "system-missing" : "client-quoted",
    });
  });

  if (items.length === 0) {
    throw new Error("Invalid LLM response: no schema-valid review items.");
  }

  const rawDeliverables = Array.isArray(obj.deliverables) ? obj.deliverables : [];
  const deliverablesChecklist: DeliverableItem[] = rawDeliverables
    .map((entry, idx): DeliverableItem | null => {
      if (!entry || typeof entry !== "object") return null;
      const rec = entry as Record<string, unknown>;
      if (typeof rec.text !== "string" || !rec.text.trim()) return null;
      const confirmed = Boolean(rec.confirmed);
      return {
        id: `llm-del-${idx + 1}`,
        text: rec.text.trim(),
        confirmed,
        done: false,
        quote: typeof rec.quote === "string" ? rec.quote : undefined,
        provenance: confirmed ? "client-quoted" : "system-missing",
      };
    })
    .filter((d): d is DeliverableItem => d !== null);

  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  const clientQuestions: ClientQuestion[] = rawQuestions
    .map((entry, idx): ClientQuestion | null => {
      if (!entry || typeof entry !== "object") return null;
      const rec = entry as Record<string, unknown>;
      if (typeof rec.question !== "string" || !rec.question.trim()) return null;
      const priority =
        typeof rec.priority === "string" && VALID_PRIORITY.has(rec.priority)
          ? (rec.priority as ClientQuestion["priority"])
          : "high";
      const pillar =
        typeof rec.pillar === "string" && VALID_PILLARS.has(rec.pillar)
          ? rec.pillar
          : undefined;
      const linked = pillar
        ? items.find((i) => i.pillar === pillar && i.status !== "confirmed")?.id ??
          items[0].id
        : items[0].id;
      return {
        id: `llm-q-${idx + 1}`,
        priority,
        question: rec.question.trim(),
        linkedItemId: linked,
        included: idx < 4,
      };
    })
    .filter((q): q is ClientQuestion => q !== null);

  const quickPicks: Partial<Record<PillarId, string[]>> = {};
  if (obj.quickPicks && typeof obj.quickPicks === "object") {
    for (const [k, v] of Object.entries(obj.quickPicks as Record<string, unknown>)) {
      if (!VALID_PILLARS.has(k) || !Array.isArray(v)) continue;
      const cleaned = v
        .filter((s): s is string => typeof s === "string" && s.trim().length > 0)
        .map((s) => s.trim().slice(0, 72))
        .slice(0, 3);
      if (cleaned.length >= 2) {
        quickPicks[k as PillarId] = cleaned;
      }
    }
  }

  return {
    title,
    items,
    deliverablesChecklist,
    clientQuestions,
    quickPicks: Object.keys(quickPicks).length > 0 ? quickPicks : undefined,
  };
}

export function validateFollowUpPayload(raw: unknown): LlmFollowUpResult {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid follow-up response: expected JSON object.");
  }
  const obj = raw as Record<string, unknown>;
  const updates: Partial<Record<PillarId, string>> = {};
  if (obj.updates && typeof obj.updates === "object") {
    for (const [k, v] of Object.entries(obj.updates as Record<string, unknown>)) {
      if (VALID_PILLARS.has(k) && typeof v === "string" && v.trim().length > 0) {
        updates[k as PillarId] = v.trim();
      }
    }
  }
  const deliverables = Array.isArray(obj.deliverables)
    ? obj.deliverables
        .filter((d): d is string => typeof d === "string" && d.trim().length > 0)
        .map((d) => d.trim())
    : [];
  const summary =
    typeof obj.summary === "string" && obj.summary.trim().length > 0
      ? obj.summary.trim()
      : undefined;
  return { updates, deliverables, summary };
}

export async function extractWithGemini(
  inputText: string,
  apiKey: string,
  signal?: AbortSignal
): Promise<LlmExtractionResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const combinedSignal = signal ?? controller.signal;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
      apiKey.trim()
    )}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: combinedSignal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: BRIEFREADY_SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: `Client request:\n"""\n${inputText}\n"""` }],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned HTTP ${response.status}.`);
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const jsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!jsonText) {
      throw new Error("Gemini API returned empty content.");
    }

    const parsed: unknown = JSON.parse(jsonText);
    return validateLlmPayload(parsed);
  } finally {
    clearTimeout(timeout);
  }
}
