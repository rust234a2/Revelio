import { UserFacingError, normalizeProviderError } from "../shared/errors";
import { buildPromptInstruction } from "../shared/prompt-template";
import { parsePromptResult } from "../shared/result-parser";
import type { AnalyzeImageInput, VisionProvider } from "./types";

type OpenAICompatibleSettings = {
  apiKey: string;
  baseUrl: string;
  modelId: string;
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

export function buildOpenAICompatibleRequest(input: AnalyzeImageInput, modelId: string) {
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

export function createOpenAICompatibleProvider(settings: OpenAICompatibleSettings): VisionProvider {
  return {
    async analyzeImage(input) {
      if (!settings.apiKey) {
        throw new UserFacingError("Please configure your API key.", "missing_api_key");
      }
      if (!settings.baseUrl) {
        throw new UserFacingError(
          "Please configure the OpenAI-compatible base URL.",
          "missing_base_url"
        );
      }
      if (!settings.modelId) {
        throw new UserFacingError("Please configure a model ID.", "missing_model");
      }

      const endpoint = `${settings.baseUrl.replace(/\/$/, "")}/chat/completions`;
      const controller = new AbortController();
      const timeout = globalThis.setTimeout(() => controller.abort(), settings.timeoutMs);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${settings.apiKey}`
          },
          body: JSON.stringify(buildOpenAICompatibleRequest(input, settings.modelId))
        });
        const body: unknown = await response.json();

        if (!response.ok) {
          throw new UserFacingError(
            getErrorMessage(body, "OpenAI-compatible request failed."),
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
