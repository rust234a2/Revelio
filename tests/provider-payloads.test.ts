import { afterEach, describe, expect, it, vi } from "vitest";
import { UserFacingError } from "../src/shared/errors";
import { buildGeminiRequest, createGeminiProvider } from "../src/providers/gemini";
import {
  buildOpenAICompatibleRequest,
  createOpenAICompatibleProvider
} from "../src/providers/openai-compatible";
import { buildOpenRouterRequest, createOpenRouterProvider } from "../src/providers/openrouter";

const urlInput = {
  image: {
    kind: "url" as const,
    value: "https://example.com/image.jpg",
    mimeType: "image/jpeg"
  }
};

const geminiFileInput = {
  image: {
    kind: "url" as const,
    value: "https://generativelanguage.googleapis.com/v1beta/files/abc123",
    mimeType: "image/jpeg"
  }
};

const dataUrlInput = {
  image: {
    kind: "dataUrl" as const,
    value: "data:image/png;base64,aW1hZ2UtYnl0ZXM=",
    mimeType: "image/png"
  }
};

function mockJsonResponse(body: unknown, ok = true) {
  return {
    ok,
    json: vi.fn().mockResolvedValue(body)
  } as unknown as Response;
}

function mockImageResponse(bytes: Uint8Array, mimeType = "image/png") {
  return {
    ok: true,
    headers: new Headers({ "content-type": mimeType }),
    arrayBuffer: vi.fn().mockResolvedValue(bytes.buffer)
  } as unknown as Response;
}

describe("provider payloads", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("builds OpenRouter chat completion request", () => {
    const request = buildOpenRouterRequest(urlInput, "model-x");

    expect(request.model).toBe("model-x");
    expect(request.messages[0].role).toBe("user");
    expect(request.messages[0].content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "text" }),
        {
          type: "image_url",
          image_url: { url: "https://example.com/image.jpg" }
        }
      ])
    );
    expect(request.response_format).toEqual({ type: "json_object" });
  });

  it("builds OpenAI-compatible chat completion request", () => {
    const request = buildOpenAICompatibleRequest(urlInput, "model-y");

    expect(request.model).toBe("model-y");
    expect(request.messages[0].content[1]).toEqual({
      type: "image_url",
      image_url: { url: "https://example.com/image.jpg" }
    });
    expect(request.response_format).toEqual({ type: "json_object" });
  });

  it("builds Gemini request with fileData for Gemini file URIs", () => {
    const request = buildGeminiRequest(geminiFileInput);

    expect(request.generationConfig.responseMimeType).toBe("application/json");
    expect(request.contents[0].parts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: expect.any(String) }),
        {
          fileData: {
            mimeType: "image/jpeg",
            fileUri: "https://generativelanguage.googleapis.com/v1beta/files/abc123"
          }
        }
      ])
    );
  });

  it("builds Gemini request with inlineData for data URL images", () => {
    const request = buildGeminiRequest(dataUrlInput);

    expect(request.contents[0].parts[1]).toEqual({
      inlineData: {
        mimeType: "image/png",
        data: "aW1hZ2UtYnl0ZXM="
      }
    });
  });

  it("normalizes OpenRouter provider errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      mockJsonResponse({ error: { message: "bad key" } }, false)
    );

    const provider = createOpenRouterProvider({
      apiKey: "key",
      modelId: "model-x",
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      timeoutMs: 1000
    });

    await expect(provider.analyzeImage(urlInput)).rejects.toMatchObject({
      name: "UserFacingError",
      code: "provider_error",
      message: "bad key"
    });
  });

  it("posts OpenAI-compatible requests to chat completions endpoint", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        mockJsonResponse({ choices: [{ message: { content: '{"zh_prompt":"zh","en_prompt":"en"}' } }] })
      );

    const provider = createOpenAICompatibleProvider({
      apiKey: "key",
      baseUrl: "https://api.example.com/v1/",
      modelId: "model-y",
      timeoutMs: 1000
    });

    await expect(provider.analyzeImage(urlInput)).resolves.toEqual({
      zh_prompt: "zh",
      en_prompt: "en"
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/v1/chat/completions",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({ Authorization: "Bearer key" })
      })
    );
  });

  it("throws UserFacingError for invalid Gemini data URLs", () => {
    expect(() =>
      buildGeminiRequest({
        image: {
          kind: "dataUrl",
          value: "not-a-data-url",
          mimeType: "image/png"
        }
      })
    ).toThrow(UserFacingError);
  });

  it("parses Gemini responses", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(mockImageResponse(new Uint8Array([105, 109, 103]), "image/png"))
      .mockResolvedValueOnce(mockJsonResponse({
        candidates: [
          {
            content: {
              parts: [{ text: '{"zh_prompt":"zh","en_prompt":"en","notes":"n"}' }]
            }
          }
        ]
      }));

    const provider = createGeminiProvider({
      apiKey: "gemini-key",
      modelId: "gemini-1.5-flash",
      timeoutMs: 1000
    });

    await expect(provider.analyzeImage(urlInput)).resolves.toEqual({
      zh_prompt: "zh",
      en_prompt: "en",
      notes: "n"
    });
    expect(fetchMock).toHaveBeenLastCalledWith(
      expect.stringContaining(":generateContent?key="),
      expect.objectContaining({
        body: expect.stringContaining('"inlineData"')
      })
    );
  });
});
