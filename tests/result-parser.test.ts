import { describe, expect, it } from "vitest";
import { parsePromptResult } from "../src/shared/result-parser";

describe("parsePromptResult", () => {
  it("parses valid JSON", () => {
    expect(parsePromptResult('{"zh_prompt":"中文","en_prompt":"English","notes":"note"}')).toEqual({
      zh_prompt: "中文",
      en_prompt: "English",
      notes: "note"
    });
  });

  it("parses fenced JSON", () => {
    const raw = '```json\n{"zh_prompt":"中文","en_prompt":"English"}\n```';

    expect(parsePromptResult(raw)).toEqual({
      zh_prompt: "中文",
      en_prompt: "English"
    });
  });

  it("extracts the first JSON object from extra prose", () => {
    const raw = 'Result:\n{"zh_prompt":"中文","en_prompt":"English"}\nDone.';

    expect(parsePromptResult(raw)).toEqual({
      zh_prompt: "中文",
      en_prompt: "English"
    });
  });

  it("falls back to raw text when JSON cannot be parsed", () => {
    expect(parsePromptResult("plain text")).toEqual({
      zh_prompt: "",
      en_prompt: "plain text",
      notes: "The model did not return valid JSON, so the raw text is shown."
    });
  });

  it("normalizes missing fields to empty strings", () => {
    expect(parsePromptResult('{"zh_prompt":"中文"}')).toEqual({
      zh_prompt: "中文",
      en_prompt: ""
    });
  });
});
