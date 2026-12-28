import { describe, expect, it } from "vitest";
import {
  findQuoteSpan,
  runSimulatedHallucinationCheck,
  verifyReviewItems,
} from "../engine/quoteVerifier";
import type { ReviewItem } from "../types/brief";

describe("quoteVerifier", () => {
  it("matches exact verbatim substring and computes accurate offsets", () => {
    const src = "Build a modern website quickly for my bakery. Needs a menu and contact form.";
    const span = findQuoteSpan(src, "menu and contact form");
    expect(span).not.toBeNull();
    expect(span?.exactText).toBe("menu and contact form");
    expect(src.slice(span!.startOffset, span!.endOffset)).toBe("menu and contact form");
  });

  it("normalizes whitespace and smart curly quotes while mapping back to original offsets", () => {
    const src = "We want\n  “five-star   catering”  menus — fast.";
    const span = findQuoteSpan(src, '"five-star catering" menus - fast');
    expect(span).not.toBeNull();
    expect(span?.exactText).toBe("“five-star   catering”  menus — fast");
    expect(src.slice(span!.startOffset, span!.endOffset)).toBe(span?.exactText);
  });

  it("blocks paraphrased or hallucinated quotes from confirmed status", () => {
    const src = "Build a modern website quickly for my bakery.";
    const items: ReviewItem[] = [
      {
        id: "fake-1",
        pillar: "deliverables",
        status: "confirmed",
        summary: "5-page responsive site with SEO",
        quote: "5-page responsive website with SEO",
        provenance: "client-quoted",
      },
      {
        id: "no-quote",
        pillar: "timeline",
        status: "confirmed",
        summary: "Launch in 2 weeks",
        provenance: "client-quoted",
      },
    ];

    const { items: verified, blockedCount } = verifyReviewItems(src, items);
    expect(blockedCount).toBe(2);
    expect(verified[0].status).toBe("unclear");
    expect(verified[0].provenance).toBe("unverified-ai");
    expect(verified[0].startOffset).toBeUndefined();
    expect(verified[1].status).toBe("unclear");
    expect(verified[1].provenance).toBe("unverified-ai");
  });

  it("leaves missing items untouched as system-missing", () => {
    const src = "Need a logo.";
    const items: ReviewItem[] = [
      {
        id: "m-1",
        pillar: "timeline",
        status: "missing",
        summary: "No deadline given.",
        provenance: "system-missing",
      },
    ];
    const { items: verified, blockedCount } = verifyReviewItems(src, items);
    expect(blockedCount).toBe(0);
    expect(verified[0].status).toBe("missing");
    expect(verified[0].provenance).toBe("system-missing");
  });

  it("simulated hallucination check catches and quarantines fabricated claim", () => {
    const src = "Need a simple bakery website with a menu and contact form.";
    const result = runSimulatedHallucinationCheck(src);
    expect(result.wasBlocked).toBe(true);
    expect(result.verifiedItem.status).toBe("unclear");
    expect(result.verifiedItem.provenance).toBe("unverified-ai");
  });
});
