import { describe, expect, it } from "vitest";
import { buildPromptInstruction } from "../src/shared/prompt-template";

describe("buildPromptInstruction", () => {
  it("asks for Chinese and English JSON prompts", () => {
    const prompt = buildPromptInstruction();

    expect(prompt).toContain("zh_prompt");
    expect(prompt).toContain("en_prompt");
    expect(prompt).toContain("JSON");
    expect(prompt).toContain("image generation prompt");
    expect(prompt).toContain("Return JSON only");
  });

  it("includes optional page context when provided", () => {
    const prompt = buildPromptInstruction({
      alt: "a red dress",
      title: "fashion editorial",
      figcaption: "studio lighting",
      nearbyText: "summer campaign"
    });

    expect(prompt).toContain("a red dress");
    expect(prompt).toContain("fashion editorial");
    expect(prompt).toContain("studio lighting");
    expect(prompt).toContain("summer campaign");
  });
});
