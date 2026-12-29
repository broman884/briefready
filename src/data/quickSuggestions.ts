import type { PillarId } from "../types/brief";

export type ProjectDomain = "game" | "mobile" | "saas" | "website" | "general";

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

const DOMAIN_PACKS: Record<
  Exclude<ProjectDomain, "website">,
  {
    prompts: Record<PillarId, string>;
    suggestions: Record<PillarId, string[]>;
  }
> = {
  game: {
    prompts: {
      goal: "What is the core player goal & scope?",
      deliverables: "Which playable build & levels are included?",
      features: "Which core gameplay mechanic matters most?",
      content_assets: "Who supplies 2D/3D art, audio & animations?",
      timeline: "When should the playable build be ready?",
      budget_constraints: "Which engine, platforms & budget fit?",
      definition_of_done: "What counts as a finished build?",
    },
    suggestions: {
      goal: [
        "Playable vertical slice / demo",
        "Indie commercial release on PC/Steam",
        "Portfolio / game jam prototype",
      ],
      deliverables: [
        "1 playable level + core combat loop",
        "2–3 interconnected zones + 1 boss fight",
        "Full MVP campaign with save system",
      ],
      features: [
        "Seamless 2D/3D world switching + melee combat",
        "Progression unlocks, map & checkpoint saves",
        "Enemy AI, controller support & HUD",
      ],
      content_assets: [
        "Client supplies sprites, 3D models & SFX",
        "Placeholder / asset-store pack for prototype",
        "Custom art & audio produced in scope",
      ],
      timeline: [
        "2-week playable prototype",
        "1–2 month vertical slice milestone",
        "3+ month production roadmap",
      ],
      budget_constraints: [
        "Unity or Godot (PC / WebGL target)",
        "Unreal Engine (PC / Console target)",
        "Fixed-budget MVP before full production",
      ],
      definition_of_done: [
        "Playable build tested end-to-end + source project",
        "No crash bugs + 1 tuning/polish pass",
        "Approved demo milestone + Steam/itch package",
      ],
    },
  },
  mobile: {
    prompts: {
      goal: "What is the main app outcome?",
      deliverables: "Which platforms & core screens ship first?",
      features: "Which mobile feature is priority #1?",
      content_assets: "Who provides app branding, copy & icons?",
      timeline: "When does the beta or store build ship?",
      budget_constraints: "Which mobile stack & budget fit?",
      definition_of_done: "What counts as done for launch?",
    },
    suggestions: {
      goal: [
        "TestFlight / internal beta MVP",
        "Public iOS & Android store launch",
        "Companion app for an existing service",
      ],
      deliverables: [
        "iOS + Android MVP (4–6 core screens)",
        "Single-platform beta (iOS or Android first)",
        "Interactive clickable prototype + UI kit",
      ],
      features: [
        "Push notifications & offline caching",
        "Auth, user profile & cloud sync",
        "In-app payments / camera / maps",
      ],
      content_assets: [
        "Client provides logo, copy & store screenshots",
        "We design UI kit + app store assets",
        "Shared Figma design system & copy doc",
      ],
      timeline: [
        "2-week clickable prototype",
        "4–6 week TestFlight / APK beta",
        "2+ month store-ready v1",
      ],
      budget_constraints: [
        "React Native / Expo (cross-platform)",
        "Flutter (cross-platform)",
        "Native Swift / Kotlin within fixed budget",
      ],
      definition_of_done: [
        "TestFlight / APK verified on real devices",
        "App Store & Play Store submission approved",
        "Source code handoff + 1 bug-fix sprint",
      ],
    },
  },
  saas: {
    prompts: {
      goal: "What workflow problem should this solve?",
      deliverables: "Which modules & views are in v1?",
      features: "Which core capability is must-have?",
      content_assets: "Who provides seed data, docs & branding?",
      timeline: "When do you need v1 live?",
      budget_constraints: "Which stack, hosting & budget fit?",
      definition_of_done: "What counts as done for handoff?",
    },
    suggestions: {
      goal: [
        "Internal tool to save team hours",
        "Beta SaaS MVP for early customers",
        "Automated workflow replacing spreadsheets",
      ],
      deliverables: [
        "Core CRUD app + dashboard view",
        "API backend + lightweight admin UI",
        "Multi-role workspace + export reports",
      ],
      features: [
        "Auth, team roles & permissions",
        "Search, filters & CSV/PDF exports",
        "Third-party webhook / billing integration",
      ],
      content_assets: [
        "Client provides sample data & copy",
        "We seed realistic mock data for v1",
        "Brand assets & API specs provided at kickoff",
      ],
      timeline: [
        "2-week working prototype",
        "4-week beta launch",
        "Phased milestones over 6–8 weeks",
      ],
      budget_constraints: [
        "Serverless stack (low monthly hosting)",
        "Managed DB + React/Node within fixed budget",
        "Use existing cloud account & credentials",
      ],
      definition_of_done: [
        "Deployed v1 + passing automated tests",
        "Admin walkthrough + repo handoff",
        "Staging QA + client sign-off",
      ],
    },
  },
  general: {
    prompts: {
      goal: "What is the main outcome you want?",
      deliverables: "Which concrete deliverables are included?",
      features: "Which key requirement is highest priority?",
      content_assets: "Who provides materials, inputs & assets?",
      timeline: "When does this need to be completed?",
      budget_constraints: "What budget, tools or constraints apply?",
      definition_of_done: "What counts as done for sign-off?",
    },
    suggestions: {
      goal: [
        "Working first prototype / proof of concept",
        "Production-ready v1 deliverable",
        "Specific scoped update or milestone",
      ],
      deliverables: [
        "Single scoped deliverable (v1)",
        "Phased milestones (draft + final)",
        "Documentation + final handoff package",
      ],
      features: [
        "Core must-have workflow only (lean scope)",
        "Key customization & review checklist",
        "Integration with existing tools/workflow",
      ],
      content_assets: [
        "Client provides all required inputs & assets",
        "Builder sources/creates draft materials",
        "Split: client inputs + builder finalizes",
      ],
      timeline: [
        "1 week (focused sprint)",
        "2–3 weeks (with midpoint review)",
        "1+ month (phased milestones)",
      ],
      budget_constraints: [
        "Fixed-scope quote before starting",
        "Milestone-based payments",
        "Confirm tool/platform limits before build",
      ],
      definition_of_done: [
        "2 review rounds + final handoff",
        "Tested against agreed checklist + sign-off",
        "Final files/source delivered & approved",
      ],
    },
  },
};

export function detectProjectDomain(text: string): ProjectDomain {
  const sample = text || "";
  if (
    /\b(game|games|gameplay|metroidvania|mertovina|rpg|platformer|fps|unity|godot|unreal|2d|3d|boss|combat|multiplayer|steam|console|npc|shader|pixel art)\b/i.test(
      sample
    )
  ) {
    return "game";
  }
  if (
    /\b(ios|android|mobile app|flutter|react native|expo|app store|play store|push notification|apk|ipa)\b/i.test(
      sample
    )
  ) {
    return "mobile";
  }
  if (
    /\b(dashboard|saas|crm|admin panel|portal|kanban|analytics|api|backend|workflow|automation|bot|extension|cli|mcp|web app|task tracker)\b/i.test(
      sample
    )
  ) {
    return "saas";
  }
  if (
    /\b(website|web site|landing page|site|portfolio|blog|wordpress|webflow|shopify|ecommerce|e-commerce|storefront|bakery|restaurant|menu|contact form)\b/i.test(
      sample
    )
  ) {
    return "website";
  }
  return "general";
}

export function getQuickSuggestionsForRequest(originalRequest: string): {
  domain: ProjectDomain;
  prompts: Record<PillarId, string>;
  suggestions: Record<PillarId, string[]>;
} {
  const domain = detectProjectDomain(originalRequest);
  if (domain === "website") {
    return {
      domain,
      prompts: QUICK_PROMPTS,
      suggestions: QUICK_SUGGESTIONS,
    };
  }
  return {
    domain,
    prompts: DOMAIN_PACKS[domain].prompts,
    suggestions: DOMAIN_PACKS[domain].suggestions,
  };
}
