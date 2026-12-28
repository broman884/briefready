# BriefReady — Evidence-First Project Brief Reviewer & Scope Graph Studio

**Event:** HackTheFuture Hackathon — Round 2: The Build  
**Team:** **GND STUDIO**  
**Live Demo:** https://briefready-gnd.web.app *(zero sign-in required — Firebase Hosting)*  
**Source Code:** https://github.com/broman884/briefready  
**Core Rule:** *No assumption is ever presented as a confirmed fact.*

BriefReady turns one raw, pasted client project request (WhatsApp, Slack, DM, or email) into an **auditable, editable brief** backed by **exact verbatim quotes**, an interactive **Scope Tree & Graph**, a **prioritised Client Reply** (Friendly / Direct / Formal), and an **evidence-only `AGENT.md`** specification for AI coding agents.

---

## Completed Round 2 Features

1. **Zero-Login Split-Pane Workspace:** Paste any request (or click 1 of 4 built-in realistic samples: *Bakery Website*, *Landing Page Redesign*, *Task Dashboard*, *Mobile Feature Add-on*) and get a full review in under a second.
2. **Programmatic Quote Verifier & 100% Offline Deterministic Engine *(Improvement #1)*:**
   - Every `Confirmed` and `Unclear` item must exist verbatim inside the original pasted request (exact substring first, smart-quote/whitespace-normalized offset mapping second).
   - Paraphrased or missing-quote claims are blocked from `Confirmed` and downgraded to `unclear` with provenance `unverified-ai`.
   - Includes a live **`Run Hallucination Check`** button inside *Audit & Gaps* proving the guardrail in real time.
   - Default **Gemini AI (`gemini-3.5-flash-lite`)** via Firebase AI Logic structured JSON mode with a **1-click Local Offline Mode toggle**, optional session-only custom API key inside Settings, and automatic graceful fallback to offline deterministic analysis.
3. **Interactive Scope Tree & Graph View *(Improvement #2)*:**
   - Collapsible horizontal SVG tree mapping **Client Request → 7 Core Pillars → Leaf Evidence Nodes**.
   - Color-independent **tri-cue accessibility** (color + icon + border style): Solid Green (`✓ Confirmed`), Dashed Amber (`? Unclear`), Dotted Hollow Red (`! Missing`), plus Indigo badge for `Edited by you`.
   - Filter pills (`All` / `Confirmed` / `Unclear` / `Missing`), Expand/Collapse controls, keyboard focus support, and a bottom Node Inspector strip linked to `SourcePane` highlights and Client Questions.
4. **Editable Brief, Deliverables Checklist & Fact-vs-Edit Provenance:**
   - All unresolved pillars literally display **`To be confirmed`**.
   - Manual edits are tagged **`Edited by you`** (never `Client-quoted`) and dynamically sync the Scope Readiness Gauge, Scope Tree, and `AGENT.md`.
   - Deliverables Checklist separates *Confirmed (Client-Quoted)* from *Pending Confirmation / Added*.
5. **Dual-Audience Export & Local PII Masking *(Improvement #3)*:**
   - **Client Reply Composer:** Prioritised Blocker / High / Optional questions capped at top 3–5 by default, editable & reorderable, with *Friendly / Direct / Formal* tone switcher and one-click Copy.
   - **Evidence-Only `AGENT.md`:** Strictly separates `Confirmed Scope (Quoted Evidence)`, `User-Edited Additions`, and `DO NOT ASSUME — To Be Confirmed` (with Copy & Download `.md`).
   - **Client-Side PII Masking:** Masks emails (`[EMAIL_1]`), phone numbers (`[PHONE_1]`), URLs (`[URL_1]`), and labeled names (`[NAME_1]`) locally in the browser before any optional API call, with optional masked `AGENT.md` export.

---

## Architecture

```text
src/
├── types/brief.ts              # Shared TS schema (MCP-ready pure types)
├── data/
│   ├── vagueLexicon.ts         # 50+ categorized vague-term & relative-date rules
│   └── sampleRequests.ts       # 4 demo archetypes (with realistic dummy PII)
├── engine/                     # 100% pure TypeScript (zero DOM dependency)
│   ├── piiMasker.ts            # Local regex PII masking & round-trip unmasking
│   ├── quoteVerifier.ts        # Verbatim span verifier & hallucination guard
│   ├── deterministic.ts        # Offline extractor across 7 core brief pillars
│   ├── llmClient.ts            # Optional Gemini JSON-schema extractor
│   ├── analyzer.ts             # Orchestrator: PII -> Engine -> Quote Verifier
│   └── exporters.ts            # Readiness, Plain Text, Markdown, Reply, AGENT.md
├── components/                 # Accessible React + Tailwind CSS split-pane UI
└── __tests__/                  # Vitest unit tests (quoteVerifier, piiMasker, deterministic)
```

> **Note on Security:** Zero `dangerouslySetInnerHTML`. All source highlights are rendered as safe escaped React text nodes. No API keys are bundled; optional user keys stay solely in browser `sessionStorage`.

---

## Local Setup & Commands

```bash
npm install
npm run dev      # Start local Vite dev server
npm test         # Run Vitest unit tests (27/27 passing)
npm run build    # TypeScript strict check + production bundle in dist/
```

### Deploy to Firebase Hosting

```bash
npx firebase-tools@latest deploy --only hosting
```

*(Configured via `firebase.json` serving `dist/` with SPA rewrite `**` → `/index.html`.)*

---

## Disclosures (HackTheFuture Rules 6 & 7)

- **100% Fresh Code:** All BriefReady code was written fresh during the Round 2 window. Zero code or assets were copied from `broman884/planflow` or any prior repository.
- **Conceptual Inspiration:** Visual flow-tree concept inspired by the team's earlier *PlanFlow* idea (**no code reused**).
- **Open-Source Libraries:** React 19, Vite 6, TypeScript 5.8, Tailwind CSS 4, `framer-motion`, `lucide-react`, Vitest 3.
- **Design & UI Inspiration:** **Google Stitch** (project `projects/4485363738355708910`, screen `50dd4c312cf942a28b71a19562c327de` — *Editorial Ink & Paper* design system with `Newsreader`, `Inter`, and `JetBrains Mono`; earlier iteration explored in `projects/7408909472167751851`), Figma (read-only View seat). Note: **Mobbin** required a paid plan, so it was not used.
- **AI-Assisted Development:** Google Antigravity, Claude Code.
- **Optional AI API:** **Google Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`)** via **Firebase AI Logic (`firebase/ai`, `GoogleAIBackend`)** as the **default live mode** (zero API key required), with a **1-click toggle to 100% Local Offline Mode** and automatic fallback on any network/provisioning error. *(Production hardening recommendation: enable Firebase App Check with reCAPTCHA Enterprise on `briefready-gnd`.)*
- **Hosting:** Firebase Hosting (static SPA, no database or auth required).

---

## Team GND STUDIO Contributions (Rules 14 & 15)

| Member | Role | Focus Areas |
| :--- | :--- | :--- |
| **Irfan Ahmed** | Team Leader / Graph & AI Lead | Scope Tree & Graph architecture, hybrid extraction pipeline, programmatic quote verifier, offline fallback, `AGENT.md` export, local PII masking |
| **Mohammed Ibrahim** | Frontend & UI Lead | Split-pane studio layout, inline verbatim highlight viewer, editable brief/checklist/questions panels, responsive & WCAG AA polish |
| **Mohammed Momin Sufiyan** | Frontend & UI Assistant | Reusable UI components, tone switcher & copy/export UX, sample request curation, usability polish |
| **Mohammed Rihan** | Graph & AI Assistant | Graph node-to-source linking, vague-term lexicon expansion, Vitest automated unit tests, edge-case testing, Firebase Hosting deploy |

---

## Planned Round 3 Improvements (Meaningful Functional Additions)

1. **Client Follow-Up Reply Reconciler (Scope Diffing):** Paste the client's reply to your clarification questions to auto-promote answered `To be confirmed` fields to verified `Client-quoted` items, recalculate Readiness, and detect newly introduced scope creep or contradictions.
2. **Project-Type Lens Packs & Scope Risk Analyzer:** Domain-specific rule packs (*Website*, *SaaS/Web App*, *Mobile App*, *UI/Brand Design*) adapting missing-decision checks (e.g., App Store/OS targets, auth/roles) and computing a transparent Scope Risk breakdown.
3. **Client-Ready Scope Sign-Off PDF Export + Local Brief History + Optional MCP Server:** Printable/PDF Client Scope Approval Sheet separating *Agreed & Quoted* vs. *Open Decisions*, a local-only History sidebar (zero login/cloud DB), and a thin **BriefReady MCP Server** wrapping `src/engine/*` so coding agents (Cursor, Antigravity, Claude Code) can verify briefs and block hallucinated scope directly over stdio.

---

## Real User Validation Log *(Rule 17 — Genuine Feedback Only)*

> *No fabricated responses are included. Populate this table only with real, verifiable testers after live testing.*

| ID | Tester Role (Anonymised) | Task Completed | Anything Falsely `Confirmed`? | Trust Rating (1–5) | Real Feedback / Next Fix |
| :---: | :--- | :--- | :--- | :---: | :--- |
| R1 | `[PENDING REAL TESTER]` | `[Paste + Review + Copy Reply]` | `[Yes / No]` | `[ /5]` | `[Real quote]` |
| R2 | `[PENDING REAL TESTER]` | `[Paste + Review + Copy Reply]` | `[Yes / No]` | `[ /5]` | `[Real quote]` |
| R3 | `[PENDING REAL TESTER]` | `[Paste + Review + Copy Reply]` | `[Yes / No]` | `[ /5]` | `[Real quote]` |
