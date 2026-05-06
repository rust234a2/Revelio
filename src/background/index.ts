import { createGeminiProvider } from "../providers/gemini";
import { createOpenAICompatibleProvider } from "../providers/openai-compatible";
import { createOpenRouterProvider } from "../providers/openrouter";
import type { VisionProvider } from "../providers/types";
import { normalizeProviderError } from "../shared/errors";
import type { AnalyzeImageResponse, ExtensionMessage } from "../shared/messages";
import { type ExtensionSettings, loadSettings } from "../settings/storage";

export function createProviderForSettings(settings: ExtensionSettings): VisionProvider {
  if (settings.selectedProvider === "gemini") {
    return createGeminiProvider({
      ...settings.providers.gemini,
      timeoutMs: settings.requestTimeoutMs
    });
  }

  if (settings.selectedProvider === "openai-compatible") {
    return createOpenAICompatibleProvider({
      ...settings.providers["openai-compatible"],
      timeoutMs: settings.requestTimeoutMs
    });
  }

  return createOpenRouterProvider({
    ...settings.providers.openrouter,
    timeoutMs: settings.requestTimeoutMs
  });
}

async function handleMessage(message: ExtensionMessage): Promise<AnalyzeImageResponse> {
  if (message.type !== "revelio/analyze-image") {
    return {
      ok: false,
      error: {
        code: "unknown_message",
        message: "Unknown extension message."
      }
    };
  }

  try {
    const settings = await loadSettings();
    const provider = createProviderForSettings(settings);
    const result = await provider.analyzeImage(message.input);
    return { ok: true, result };
  } catch (error) {
    const normalized = normalizeProviderError(error);
    return {
      ok: false,
      error: {
        code: normalized.code,
        message: normalized.message
      }
    };
  }
}

if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
    void handleMessage(message).then(sendResponse);
    return true;
  });
}
