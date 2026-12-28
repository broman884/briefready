import { describe, expect, it } from "vitest";
import { maskPii, unmaskPii } from "../engine/piiMasker";

describe("piiMasker", () => {
  it("masks email, phone, URL, and labeled names and restores round-trip", () => {
    const input =
      "Client: Alex Rivera\nEmail me at alex@example.com or call +1-555-0192.\nCurrent site: https://oldsite.example/home";
    const result = maskPii(input);

    expect(result.count).toBe(4);
    expect(result.maskedText).toContain("[NAME_1]");
    expect(result.maskedText).toContain("[EMAIL_1]");
    expect(result.maskedText).toContain("[PHONE_1]");
    expect(result.maskedText).toContain("[URL_1]");
    expect(result.maskedText).not.toContain("alex@example.com");
    expect(result.maskedText).not.toContain("Alex Rivera");
    expect(result.maskedText).not.toContain("+1-555-0192");
    expect(result.maskedText).not.toContain("https://oldsite.example/home");

    const restored = unmaskPii(result.maskedText, result.matches);
    expect(restored).toBe(input);
  });

  it("masks introductory names without false-flagging lowercase words", () => {
    const input = "Hi, I'm Sarah! I'm building a bakery site.";
    const result = maskPii(input);
    expect(result.count).toBe(1);
    expect(result.maskedText).toContain("[NAME_1]");
    expect(result.maskedText).not.toContain("Sarah");
    expect(result.maskedText).toContain("I'm building");
  });

  it("reuses identical token for duplicate email values", () => {
    const input = "Contact a@b.com or cc a@b.com.";
    const result = maskPii(input);
    expect(result.maskedText).toBe("Contact [EMAIL_1] or cc [EMAIL_1].");
    expect(unmaskPii(result.maskedText, result.matches)).toBe(input);
  });

  it("does not mask ISO dates or prices as phone numbers", () => {
    const input = "Budget is $2,500 and deadline is 2026-05-01.";
    const result = maskPii(input);
    expect(result.count).toBe(0);
    expect(result.maskedText).toBe(input);
  });
});
