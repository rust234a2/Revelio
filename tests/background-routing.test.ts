import { describe, expect, it } from "vitest";
import { createProviderForSettings } from "../src/background/index";
import { DEFAULT_SETTINGS } from "../src/settings/storage";

describe("background provider routing", () => {
  it("creates OpenRouter provider for OpenRouter settings", () => {
    const provider = createProviderForSettings({
      ...DEFAULT_SETTINGS,
      selectedProvider: "openrouter"
    });

    expect(provider).toBeDefined();
  });

  it("creates Gemini provider for Gemini settings", () => {
    const provider = createProviderForSettings({
      ...DEFAULT_SETTINGS,
      selectedProvider: "gemini"
    });

    expect(provider).toBeDefined();
  });

  it("creates OpenAI-compatible provider for compatible settings", () => {
    const provider = createProviderForSettings({
      ...DEFAULT_SETTINGS,
      selectedProvider: "openai-compatible"
    });

    expect(provider).toBeDefined();
  });
});
