import { UserFacingError, normalizeProviderError } from "../shared/errors";
import { buildPromptInstruction } from "../shared/prompt-template";
import { parsePromptResult } from "../shared/result-parser";
import type { AnalyzeImageInput, VisionProvider } from "./types";

type GeminiSettings = {
  apiKey: string;
  modelId: string;
  timeoutMs: number;
};

function dataUrlToInlineData(dataUrl: string, fallbackMimeType?: string) {
  const match = dataUrl.match(/^data:([^;,]+);base64,(.*)$/);
  if (!match) {
    throw new UserFacingError(
      "Gemini requires a valid base64 data URL for this image.",
      "invalid_image_data"
    );
  }

  return {
    mimeType: match[1] || fallbackMimeType || "image/jpeg",
    data: match[2]
  };
}

function isGeminiFileUri(value: string): boolean {
  return /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/files\//.test(value);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return globalThis.btoa(binary);
}

async function urlToInlineData(url: string, fallbackMimeType?: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new UserFacingError("Could not fetch the image for Gemini analysis.", "image_fetch_failed");
  }

  const contentType = response.headers.get("content-type")?.split(";")[0];
  const mimeType = contentType && contentType.startsWith("image/") ? contentType : fallbackMimeType ?? "image/jpeg";
  return {
    mimeType,
    data: arrayBufferToBase64(await response.arrayBuffer())
  };
}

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

function getCandidateText(body: unknown): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "candidates" in body &&
    Array.isArray(body.candidates)
  ) {
    const candidate = body.candidates[0] as unknown;
    if (
      typeof candidate === "object" &&
      candidate !== null &&
      "content" in candidate &&
      typeof candidate.content === "object" &&
      candidate.content !== null &&
      "parts" in candidate.content &&
      Array.isArray(candidate.content.parts)
    ) {
      const part = candidate.content.parts[0] as unknown;
      if (
        typeof part === "object" &&
        part !== null &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        return part.text;
      }
    }
  }

  return "";
}

export function buildGeminiRequest(input: AnalyzeImageInput) {
  const imagePart =
    input.image.kind === "url" && isGeminiFileUri(input.image.value)
      ? {
          fileData: {
            mimeType: input.image.mimeType ?? "image/jpeg",
            fileUri: input.image.value
          }
        }
      : {
          inlineData: dataUrlToInlineData(input.image.value, input.image.mimeType)
        };

  return {
    contents: [
      {
        role: "user",
        parts: [{ text: buildPromptInstruction(input.pageContext) }, imagePart]
      }
    ],
    generationConfig: {
      responseMimeType: "application/json"
    }
  };
}

export function createGeminiProvider(settings: GeminiSettings): VisionProvider {
  return {
    async analyzeImage(input) {
      if (!settings.apiKey) {
        throw new UserFacingError("Please configure your Gemini API key.", "missing_api_key");
      }
      if (!settings.modelId) {
        throw new UserFacingError("Please configure a Gemini model ID.", "missing_model");
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        settings.modelId
      )}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
      const controller = new AbortController();
      const timeout = globalThis.setTimeout(() => controller.abort(), settings.timeoutMs);

      try {
        let requestInput = input;
        if (input.image.kind === "url" && !isGeminiFileUri(input.image.value)) {
          const inlineData = await urlToInlineData(
            input.image.value,
            input.image.mimeType,
            controller.signal
          );
          requestInput = {
            ...input,
            image: {
              kind: "dataUrl",
              value: `data:${inlineData.mimeType};base64,${inlineData.data}`,
              mimeType: inlineData.mimeType
            }
          };
        }

        const response = await fetch(endpoint, {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildGeminiRequest(requestInput))
        });
        const body: unknown = await response.json();

        if (!response.ok) {
          throw new UserFacingError(
            getErrorMessage(body, "Gemini request failed."),
            "provider_error",
            body
          );
        }

        return parsePromptResult(getCandidateText(body));
      } catch (error) {
        throw normalizeProviderError(error);
      } finally {
        globalThis.clearTimeout(timeout);
      }
    }
  };
}
