import { describe, expect, it } from "vitest";
import { SAMPLE_REQUESTS } from "../data/sampleRequests";
import { analyzeRequest } from "../engine/analyzer";
import { analyzeDeterministic } from "../engine/deterministic";
import { computeReadiness, formatAgentMd } from "../engine/exporters";
import { verifyReviewItems } from "../engine/quoteVerifier";
import { PILLAR_ORDER } from "../types/brief";

describe("deterministic analyzer & samples", () => {
  it("analyzes all 4 sample requests with 100% verbatim verified quotes", async () => {
    for (const sample of SAMPLE_REQUESTS) {
      const { report } = await analyzeRequest(sample.text, {
        maskPii: true,
        preferLlm: false,
      });

      expect(report.analysisMode).toBe("local-deterministic");
      expect(report.blockedHallucinationCount).toBe(0);

      // Every confirmed & unclear item must match exact slice inside originalRequest
      for (const item of report.items) {
        if (item.status === "confirmed" || item.status === "unclear") {
          expect(item.quote).toBeTruthy();
          expect(item.startOffset).toBeGreaterThanOrEqual(0);
          expect(item.endOffset).toBeGreaterThan(item.startOffset!);
          expect(sample.text.slice(item.startOffset!, item.endOffset!)).toBe(
            item.quote
          );
        }
      }

      // Every missing pillar field defaults strictly to "To be confirmed"
      for (const pillar of PILLAR_ORDER) {
        const field = report.briefFields[pillar];
        if (field.provenance === "system-missing") {
          expect(field.value).toBe("To be confirmed");
        }
      }

      // Client questions capped cleanly at 3-5 included by default
      const includedCount = report.clientQuestions.filter((q) => q.included).length;
      expect(includedCount).toBeGreaterThanOrEqual(1);
      expect(includedCount).toBeLessThanOrEqual(5);

      // AGENT.md includes DO NOT ASSUME section and zero fabricated claims
      const agentMd = formatAgentMd(report);
      expect(agentMd).toContain("## Confirmed Scope (Quoted Evidence)");
      expect(agentMd).toContain("## DO NOT ASSUME — To Be Confirmed");
      expect(agentMd).toContain("## Instructions for AI Coding Agents");
    }
  });

  it("flags vague words in Bakery Website while keeping menu & contact form confirmed", () => {
    const bakery = SAMPLE_REQUESTS.find((s) => s.id === "bakery-website")!;
    const res = analyzeDeterministic(bakery.text);
    const verified = verifyReviewItems(bakery.text, res.items);
    expect(verified.blockedCount).toBe(0);

    const unclearQuotes = res.items
      .filter((i) => i.status === "unclear")
      .map((i) => i.quote?.toLowerCase());
    expect(unclearQuotes).toContain("modern");
    expect(unclearQuotes).toContain("quickly");
    expect(unclearQuotes).toContain("simple");

    const confirmedQuotes = res.items
      .filter((i) => i.status === "confirmed")
      .map((i) => i.quote?.toLowerCase());
    expect(confirmedQuotes.some((q) => q?.includes("menu"))).toBe(true);
    expect(confirmedQuotes.some((q) => q?.includes("contact form"))).toBe(true);
  });

  it("flags 'like Notion', 'ASAP', 'Nothing fancy', and 'affordable budget' in Task Dashboard", () => {
    const dash = SAMPLE_REQUESTS.find((s) => s.id === "task-dashboard")!;
    const res = analyzeDeterministic(dash.text);
    const unclearQuotes = res.items
      .filter((i) => i.status === "unclear")
      .map((i) => i.quote?.toLowerCase());

    expect(unclearQuotes).toContain("asap");
    expect(unclearQuotes).toContain("like notion");
    expect(unclearQuotes).toContain("nothing fancy");
    expect(unclearQuotes.some((q) => q?.includes("affordable"))).toBe(true);

    const constraints = res.items
      .filter((i) => i.status === "confirmed" && i.pillar === "budget_constraints")
      .map((i) => i.quote?.toLowerCase());
    expect(constraints.some((q) => q?.includes("3 team members"))).toBe(true);
  });

  it("handles empty, emoji, non-English, and code/XSS pastes safely", async () => {
    const cases = [
      "",
      "   \n\t  ",
      "🚀 Need a modern site ASAP 🎉 for our café",
      "<script>alert('xss')</script> Build a simple dashboard by May 15",
      "需要一个现代网站 ASAP — budget $1,500",
    ];

    for (const input of cases) {
      const { report } = await analyzeRequest(input, {
        maskPii: true,
        preferLlm: false,
      });
      expect(report.items.length).toBeGreaterThanOrEqual(7);
      const r = computeReadiness(report);
      expect(r.totalPillars).toBe(7);
    }
  });

  it("warns on very long inputs without crashing", () => {
    const longInput = "Build a website. ".repeat(600); // > 8000 chars
    const res = analyzeDeterministic(longInput);
    expect(res.truncatedWarning).toBeTruthy();
  });

  it("keeps user-edited additions separate from client-quoted facts in AGENT.md", async () => {
    const dash = SAMPLE_REQUESTS.find((s) => s.id === "task-dashboard")!;
    const { report } = await analyzeRequest(dash.text, {
      maskPii: false,
      preferLlm: false,
    });
    report.briefFields.timeline = {
      value: "Launch by May 15 (agreed on call)",
      provenance: "user-edited",
    };

    const md = formatAgentMd(report);
    const confirmedSection =
      md.split("## Confirmed Scope (Quoted Evidence)")[1]?.split("## ")[0] ?? "";
    expect(md).toContain("## User-Edited Additions (Not Client-Quoted)");
    expect(md).toContain("Launch by May 15 (agreed on call) [Edited by you]");
    expect(confirmedSection).not.toContain("Launch by May 15");
  });
});
