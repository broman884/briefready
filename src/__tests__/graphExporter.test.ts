import { describe, expect, it } from "vitest";
import { SAMPLE_REQUESTS } from "../data/sampleRequests";
import { analyzeRequest } from "../engine/analyzer";
import { buildMermaidGraph, buildStandaloneSvg } from "../engine/graphExporter";

describe("graphExporter", () => {
  it("generates pure standalone SVG with zero foreignObject and escapes XML", async () => {
    const { report } = await analyzeRequest(
      `Build a simple dashboard for "R&D <Alpha>" team with contact form.`,
      { maskPii: false, preferLlm: false }
    );

    const svg = buildStandaloneSvg(report, false);
    expect(svg.startsWith("<svg ")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
    expect(svg).not.toContain("<foreignObject");
    expect(svg).not.toContain("<Alpha>");
    expect(svg).toContain("To be confirmed");
    expect(svg).toContain("BriefReady — Scope &amp; Execution Graph");
  });

  it("generates valid Mermaid flowchart LR syntax with Execution Gate", async () => {
    const bakery = SAMPLE_REQUESTS.find((s) => s.id === "bakery-website")!;
    const { report } = await analyzeRequest(bakery.text, {
      maskPii: true,
      preferLlm: false,
    });

    const mermaid = buildMermaidGraph(report);
    expect(mermaid.startsWith("flowchart LR")).toBe(true);
    expect(mermaid).toContain("ROOT[");
    expect(mermaid).toContain("Execution Gate:");
    expect(mermaid).toContain("To be confirmed");
  });
});
