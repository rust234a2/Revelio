import { UserFacingError, normalizeProviderError } from "../shared/errors";
import { buildPromptInstruction } from "../shared/prompt-template";
import { parsePromptResult } from "../shared/result-parser";
import type { AnalyzeImageInput, VisionProvider } from "./types";

type OpenRouterSettings = {
  apiKey: string;
  modelId: string;
  endpoint: string;
  timeoutMs: number;
};

function getErrorMessage(body: unknown, fallback: string): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "object" &&
    body.error !== null &&
    "message" in body.error &&
    typeof body.error.message === "string"
  ) {
    return body.error.message;
  }

  return fallback;
}

function getMessageContent(body: unknown): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "choices" in body &&
    Array.isArray(body.choices)
  ) {
    const choice = body.choices[0] as unknown;
    if (
      typeof choice === "object" &&
      choice !== null &&
      "message" in choice &&
      typeof choice.message === "object" &&
      choice.message !== null &&
      "content" in choice.message &&
      typeof choice.message.content === "string"
    ) {
      return choice.message.content;
    }
  }

  return "";
}

export function buildOpenRouterRequest(input: AnalyzeImageInput, modelId: string) {
  return {
    model: modelId,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: buildPromptInstruction(input.pageContext) },
          { type: "image_url", image_url: { url: input.image.value } }
        ]
      }
    ],
    response_format: { type: "json_object" }
  };
}

export function createOpenRouterProvider(settings: OpenRouterSettings): VisionProvider {
  return {
    async analyzeImage(input) {
      if (!settings.apiKey) {
        throw new UserFacingError("Please configure your OpenRouter API key.", "missing_api_key");
      }
      if (!settings.modelId) {
        throw new UserFacingError("Please configure an OpenRouter model ID.", "missing_model");
      }

      const controller = new AbortController();
      const timeout = globalThis.setTimeout(() => controller.abort(), settings.timeoutMs);

      try {
        const response = await fetch(settings.endpoint, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${settings.apiKey}`,
            "HTTP-Referer": "https://revelio.local",
            "X-Title": "Revelio Image Prompt"
          },
          body: JSON.stringify(buildOpenRouterRequest(input, settings.modelId))
        });
        const body: unknown = await response.json();

        if (!response.ok) {
          throw new UserFacingError(
            getErrorMessage(body, "OpenRouter request failed."),
            "provider_error",
            body
          );
        }

        return parsePromptResult(getMessageContent(body));
      } catch (error) {
        throw normalizeProviderError(error);
      } finally {
        globalThis.clearTimeout(timeout);
      }
    }
  };
}
