import { describe, expect, it } from "vitest";
import { QUICK_PROMPTS, QUICK_SUGGESTIONS } from "../data/quickSuggestions";
import { SAMPLE_REQUESTS } from "../data/sampleRequests";
import { analyzeRequest } from "../engine/analyzer";
import { analyzeDeterministic } from "../engine/deterministic";
import { computeReadiness, formatUpgradedPrompt } from "../engine/exporters";
import { applyFollowUpMessage, applyQuickPick } from "../engine/refiner";
import { PILLAR_ORDER } from "../types/brief";

describe("quickSuggestions", () => {
  it("provides 3 concise options and a prompt for every pillar", () => {
    for (const pillar of PILLAR_ORDER) {
      expect(QUICK_SUGGESTIONS[pillar]).toHaveLength(3);
      for (const option of QUICK_SUGGESTIONS[pillar]) {
        expect(option.trim().length).toBeGreaterThan(3);
      }
      expect(QUICK_PROMPTS[pillar].trim().length).toBeGreaterThan(8);
    }
  });
});

describe("deterministic follow-up phrase matching", () => {
  it("matches standalone timeline dates, durations, and weekdays without affecting vague phrases", () => {
    const positiveCases = [
      "May 15",
      "15 May",
      "June 1st",
      "2 weeks",
      "10 days",
      "by Friday",
    ];

    for (const phrase of positiveCases) {
      const res = analyzeDeterministic(phrase);
      const timelineConfirmed = res.items.filter(
        (i) => i.pillar === "timeline" && i.status === "confirmed"
      );
      expect(timelineConfirmed.length, `Expected timeline match for "${phrase}"`).toBeGreaterThan(0);
    }

    const vagueCases = ["by next month", "ASAP", "quickly"];
    for (const phrase of vagueCases) {
      const res = analyzeDeterministic(phrase);
      expect(
        res.items.some((i) => i.pillar === "timeline" && i.status === "confirmed"),
        `Did not expect confirmed timeline for "${phrase}"`
      ).toBe(false);
      expect(
        res.items.some((i) => i.pillar === "timeline" && i.status === "unclear"),
        `Expected unclear timeline for "${phrase}"`
      ).toBe(true);
    }
  });

  it("matches natural content_assets, definition_of_done, and budget phrases", () => {
    const contentCases = [
      "client will provide photos",
      "client sends photos",
      "client provides copy",
      "we'll write copy",
      "we provide assets",
      "photos ready",
      "they'll send photos",
      "they will send photos",
    ];
    for (const phrase of contentCases) {
      const res = analyzeDeterministic(phrase);
      expect(
        res.items.some((i) => i.pillar === "content_assets" && i.status === "confirmed"),
        `Expected content_assets match for "${phrase}"`
      ).toBe(true);
    }

    const dodCases = [
      "2 revisions",
      "1 revision",
      "3 revision rounds",
      "deploy to Netlify",
      "deploy to Vercel",
      "deploy to Firebase",
      "hand off source code",
    ];
    for (const phrase of dodCases) {
      const res = analyzeDeterministic(phrase);
      expect(
        res.items.some((i) => i.pillar === "definition_of_done" && i.status === "confirmed"),
        `Expected definition_of_done match for "${phrase}"`
      ).toBe(true);
    }

    const budgetCases = [
      "$1,500",
      "₹50,000",
      "€1,500",
      "budget is $1,500",
      "budget $1,500",
      "fixed budget of $2,000",
    ];
    for (const phrase of budgetCases) {
      const res = analyzeDeterministic(phrase);
      expect(
        res.items.some((i) => i.pillar === "budget_constraints" && i.status === "confirmed"),
        `Expected budget_constraints match for "${phrase}"`
      ).toBe(true);
    }

    // Bare "fixed budget" without a numeric figure must NOT be confirmed
    const bareFixed = analyzeDeterministic("fixed budget");
    expect(
      bareFixed.items.some(
        (i) => i.pillar === "budget_constraints" && i.status === "confirmed"
      )
    ).toBe(false);
  });
});

describe("refiner", () => {
  it("applyQuickPick stamps user-edited, appends no fake quote, and unchecks linked missing question", async () => {
    const bakery = SAMPLE_REQUESTS.find((s) => s.id === "bakery-website")!;
    const { report } = await analyzeRequest(bakery.text, {
      maskPii: false,
      preferLlm: false,
    });

    // Ensure there is an included question linked to missing-content_assets or force one
    const withIncludedMissing = {
      ...report,
      clientQuestions: report.clientQuestions.map((q) =>
        q.linkedItemId === "missing-content_assets" ? { ...q, included: true } : q
      ),
    };
    const originalItemCount = withIncludedMissing.items.length;

    const updated = applyQuickPick(
      withIncludedMissing,
      "content_assets",
      "Client provides final copy & photos"
    );

    expect(updated.briefFields.content_assets).toEqual({
      value: "Client provides final copy & photos",
      provenance: "user-edited",
    });
    expect(updated.briefFields.content_assets.provenance).not.toBe("client-quoted");
    expect(updated.items.length).toBe(originalItemCount);
    expect(
      updated.items.some(
        (i) => i.pillar === "content_assets" && i.status === "confirmed"
      )
    ).toBe(false);

    const linkedQuestion = updated.clientQuestions.find(
      (q) => q.linkedItemId === "missing-content_assets"
    );
    expect(linkedQuestion?.included).toBe(false);
  });

  it("applyFollowUpMessage resolves budget, timeline, and content_assets as user-edited and updates readiness & questions", async () => {
    const bakery = SAMPLE_REQUESTS.find((s) => s.id === "bakery-website")!;
    const { report } = await analyzeRequest(bakery.text, {
      maskPii: false,
      preferLlm: false,
    });

    // Mark the missing questions included so we can verify shrinking directly
    const seededReport = {
      ...report,
      clientQuestions: report.clientQuestions.map((q) =>
        q.linkedItemId.startsWith("missing-") ? { ...q, included: true } : q
      ),
    };

    const beforeReadiness = computeReadiness(seededReport);
    const beforeIncluded = seededReport.clientQuestions.filter((q) => q.included).length;

    const result = applyFollowUpMessage(
      seededReport,
      "Budget is $1,500, launch May 15, and they'll send photos"
    );

    expect(result.resolvedPillars).toEqual([
      "content_assets",
      "timeline",
      "budget_constraints",
    ]);

    for (const pillar of result.resolvedPillars) {
      expect(result.report.briefFields[pillar].provenance).toBe("user-edited");
      expect(result.report.briefFields[pillar].provenance).not.toBe("client-quoted");
    }

    expect(result.report.briefFields.budget_constraints.value).toContain("$1,500");
    expect(result.report.briefFields.timeline.value).toContain("May 15");
    expect(result.report.briefFields.content_assets.value.toLowerCase()).toContain(
      "photos"
    );

    // Must not inject fake confirmed items into locked original report.items
    expect(result.report.items).toEqual(seededReport.items);

    // Must append FollowUpTurn
    expect(result.report.followUps).toHaveLength(1);
    expect(result.report.followUps?.[0].userText).toBe(
      "Budget is $1,500, launch May 15, and they'll send photos"
    );
    expect(result.report.followUps?.[0].resolvedPillars).toEqual(
      result.resolvedPillars
    );
    expect(result.summary).toContain("Updated 3 pillars");

    // Readiness rises and included client questions shrink
    const afterReadiness = computeReadiness(result.report);
    expect(afterReadiness.userEditedCount).toBe(3);
    expect(afterReadiness.settledCount).toBe(beforeReadiness.settledCount + 3);
    const afterIncluded = result.report.clientQuestions.filter((q) => q.included).length;
    expect(afterIncluded).toBeLessThan(beforeIncluded);
  });

  it("applyFollowUpMessage tags new deliverables/features as user-edited and unconfirmed", async () => {
    const bakery = SAMPLE_REQUESTS.find((s) => s.id === "bakery-website")!;
    const { report } = await analyzeRequest(bakery.text, {
      maskPii: false,
      preferLlm: false,
    });

    const result = applyFollowUpMessage(
      report,
      "Please also include a pricing table and dark mode."
    );

    const pricing = result.report.deliverablesChecklist.find((d) =>
      d.text.toLowerCase().includes("pricing table")
    );
    expect(pricing).toBeDefined();
    expect(pricing?.confirmed).toBe(false);
    expect(pricing?.provenance).toBe("user-edited");
  });

  it("applyFollowUpMessage on vague non-answer resolves 0 pillars and invents no facts", async () => {
    const bakery = SAMPLE_REQUESTS.find((s) => s.id === "bakery-website")!;
    const { report } = await analyzeRequest(bakery.text, {
      maskPii: false,
      preferLlm: false,
    });

    const result = applyFollowUpMessage(report, "sounds good thanks");

    expect(result.resolvedPillars).toEqual([]);
    expect(result.report.briefFields).toEqual(report.briefFields);
    expect(result.report.items).toEqual(report.items);
    expect(result.report.deliverablesChecklist).toEqual(report.deliverablesChecklist);
    expect(result.report.followUps).toHaveLength(1);
    expect(result.summary.toLowerCase()).toContain("no new concrete facts");
  });
});

describe("formatUpgradedPrompt", () => {
  it("separates client-quoted, quick-fix/follow-up, and still-to-be-confirmed sections cleanly", async () => {
    const bakery = SAMPLE_REQUESTS.find((s) => s.id === "bakery-website")!;
    const { report } = await analyzeRequest(bakery.text, {
      maskPii: false,
      preferLlm: false,
    });

    const picked = applyQuickPick(
      report,
      "definition_of_done",
      "2 revision rounds + live deployment"
    );
    const refined = applyFollowUpMessage(
      picked,
      "Budget is $1,500, launch May 15, and they'll send photos"
    ).report;

    const prompt = formatUpgradedPrompt(refined);

    expect(prompt).toContain("# Bakery Website — BriefReady Upgraded Brief");
    expect(prompt).toContain("Readiness:");
    expect(prompt).toContain("(+4 confirmed by you)");
    expect(prompt).toContain("## Confirmed Scope (Quoted from Original Request)");
    expect(prompt).toContain("## Confirmed via Quick-Fix / Follow-Up (Edited by You)");
    expect(prompt).toContain("## Still To Be Confirmed — DO NOT ASSUME");
    expect(prompt).toContain("## Deliverables Checklist");
    expect(prompt).toContain(
      'Do NOT invent scope for items listed under "Still To Be Confirmed".'
    );

    const quotedSection =
      prompt
        .split("## Confirmed Scope (Quoted from Original Request)")[1]
        ?.split("## ")[0] ?? "";
    const editedSection =
      prompt
        .split("## Confirmed via Quick-Fix / Follow-Up (Edited by You)")[1]
        ?.split("## ")[0] ?? "";

    // Client-quoted facts stay strictly in Quoted section
    expect(quotedSection.toLowerCase()).toContain("menu");
    expect(quotedSection).not.toContain("$1,500");
    expect(quotedSection).not.toContain("2 revision rounds + live deployment");

    // Quick-fix & follow-up edits stay strictly in Edited section
    expect(editedSection).toContain("$1,500");
    expect(editedSection).toContain("May 15");
    expect(editedSection).toContain("2 revision rounds + live deployment");
  });
});
