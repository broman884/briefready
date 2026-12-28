import { describe, expect, it } from "vitest";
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
});
