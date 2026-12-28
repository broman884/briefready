import type { PillarId } from "../types/brief";

export const QUICK_PROMPTS: Record<PillarId, string> = {
  goal: "What is the main project goal?",
  deliverables: "Which pages or deliverables are included?",
  features: "Which key feature is needed most?",
  content_assets: "Who provides the copy and photos?",
  timeline: "When does this need to launch?",
  budget_constraints: "What tech or budget setup fits?",
  definition_of_done: "What counts as done for handoff?",
};

export const QUICK_SUGGESTIONS: Record<PillarId, string[]> = {
  goal: [
    "Lead generation & inquiries",
    "Brand showcase & credibility",
    "Internal team productivity",
  ],
  deliverables: [
    "1-page landing site",
    "3–5 core pages (Home, Menu/Services, About, Contact)",
    "Interactive web dashboard",
  ],
  features: [
    "Contact form to email + spam protection",
    "Editable CMS for text & menu updates",
    "User login & basic roles",
  ],
  content_assets: [
    "Client provides final copy & photos",
    "We draft copy & source stock photos",
    "Mix: client photos + we polish copy",
  ],
  timeline: [
    "1 week (rush delivery)",
    "2 weeks (standard sprint)",
    "1 month (with review milestones)",
  ],
  budget_constraints: [
    "Static site (fast, zero monthly server cost)",
    "CMS-backed site (WordPress / Webflow / custom)",
    "Fixed-scope MVP within client budget",
  ],
  definition_of_done: [
    "2 revision rounds + live deployment",
    "1 revision round + source code handoff",
    "Staging review + client sign-off before launch",
  ],
};
