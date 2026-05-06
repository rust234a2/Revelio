import { describe, expect, it } from "vitest";
import { parsePromptResult } from "../src/shared/result-parser";

describe("parsePromptResult", () => {
  it("parses valid JSON", () => {
    expect(parsePromptResult('{"zh_prompt":"zh prompt","en_prompt":"English","notes":"note"}')).toEqual({
      zh_prompt: "zh prompt",
      en_prompt: "English",
      notes: "note"
    });
  });

  it("parses fenced JSON", () => {
    const raw = '```json\n{"zh_prompt":"zh prompt","en_prompt":"English"}\n```';

    expect(parsePromptResult(raw)).toEqual({
      zh_prompt: "zh prompt",
      en_prompt: "English"
    });
  });

  it("extracts the first JSON object from extra prose", () => {
    const raw = 'Result:\n{"zh_prompt":"zh prompt","en_prompt":"English"}\nDone.';

    expect(parsePromptResult(raw)).toEqual({
      zh_prompt: "zh prompt",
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

  it("falls back when required fields are missing", () => {
    const raw = '{"zh_prompt":"zh prompt"}';

    expect(parsePromptResult(raw)).toEqual({
      zh_prompt: "",
      en_prompt: raw,
      notes: "The model did not return valid JSON, so the raw text is shown."
    });
  });

  it("falls back when required fields are not strings", () => {
    const raw = '{"zh_prompt":null,"en_prompt":123}';

    expect(parsePromptResult(raw)).toEqual({
      zh_prompt: "",
      en_prompt: raw,
      notes: "The model did not return valid JSON, so the raw text is shown."
    });
  });
});
