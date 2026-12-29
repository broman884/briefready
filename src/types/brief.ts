export type ItemStatus = "confirmed" | "unclear" | "missing";
export type Provenance =
  | "client-quoted"
  | "unverified-ai"
  | "user-edited"
  | "system-missing";

export type PillarId =
  | "goal"
  | "deliverables"
  | "features"
  | "content_assets"
  | "timeline"
  | "budget_constraints"
  | "definition_of_done";

export const PILLAR_ORDER: PillarId[] = [
  "goal",
  "deliverables",
  "features",
  "content_assets",
  "timeline",
  "budget_constraints",
  "definition_of_done",
];

export interface PillarMeta {
  id: PillarId;
  label: string;
  shortLabel: string;
  description: string;
  missingSummary: string;
  missingQuestion: string;
  missingPriority: "blocker" | "high" | "optional";
}

export const PILLAR_META: Record<PillarId, PillarMeta> = {
  goal: {
    id: "goal",
    label: "Project Goal & Context",
    shortLabel: "Goal",
    description: "Core objective, audience, and business context.",
    missingSummary: "Project goal and target audience are not clearly stated.",
    missingQuestion:
      "What is the main goal of this project, and who is the target audience?",
    missingPriority: "blocker",
  },
  deliverables: {
    id: "deliverables",
    label: "Deliverables / Pages",
    shortLabel: "Deliverables",
    description: "Exact pages, screens, or artifacts to produce.",
    missingSummary: "Exact list of pages, screens, or deliverables is missing.",
    missingQuestion:
      "Which exact pages, screens, or deliverables should be included in scope?",
    missingPriority: "blocker",
  },
  features: {
    id: "features",
    label: "Key Features & Functionality",
    shortLabel: "Features",
    description: "Interactive behaviors, forms, workflows, or integrations.",
    missingSummary: "Required functional behavior and user interactions are not specified.",
    missingQuestion:
      "What specific features or actions must users be able to perform (e.g., form submissions, accounts, filtering, notifications)?",
    missingPriority: "blocker",
  },
  content_assets: {
    id: "content_assets",
    label: "Content, Copy & Assets",
    shortLabel: "Content & Assets",
    description: "Who provides text copy, photos, logos, brand guidelines, or data.",
    missingSummary: "Content, copy, photos, and brand asset ownership are not stated.",
    missingQuestion:
      "Will you provide the final text copy, photos, and brand assets, or should we create/source them?",
    missingPriority: "high",
  },
  timeline: {
    id: "timeline",
    label: "Exact Timeline & Milestones",
    shortLabel: "Timeline",
    description: "Concrete launch date, review checkpoints, and delivery cadence.",
    missingSummary: "No concrete calendar deadline or milestone dates are given.",
    missingQuestion:
      "What exact target launch date and review milestones are you working toward?",
    missingPriority: "blocker",
  },
  budget_constraints: {
    id: "budget_constraints",
    label: "Budget, Tech & Constraints",
    shortLabel: "Budget & Tech",
    description: "Approved budget range, tech stack, hosting/domain, or platform limits.",
    missingSummary: "Budget range, hosting/domain ownership, and technical constraints are missing.",
    missingQuestion:
      "What budget range and technical/platform constraints (hosting, domain, stack, browser/OS targets) apply to this project?",
    missingPriority: "high",
  },
  definition_of_done: {
    id: "definition_of_done",
    label: "Definition of Done & Handoff",
    shortLabel: "Done & Handoff",
    description: "Acceptance criteria, revision rounds, deployment, and handoff format.",
    missingSummary: "Acceptance criteria, revision rounds, and final handoff expectations are omitted.",
    missingQuestion:
      "What defines 'done' for sign-off (e.g., number of revision rounds, deployment target, source files, or training handoff)?",
    missingPriority: "high",
  },
};

export interface ReviewItem {
  id: string;
  pillar: PillarId;
  status: ItemStatus;
  summary: string;
  quote?: string;
  startOffset?: number;
  endOffset?: number;
  whyUnclear?: string;
  provenance: Provenance;
}

export interface DeliverableItem {
  id: string;
  text: string;
  confirmed: boolean;
  done: boolean;
  quote?: string;
  provenance: Provenance;
}

export interface ClientQuestion {
  id: string;
  priority: "blocker" | "high" | "optional";
  question: string;
  linkedItemId: string;
  included: boolean;
}

export interface BriefFieldState {
  value: string;
  provenance: Provenance;
}

export interface FollowUpTurn {
  id: string;
  userText: string;
  summary: string;
  resolvedPillars: PillarId[];
  timestamp: string;
}

export type ReplyTone = "friendly" | "direct" | "formal";

export interface BriefReadyReport {
  id: string;
  title: string;
  originalRequest: string;
  analysisMode: "local-deterministic" | "llm-verified";
  piiMasked: boolean;
  piiCount: number;
  items: ReviewItem[];
  briefFields: Record<PillarId, BriefFieldState>;
  deliverablesChecklist: DeliverableItem[];
  clientQuestions: ClientQuestion[];
  quickPicks?: Partial<Record<PillarId, string[]>>;
  followUps?: FollowUpTurn[];
  truncatedWarning?: string;
  blockedHallucinationCount?: number;
  updatedAt: string;
}

export type PiiEntityType = "EMAIL" | "PHONE" | "URL" | "NAME";

export interface PiiMatch {
  type: PiiEntityType;
  token: string;
  original: string;
  start: number;
  end: number;
}

export interface PiiMaskResult {
  maskedText: string;
  matches: PiiMatch[];
  count: number;
}

export interface HallucinationCheckResult {
  attemptedClaim: ReviewItem;
  verifiedItem: ReviewItem;
  wasBlocked: boolean;
  reason: string;
}

export interface SampleRequest {
  id: string;
  label: string;
  shortLabel: string;
  archetype: string;
  hasPii: boolean;
  text: string;
}
