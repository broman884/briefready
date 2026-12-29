import { describe, expect, it } from "vitest";
import { getQuickSuggestionsForRequest } from "../data/quickSuggestions";
import { analyzeRequest } from "../engine/analyzer";

describe("analyzer fallback & modes", () => {
  it("runs 100% locally when preferLlm is false", async () => {
    const { report, fallbackNotice } = await analyzeRequest(
      "Build a simple website with a contact form.",
      { maskPii: true, preferLlm: false }
    );
    expect(report.analysisMode).toBe("local-deterministic");
    expect(fallbackNotice).toBeUndefined();
    expect(report.blockedHallucinationCount).toBe(0);
  });

  it("gracefully falls back to local deterministic mode if LLM backend is disabled or fails", async () => {
    const { report, fallbackNotice } = await analyzeRequest(
      "Build a modern website quickly for my bakery. Needs a menu and contact form.",
      { maskPii: true, preferLlm: true, useFirebaseAi: false }
    );
    expect(report.analysisMode).toBe("local-deterministic");
    expect(fallbackNotice).toBeTruthy();
    expect(report.items.length).toBeGreaterThanOrEqual(7);
    expect(report.blockedHallucinationCount).toBe(0);
  });

  it("deduplicates repeated quotes and handles XSS payloads safely as plain text", async () => {
    const payload =
      "<script>alert('xss')</script> Build a site quickly and quickly ASAP.";
    const { report } = await analyzeRequest(payload, {
      maskPii: true,
      preferLlm: false,
    });
    const unclearQuotes = report.items
      .filter((i) => i.status === "unclear" && i.quote)
      .map((i) => `${i.pillar}|${i.quote!.trim().toLowerCase()}`);
    expect(new Set(unclearQuotes).size).toBe(unclearQuotes.length);
    expect(report.originalRequest).toContain("<script>alert('xss')</script>");
  });

  it("tailors quick-pick options to game and general domains instead of website-only chips", () => {
    const game = getQuickSuggestionsForRequest(
      "I want to make a game where we travel between worlds(3D & 2D) and fight like mertovina games"
    );
    expect(game.domain).toBe("game");
    expect(game.suggestions.features.join(" ").toLowerCase()).not.toContain(
      "contact form"
    );
    expect(game.suggestions.features.join(" ").toLowerCase()).not.toContain(
      "cms"
    );

    const general = getQuickSuggestionsForRequest(
      "Build a custom wooden dining table for six people"
    );
    expect(general.domain).toBe("general");
    expect(general.suggestions.features.join(" ").toLowerCase()).not.toContain(
      "cms"
    );
  });
});
