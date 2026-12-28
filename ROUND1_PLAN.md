# BriefReady — Round 1 Submission Plan ("The Plan")

**Product:** BriefReady — Evidence-First Project Brief Reviewer & Scope Graph Studio  
**Event / Team:** HackTheFuture Hackathon — **GND STUDIO** (4 members)  
**Stage:** Round 1 — The Plan  
**Status:** Team details & tool disclosures populated — only Section 3.2 real user-validation responses remain to be collected  
**Build Compliance:** All BriefReady application code will be built **100% fresh from scratch** during the official event build window (no prior project code reused, per General Rules 1, 4 & 6).

---

## Executive Summary

**BriefReady** is a zero-integration, browser-based web application that turns one raw, pasted client project request (from WhatsApp, Slack, DM, or email) into an **auditable, editable project brief**, a **visual Scope Tree & Graph**, a **deliverables checklist**, a **prioritised list of client clarification questions**, and an **evidence-only `AGENT.md` specification**. Its defining rule is epistemic honesty: **no assumption is ever presented as a confirmed fact.** Every `Confirmed` and `Unclear` item must cite an exact verbatim phrase from the client's original message — verified programmatically — while every unsettled decision is explicitly marked **`To be confirmed`**.

### Round 1 Rubric Alignment

| Judging Criterion | Points | Where Addressed in This Plan |
| :--- | :---: | :--- |
| **Understanding of the problem statement** | 25 | Sections 1, 2 & 3 (Problem Definition, Target Users & Setting, Request Archetype Analysis & Validation Kit) |
| **The proposed solution** | 25 | Section 4 (Receipt-Backed Core Rule, Workflow Diagram, Scope Tree/Graph, Dual-Audience `AGENT.md` Export) |
| **Technical plan** | 20 | Sections 5 & 6 (Hybrid Extraction Pipeline, Programmatic Quote Verifier, Offline Fallback, Privacy/Security) |
| **Originality of approach** | 15 | Section 4.2 (Anti-Hallucination Quote Verifier, Interactive Scope Tree/Graph, Zero-Assumption `AGENT.md`, Edit Provenance) |
| **Feasibility and scope** | 15 | Sections 5.2 & 7 (Explicit Out-of-Scope Boundaries, Phased Plan, Three Named Improvements, Role Template) |
| **Total** | **100** | — |

---

## 1. Problem Definition & Evidence That the Problem Is Real

### 1.1 The Everyday Intake Problem
Freelancers and small teams routinely receive project inquiries through informal chat or email threads. A typical request reads:

> *"Build a modern website quickly. Needs to look clean and simple, maybe a menu and contact form."*

That single sentence leaves almost every project-defining decision unsettled:
- **Pages & deliverables:** How many pages? Mobile layout requirements? Menu as static text, PDF, or CMS-managed?
- **Functional behavior:** Where does the contact form send submissions? Does it need spam protection or confirmation emails?
- **Content & asset ownership:** Who writes copy, supplies photos, owns the domain, and pays for hosting?
- **Schedule:** What exact calendar date does *"quickly"* mean? Are there client review milestones?
- **Definition of done:** What qualifies the project for final handoff and payment? What counts as a revision?

When builders silently guess those answers — or dive straight into quoting and building — the client and builder end up holding **two completely different mental models** of the finished product.

### 1.2 The New Problem: AI Tools That Silently Hallucinate Scope
When freelancers paste vague messages into general-purpose AI chatbots asking to "turn this into a brief," the AI typically **fills in the blanks fluently**: inventing a 5-page sitemap, a 2-week timeline, responsive breakpoints, SEO setup, and CMS editing — all written with the same confident tone as facts the client actually stated. That turns an honest gap into a **hidden misunderstanding disguised as a professional brief**.

### 1.3 Real-World Impact of the Problem
- **Unpaid scope creep:** Builders absorb unquoted features because they assumed they were minor, or clients assumed they were included.
- **Rework & missed deadlines:** Late discovery of missing content/assets stalls delivery and triggers emergency changes.
- **Friction & lost trust:** Back-and-forth clarifications arrive halfway through a build instead of before kickoff, making both sides frustrated.
- **Broken AI-assisted execution:** Solo developers who paste unverified briefs into AI coding agents (e.g., Cursor, Claude Code, Antigravity) get hallucinated architectures built on unconfirmed assumptions.

---

## 2. Target Users, Needs & Organisational Setting

### 2.1 User Segments
- **Primary Users:**
  - **Independent freelancers** — web developers, UI/UX designers, no-code builders, copywriters, and brand designers handling their own client intake.
  - **Small agencies / studios (2–10 people)** — founders, account leads, or project coordinators scoping incoming leads before writing proposals.
- **Secondary Workflow Fit:**
  - **AI-assisted solo builders & dev shops** who translate approved briefs into starter specs for coding agents and need explicit `DO NOT ASSUME` guardrails so agents do not invent unrequested features.

### 2.2 Organisational Setting
BriefReady lives at the **pre-project intake & discovery gate** — the short window *after* a client sends an initial email/chat request and *before* the builder sends a quote, signs off scope, or writes code. At this stage:
- Work arrives unstructured across email, WhatsApp, Discord, Slack, or DM.
- Heavy project-management platforms (Jira, Linear, Asana) introduce too much setup friction for a 3-line inquiry.
- Users need **fast triage (< 60 seconds)**, **zero account onboarding**, and **trustworthy copy-ready outputs** they can paste right back into the same chat or email thread.

### 2.3 User Needs vs. Current Workarounds

| User Need | Current Workaround | Why It Fails |
| :--- | :--- | :--- |
| Quickly see what is *actually* agreed vs. missing | Reading messages line by line; mental notes | Easy to overlook vague adjectives (`modern`, `simple`, `ASAP`) and absent decisions (hosting, content owner) |
| Draft a clean brief without guessing | Manual Google Doc / Notion templates or generic AI prompts | Manual drafting is slow; generic AI invents scope and mixes assumptions with client facts |
| Verify every requirement back to the client's words | Searching old chat messages during disputes | Time-consuming and error-prone without inline verbatim citations |
| Ask only the most critical clarifying questions | Sending either zero questions or a 15-item questionnaire | Zero questions causes scope creep; long lists overwhelm clients and stall deals |
| Hand confirmed scope safely to AI coding agents | Pasting raw client chat into an IDE agent | Agent hallucinates pages, databases, auth, and deadlines the client never approved |

---

## 3. Research, Observations & Supporting Evidence

> **Integrity Note (Rule 17):** No fabricated survey statistics, synthetic interview quotes, or invented respondents are included in this plan. Below are (A) structured observations from realistic request archetypes demonstrating the exact gap patterns, and (B) a ready-to-run validation kit with placeholders for the team to populate with **genuine, verifiable responses** before final submission.

### 3.1 Structured Problem Observations (Request Archetypes)

| Archetype | Example Raw Request | Explicitly Stated (Confirmed) | Vague Phrases (Unclear) | Critical Decisions Missing |
| :--- | :--- | :--- | :--- | :--- |
| **A. Vague Chat DM** | *"Build a modern website quickly for my bakery. Keep it simple, needs a menu and contact form."* | Website for bakery; menu; contact form | `"modern"`, `"quickly"`, `"simple"` | Page count, menu format (static/PDF/CMS), form delivery email, photos/copy owner, exact deadline, hosting/domain, budget, definition of done |
| **B. Partial Email Brief** | *"We want to redesign our landing page by next month. Keep our current logo and colors, add a pricing table, and make it convert better."* | Landing page redesign; retain current logo & colors; pricing table | `"by next month"` (relative date), `"convert better"` (no metric) | Pricing tiers & copy source, exact launch date, analytics/conversion goal, CMS/tech stack, review/approval rounds, deployment target |
| **C. Urgent Scope Request** | *"Need a small dashboard ASAP like Notion for tracking 3 team members' tasks. Nothing fancy, affordable budget."* | Task-tracking dashboard; 3 team members | `"ASAP"`, `"like Notion"`, `"nothing fancy"`, `"affordable budget"` | Platform (web/mobile), auth/login requirements, exact budget range, data storage/export, notification needs, deadline, handoff expectations |

Across all three archetypes, the core failure pattern is consistent: **ambiguous adjectives masquerade as requirements**, and **operational boundaries (ownership, timeline, handoff, definition of done) are omitted entirely**.

### 3.2 Ready-to-Run User Validation Kit *(Complete Before Final Round 1 / Round 2 Submission)*

**5-Question Discovery Interview / Short Survey Script** (target: 5–10 freelancers or small-team builders):
1. Where do most of your initial client project requests arrive (WhatsApp, email, Slack, Upwork/Fiverr, DM)?
2. Describe the last time a missing or vague requirement caused rework, unpaid edits, or a delay. What phrase or missing decision caused it?
3. When you receive a vague request today, how do you turn it into a brief and follow-up questions?
4. Have you tried using AI to summarize client requests? Did it ever invent details the client never agreed to?
5. If a tool highlighted confirmed phrases vs. vague words, locked unknown fields to `To be confirmed`, generated a visual Scope Map, and gave you 3–5 copyable client questions (plus an optional `AGENT.md`), would you use it before quoting? What would make you trust or distrust it?

**Evidence Log (Populate with Real Responses Only)**

| ID | Respondent Role (Anonymised) | Intake Channel | Key Brief Failure Reported | AI Brief Experience | Feedback on BriefReady Concept |
| :---: | :--- | :--- | :--- | :--- | :--- |
| R1 | `[TO BE COMPLETED WITH REAL RESPONSE]` | `[e.g., WhatsApp]` | `[Real issue]` | `[Yes/No + note]` | `[Real reaction]` |
| R2 | `[TO BE COMPLETED WITH REAL RESPONSE]` | `[e.g., Email]` | `[Real issue]` | `[Yes/No + note]` | `[Real reaction]` |
| R3 | `[TO BE COMPLETED WITH REAL RESPONSE]` | `[e.g., Slack/DM]` | `[Real issue]` | `[Yes/No + note]` | `[Real reaction]` |
| R4 | `[TO BE COMPLETED WITH REAL RESPONSE]` | `[e.g., Freelance platform]` | `[Real issue]` | `[Yes/No + note]` | `[Real reaction]` |
| R5 | `[TO BE COMPLETED WITH REAL RESPONSE]` | `[e.g., Email]` | `[Real issue]` | `[Yes/No + note]` | `[Real reaction]` |

---

## 4. Proposed Solution, Value Proposition & End-to-End Workflow

### 4.1 Value Proposition
> **Turn messy client requests into receipt-backed briefs in under a minute — without guessing, inventing scope, or letting AI hallucinate requirements.**

BriefReady acts as a **scope firewall** between raw client messages and real work.

### 4.2 Core Epistemic Rule & Originality Differentiators

1. **Receipt-Backed Briefs (Zero Silent Assumptions):**
   - Every item labeled **`Confirmed`** or **`Unclear`** **must** carry an exact verbatim quote from the pasted request.
   - Any critical decision not stated in the text is labeled **`Missing`** and automatically rendered in the draft brief as **`To be confirmed`**.
2. **Programmatic Quote Verifier (Anti-Hallucination Guardrail):**
   - Even when an LLM assists with extraction, deterministic code checks whether each returned `quote` exists verbatim (exact or whitespace-normalized match) inside the original pasted input.
   - Any claim whose quote cannot be verified is **blocked from `Confirmed` status** and flagged for manual human review — guaranteeing the app never silently promotes hallucinations as client facts.
3. **Interactive Scope Tree & Graph View** *(concept inspired by visual flow-tree workflows; engineered 100% fresh for BriefReady)*:
   - Displays the parsed request as a clean, explorable node hierarchy rooted at the client request:
     - **Solid Green Node (`✓ Confirmed`)** — displays verified requirement + quote preview badge.
     - **Dashed Amber Node (`? Unclear`)** — displays flagged vague phrase + explanation of why it creates risk.
     - **Hollow Red Node (`! Missing`)** — displays unsettled decision marked `To be confirmed`.
   - Clicking any node highlights and scrolls to the exact verbatim span in the original pasted message pane.
4. **Dual-Audience Output Including Evidence-Only `AGENT.md`:**
   - **Human-facing outputs (Primary):** Editable Draft Brief, Editable Deliverables Checklist (confirmed deliverables clearly separated from pending confirmations), and Prioritised Client Questions (capped to the top blocking items, formatted as a ready-to-copy client reply with tone options: *Friendly / Direct / Formal*).
   - **Builder / AI-agent output (Secondary tab):** Copyable/downloadable **`AGENT.md`** file structured into:
     - `## Confirmed Scope (Quoted Evidence)`
     - `## DO NOT ASSUME — To Be Confirmed` (explicitly instructing AI coding agents not to invent pages, auth, stacks, copy, or timelines)
     - `## Deliverables Checklist`
5. **Fact vs. Edit Provenance:**
   - When a user manually edits a `To be confirmed` field (e.g., filling in a timeline agreed over a phone call), BriefReady tags the field as **`Edited by you`** rather than **`Client-confirmed`**, keeping original evidence distinct from user edits.

### 4.3 End-to-End 5-Step Product Workflow

```mermaid
flowchart LR
    A["1. Paste Request (or Load Sample)"] --> B["2. Optional Local PII Masking"]
    B --> C["3. Hybrid Extraction + Quote Verifier"]
    C --> D["4. Side-by-Side Review (Source + Audit + Scope Tree/Graph)"]
    D --> E["5. Edit & Copy/Export (Brief, Checklist, Questions, AGENT.md)"]
```

| Step | What the User Does | What BriefReady Does |
| :---: | :--- | :--- |
| **1** | Pastes one raw email/chat request (or clicks one of 3–4 built-in demo requests) | Preserves original text verbatim; locks a read-only source snapshot for citation checks |
| **2** | *(Optional)* Toggles **"Mask PII locally"** | Replaces detected emails, phone numbers, URLs, and labeled names with placeholders (`[EMAIL_1]`, `[PHONE_1]`, etc.) in the browser before any optional API call |
| **3** | Clicks **Review Request** | Runs deterministic vague-term/entity scan + structured LLM JSON extraction (when enabled) + **programmatic verbatim quote verifier** (with automatic offline deterministic fallback) |
| **4** | Inspects original message alongside **Audit List** and **Scope Tree / Graph** | Highlights confirmed phrases (**Green / solid**) and vague words (**Amber / dashed**) in the original text; clicking any list item or graph node cross-highlights its source phrase; displays a Scope Readiness summary (e.g., `2 of 7 core decisions confirmed`) |
| **5** | Edits brief fields, checks/edits deliverables, picks question tone, copies or downloads | Marks unresolved items `To be confirmed`; tags manual edits as `Edited by you`; exports clean Plain Text, Markdown, Client Reply, or **`AGENT.md`** |

---

## 5. Planned Features, Technology Stack, Integrations & Data Sources

### 5.1 Planned MVP Features (Mapped to Prompt Capabilities)

| Prompt Capability | BriefReady Feature | Priority |
| :--- | :--- | :---: |
| Accept one pasted request & show original wording alongside review | Persistent left-pane original request viewer with inline Green/Amber highlights + 3–4 sample requests | MVP (Core) |
| Extract explicit deliverables, features, constraints, dates & responsibilities | Structured extraction schema across 7 core pillars: Goal, Deliverables/Pages, Features, Content/Assets, Timeline, Budget/Constraints, Definition of Done | MVP (Core) |
| Label Confirmed / Unclear / Missing and cite relevant phrase | Tri-state status badges + **programmatic verbatim quote verifier** + click-to-highlight traceability | MVP (Core) |
| Flag vague terms & identify unsettled decisions | Built-in vague-term lexicon (`modern`, `simple`, `clean`, `ASAP`, `quickly`, `affordable`, `soon`, `like X`) with risk explanations + missing-decision detector | MVP (Core) |
| Generate editable brief & checklist (`To be confirmed` for unresolved) | Inline-editable Brief & Deliverables Checklist; provenance badge distinguishes `Client-quoted` vs. `Edited by you` | MVP (Core) |
| Prioritised short list of client questions to copy & send | Ranked Blocker / High / Optional questions capped for readability, ready-to-send reply formatter + one-click Copy | MVP (Core) |
| Visual scope overview *(originality enhancement)* | **Interactive Scope Tree & Graph View** linked to source highlights | Improvement #2 |
| Strict AI-handoff export *(originality enhancement)* | **Evidence-Only `AGENT.md` Generator** (Confirmed + `DO NOT ASSUME` block) + Local PII Masking toggle | Improvement #3 |

### 5.2 Explicitly Out of Scope (Feasibility & Scope Discipline)
To stay tightly aligned with the problem statement and finish cleanly within the build window, BriefReady will **not** include:
- Third-party SaaS integrations (no Gmail, Slack, Notion, Linear, or Jira OAuth).
- User accounts, login walls, cloud databases, or cross-device sync.
- Multi-message CRM threads, invoicing, Kanban boards, or general-purpose AI chat.
- Autonomous sending of emails or messages to clients.

### 5.3 Technology Stack

| Layer | Planned Choice | Reason |
| :--- | :--- | :--- |
| **Frontend Framework** | React + TypeScript + Vite | Fast local dev, strict typing for extraction schemas and quote spans, lightweight static bundle |
| **Styling & UI** | Tailwind CSS + crisp accessible component primitives | Clean split-pane layout, strong contrast, responsive desktop/tablet/mobile support |
| **Scope Tree & Graph** | Lightweight custom SVG hierarchy (or React Flow / D3 hierarchy evaluated during Round 2) | Smooth pan/focus, custom solid/dashed/hollow accessible node states, zero bloated backend dependency |
| **Hybrid Extraction Engine** | 1) Deterministic TS scanner (vague lexicon, dates, numbers, URLs, deliverable verbs)<br>2) Structured JSON-schema LLM extraction (Gemini API via lightweight serverless proxy or optional user key)<br>3) Programmatic verbatim quote verifier + deterministic offline fallback | Combines nuanced language understanding with strict anti-hallucination verification and 100% uptime even when API keys are absent or rate-limited |
| **Persistence** | Browser `localStorage` only | Zero backend infrastructure, instant privacy, persists user edits across refreshes |
| **Deployment** | **Firebase Hosting** (static web hosting, plus optional stateless Cloud Functions proxy if hosted LLM mode is enabled; zero Firestore/Auth required for brief storage) | Public judge-accessible link with zero database maintenance |

### 5.4 Integrations & Data Sources
- **External SaaS Integrations:** None required.
- **Built-In Data Sources:**
  - Curated **vague-term lexicon** (categorized by ambiguity type: aesthetic, speed/schedule, complexity, budget, comparison-without-spec).
  - **Core brief pillar checklist** (Goal, Scope/Pages, Key Features, Content & Assets, Timeline & Milestones, Budget/Constraints, Definition of Done & Handoff).
  - **3–4 synthetic sample requests** written specifically for demos and testing (Bakery Website, Landing Page Redesign, Task Dashboard, Mobile Feature Add-on).

### 5.5 Planned Disclosures (General Rules 6 & 7)
To ensure full transparency for judges, the repository `README.md` in Rounds 2–3 will maintain an up-to-date disclosure log covering:

| Category | Item | License / Notes |
| :--- | :--- | :--- |
| Open-Source Frameworks & Libraries | React, Vite, TypeScript, Tailwind CSS, icon library (e.g., `lucide-react`), optional graph library if used | MIT / Apache-2.0 — exact versions listed in `package.json` |
| AI Model / API (Optional Live Analysis) | Gemini API (structured JSON extraction, if enabled) | Clearly marked as optional; deterministic fallback handles offline/no-key mode |
| Conceptual Inspiration | Visual flow-tree & graph layout concept inspired by the team's earlier *PlanFlow* idea | **No code, assets, or commits reused.** BriefReady is written 100% fresh inside the official build window |
| Design & UI Inspiration Tools | **Google Stitch**, **Figma**, **Mobbin** | UI layout exploration, wireframing, component design, and design pattern references |
| AI-Assisted Development Tools | **Google Antigravity**, **Claude Code** | Disclosed per General Rule 7; specific AI-assisted components will be documented in the repo `README.md` |
| Hosting Platform | **Firebase Hosting** | Static deployment for public judge-accessible URL (zero database/auth required for local-first drafts) |

---

## 6. Responsible Design: Privacy, Security, Accessibility & Human Oversight

### 6.1 Privacy
- **Local-First by Default:** Pasted client requests and edited drafts live only in browser memory and `localStorage` — no database, no analytics logging of message contents, and no user account required.
- **Client-Side PII Masking Toggle:** Users can mask emails, phone numbers, URLs, and labeled client names *locally* before invoking any optional LLM endpoint, then restore original tokens locally in the rendered brief.
- **Clear Mode Indicator:** UI explicitly displays whether analysis ran in **100% Local Deterministic Mode** or **LLM-Assisted + Quote-Verified Mode** so users always know whether text left their browser.

### 6.2 Security
- **No Exposed Secrets:** In hosted LLM mode, API calls route through a stateless serverless proxy so API keys are never bundled into frontend code.
- **XSS-Safe Rendering:** Original client text and highlight spans are rendered declaratively as escaped React text nodes (no `dangerouslySetInnerHTML` or raw HTML injection).
- **Strict Output Validation:** All LLM JSON responses pass schema validation *and* the verbatim quote verifier before entering application state.
- **Input Size Bounds:** Graceful length limits and error handling protect against oversized pastes or malformed responses.

### 6.3 Accessibility
- **Color-Independent Status Signalling:** Every `Confirmed`, `Unclear`, and `Missing` item uses **3 distinct visual cues** — text label, icon (`✓` / `?` / `!`), and border style (Solid / Dashed / Hollow) — in addition to color (Green / Amber / Red), in both the Audit List and the Scope Tree/Graph.
- **Contrast & Readability:** WCAG AA contrast targets across light/dark surfaces, legible monospace accents for quoted phrases and `AGENT.md` output.
- **Keyboard Navigation & Screen Readers:** Full tab/focus support for switching views, selecting graph nodes, editing brief fields, and copying outputs, with ARIA labels and copy-confirmation live regions.

### 6.4 Human Oversight
- **Human-in-the-Loop Gate:** BriefReady never sends messages automatically and never finalizes scope on the user's behalf.
- **Anti-Guessing Lock:** Unsettled fields default visibly to **`To be confirmed`** and cannot be silently auto-populated by AI.
- **Clear Provenance Labels:** Manual user edits are stamped **`Edited by you`** so client-quoted evidence is never confused with assumptions or offline phone-call notes.

---

## 7. Development Plan, Three Planned Improvements, Role Allocation & Expected Impact

### 7.1 The Three Named Improvements *(Tracked for Round 2 [15 pts] & Round 3 [20 pts])*

| # | Improvement Name | What It Solves | How Judges Can Verify It |
| :-: | :--- | :--- | :--- |
| **1** | **Programmatic Quote Verifier & Offline Deterministic Fallback** | Prevents AI-hallucinated claims from appearing as `Confirmed` and ensures the app never crashes when API keys are missing/rate-limited | Test cases showing mismatched/paraphrased quotes downgraded to unverified; toggle **Local Mode** or disconnect API and confirm full analysis still runs |
| **2** | **Interactive Scope Tree & Graph View** | Lets freelancers and clients grasp confirmed vs. ambiguous vs. missing scope in 2 seconds instead of reading a dense checklist | Click any node (Solid Green / Dashed Amber / Hollow Red) and verify it highlights the exact verbatim quote in the original message pane |
| **3** | **Dual-Audience Export (`Client Reply` + Evidence-Only `AGENT.md`) with Local PII Masking** | Serves both non-technical clients (polite, capped 3–5 question reply) and AI-assisted builders (strict `DO NOT ASSUME` spec), while protecting confidential client details | Toggle PII masking, copy the prioritised Client Reply, and download/inspect `AGENT.md` confirming zero unverified assumptions enter the confirmed block |

### 7.2 Phased Development Plan

| Phase | Milestone | Key Deliverables |
| :--- | :--- | :--- |
| **Round 1 — The Plan** | Architecture & problem lock | Completed `ROUND1_PLAN.md`; initial user-validation interviews collected; Scope Tree/Graph data schema finalized |
| **Round 2 — The Build (MVP)** | Fresh repo & core end-to-end flow | Fresh Vite + React + TS + Tailwind repo; Paste → Analyze → Highlight → Edit → Copy workflow working end to end; hybrid engine + deterministic fallback + quote verifier (#1); Scope Tree/Graph view (#2); Client Reply + `AGENT.md` export + PII masking (#3); live deployed link; `README.md` with disclosures; initial user testing notes |
| **Round 3 — The Finish (Polish)** | Reliability, accessibility & evidence | Automated unit tests for quote verifier, PII masker & vague-term scanner; edge-case hardening (empty/huge/non-English/emoji/code-filled pastes); WCAG AA & keyboard-nav audit; incorporated feedback from user testing; final report/presentation, limitations & roadmap |

### 7.3 Team Role Allocation *(Rules 14 & 15)*

| Team Member | Role | Planned Responsibilities | Personal Contribution Verification |
| :--- | :--- | :--- | :--- |
| **Mohammed Ibrahim** | Frontend & UI Lead | Split-pane workspace UI, original-request highlighting view, editable brief/checklist/questions panels, accessibility & responsive layout | Git commits, UI demo & Figma/Stitch design handoff |
| **Mohammed Momin Sufiyan** | Frontend & UI Assistant | UI components & styling from Figma/Stitch designs, copy/export controls, usability testing support & UI polish | Git commits, component demos & test notes |
| **Irfan Ahmed** | Team Leader / Graph & AI Lead | Interactive Scope Tree & Graph engine, hybrid extraction pipeline, programmatic quote verifier, offline fallback, `AGENT.md` export & local PII masking | Git commits, architecture & verification demo |
| **Mohammed Rihan** | Graph & AI Assistant | Graph node interactions & source-highlight linking, vague-term lexicon, automated verification tests, edge-case testing & Firebase Hosting deployment | Git commits, test suite results & live deployment |

### 7.4 Expected Impact & Success Metrics

| Metric | Target | How Measured |
| :--- | :--- | :--- |
| **Unverified assumptions labeled `Confirmed`** | **0%** | Automated unit tests + manual adversarial test suite against quote verifier |
| **Time from raw paste to copyable brief + client questions** | **< 60 seconds** | Timed usability trials with real freelancers/testers |
| **Core workflow uptime without LLM API** | **100%** | Offline / no-key fallback verification in Round 2 & Round 3 demos |
| **Missed critical decisions surfaced** | **High coverage across 7 core pillars** | Checked against test corpus covering vague, partial, and urgent client requests |
| **Clarity & trust rating from testers** | `[Measure in Round 2/3 user testing]` | Post-task rating (1–5) on *"Did this prevent accidental assumptions?"* |

### 7.5 Known Risks & Mitigations
- **Risk: LLM paraphrases a quote slightly** → *Mitigation:* Quote verifier normalizes whitespace/smart quotes only; materially altered text is blocked from `Confirmed` and shown as unverified.
- **Risk: API rate limit or missing key during judging** → *Mitigation:* Built-in deterministic analyzer delivers full Confirmed/Unclear/Missing triage, Scope Tree/Graph, Brief, Questions, and `AGENT.md` offline.
- **Risk: Over-scoping into a full PM tool** → *Mitigation:* Hard boundary of **one pasted request → review → edit → copy/export**; zero external integrations.
- **Risk: Visual graph looks cluttered on long requests** → *Mitigation:* Group nodes under the 7 core brief pillars with collapsible branches and a clean List View toggle.

---

## Appendix A — Planned Extraction & Verification Schema (Reference)

```ts
type ItemStatus = "confirmed" | "unclear" | "missing";
type Provenance = "client-quoted" | "unverified-ai" | "user-edited" | "system-missing";

interface ReviewItem {
  id: string;
  pillar:
    | "goal"
    | "deliverables"
    | "features"
    | "content_assets"
    | "timeline"
    | "budget_constraints"
    | "definition_of_done";
  status: ItemStatus;
  summary: string;
  quote?: string;              // Required for confirmed/unclear; verified verbatim
  startOffset?: number;        // Character span in original request for highlight link
  endOffset?: number;
  whyUnclear?: string;         // Populated for vague phrases
  provenance: Provenance;
}

interface BriefReadyReport {
  originalRequest: string;
  analysisMode: "local-deterministic" | "llm-verified";
  items: ReviewItem[];
  deliverablesChecklist: { id: string; text: string; confirmed: boolean; done: boolean; provenance: Provenance }[];
  clientQuestions: { id: string; priority: "blocker" | "high" | "optional"; question: string; linkedItemId: string }[];
}
```
