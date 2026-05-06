# Image Prompt Reverse Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a Chrome/Edge Manifest V3 extension that shows an action box when hovering over supported webpage images and generates copyable Chinese and English image-generation prompts through the selected vision API provider.

**Architecture:** The extension has a content script for hover detection and overlays, a background service worker for settings and provider calls, provider adapters behind a shared interface, and a static options page for configuration. Tests cover pure logic first: settings defaults, image eligibility, prompt template, result parsing, provider payloads, and message routing.

**Tech Stack:** TypeScript, Vite, Vitest, jsdom, Chrome Manifest V3, browser `chrome.storage.local`, browser `chrome.runtime.sendMessage`.

---

## File Structure

Create these files:

```text
package.json
tsconfig.json
vite.config.ts
vitest.config.ts
public/manifest.json
options.html
src/background/index.ts
src/content/index.ts
src/content/hover-controller.ts
src/content/overlay.ts
src/options/main.ts
src/options/options.css
src/providers/types.ts
src/providers/openrouter.ts
src/providers/openai-compatible.ts
src/providers/gemini.ts
src/settings/storage.ts
src/shared/errors.ts
src/shared/image-source.ts
src/shared/messages.ts
src/shared/prompt-template.ts
src/shared/result-parser.ts
tests/settings-storage.test.ts
tests/result-parser.test.ts
tests/prompt-template.test.ts
tests/image-source.test.ts
tests/provider-payloads.test.ts
tests/background-routing.test.ts
tests/hover-controller.test.ts
```

Responsibilities:

- `src/settings/storage.ts`: typed settings defaults, validation, and `chrome.storage.local` helpers.
- `src/shared/result-parser.ts`: structured JSON parsing and fallback text handling.
- `src/shared/prompt-template.ts`: provider-neutral prompt instruction construction.
- `src/shared/image-source.ts`: supported image detection and data URL resizing.
- `src/providers/*`: provider-specific request bodies, fetch calls, and response normalization.
- `src/background/index.ts`: message listener that routes analysis requests to selected provider.
- `src/content/hover-controller.ts`: hovered image state, filtering, hotkey and click trigger handling.
- `src/content/overlay.ts`: action box, result panel, copy, retry, close, loading, and error states.
- `src/options/main.ts`: options page form rendering and settings persistence.

---

### Task 1: Project Shell

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `public/manifest.json`
- Create: `options.html`
- Create: `src/content/index.ts`
- Create: `src/background/index.ts`
- Create: `src/options/main.ts`
- Create: `src/options/options.css`

- [ ] **Step 1: Create package and build configuration**

Create `package.json`:

```json
{
  "name": "revelio-image-prompt-extension",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "vite build",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "@types/chrome": "^0.0.268",
    "jsdom": "^24.1.1",
    "typescript": "^5.5.4",
    "vite": "^5.4.0",
    "vitest": "^2.0.5"
  }
}
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "allowJs": false,
    "skipLibCheck": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true,
    "strict": true,
    "forceConsistentCasingInFileNames": true,
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "types": ["chrome", "vitest/globals"]
  },
  "include": ["src", "tests", "vite.config.ts", "vitest.config.ts"]
}
```

Create `vite.config.ts`:

```ts
import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: resolve(__dirname, "src/background/index.ts"),
        content: resolve(__dirname, "src/content/index.ts"),
        options: resolve(__dirname, "options.html")
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]"
      }
    }
  }
});
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    restoreMocks: true
  }
});
```

- [ ] **Step 2: Create Manifest V3 shell**

Create `public/manifest.json`:

```json
{
  "manifest_version": 3,
  "name": "Revelio Image Prompt",
  "description": "Reverse-engineer Chinese and English image-generation prompts from webpage images.",
  "version": "0.1.0",
  "permissions": ["storage", "activeTab"],
  "host_permissions": ["http://*/*", "https://*/*"],
  "background": {
    "service_worker": "background.js",
    "type": "module"
  },
  "content_scripts": [
    {
      "matches": ["http://*/*", "https://*/*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ],
  "options_page": "options.html",
  "action": {
    "default_title": "Revelio Image Prompt"
  }
}
```

Create `options.html`:

```html
<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Revelio 设置</title>
    <script type="module" src="/src/options/main.ts"></script>
  </head>
  <body>
    <main id="app"></main>
  </body>
</html>
```

Create `src/content/index.ts`:

```ts
console.info("Revelio content script loaded");
```

Create `src/background/index.ts`:

```ts
console.info("Revelio background service worker loaded");
```

Create `src/options/main.ts`:

```ts
import "./options.css";

const app = document.querySelector<HTMLElement>("#app");

if (app) {
  app.textContent = "Revelio settings";
}
```

Create `src/options/options.css`:

```css
body {
  margin: 0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #17202a;
  background: #f6f7f9;
}
```

- [ ] **Step 3: Install dependencies**

Run:

```bash
npm install
```

Expected: dependencies install and `package-lock.json` is created.

- [ ] **Step 4: Verify shell build**

Run:

```bash
npm run build
```

Expected: Vite exits with code 0 and writes `dist/manifest.json`, `dist/background.js`, `dist/content.js`, and `dist/options.html`.

- [ ] **Step 5: Verify typecheck**

Run:

```bash
npm run typecheck
```

Expected: TypeScript exits with code 0.

- [ ] **Step 6: Commit**

Run:

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts public/manifest.json options.html src
git commit -m "chore: scaffold extension project"
```

Expected: commit succeeds in a git repository. If the workspace has not been initialized as git, skip the commit command and record that commit was unavailable.

---

### Task 2: Settings Storage

**Files:**
- Create: `src/settings/storage.ts`
- Create: `tests/settings-storage.test.ts`

- [ ] **Step 1: Write failing tests for settings defaults and persistence**

Create `tests/settings-storage.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "../src/settings/storage";

type StorageData = Record<string, unknown>;

function installChromeStorage(initial: StorageData = {}) {
  const data: StorageData = { ...initial };

  globalThis.chrome = {
    storage: {
      local: {
        get: vi.fn((keys: string[] | string | null, callback: (items: StorageData) => void) => {
          if (keys === null) {
            callback({ ...data });
            return;
          }
          const requested = Array.isArray(keys) ? keys : [keys];
          callback(Object.fromEntries(requested.map((key) => [key, data[key]])));
        }),
        set: vi.fn((items: StorageData, callback?: () => void) => {
          Object.assign(data, items);
          callback?.();
        })
      }
    }
  } as unknown as typeof chrome;

  return data;
}

describe("settings storage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("loads defaults when storage is empty", async () => {
    installChromeStorage();

    await expect(loadSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it("merges saved settings over defaults", async () => {
    installChromeStorage({
      revelioSettings: {
        selectedProvider: "gemini",
        hotkey: "Alt+G",
        providers: {
          gemini: {
            apiKey: "key-1",
            modelId: "gemini-model"
          }
        }
      }
    });

    const settings = await loadSettings();

    expect(settings.selectedProvider).toBe("gemini");
    expect(settings.hotkey).toBe("Alt+G");
    expect(settings.minimumImageSize).toBe(128);
    expect(settings.providers.gemini.apiKey).toBe("key-1");
    expect(settings.providers.gemini.modelId).toBe("gemini-model");
  });

  it("saves settings under a single stable storage key", async () => {
    const data = installChromeStorage();
    const next = {
      ...DEFAULT_SETTINGS,
      selectedProvider: "openrouter" as const,
      providers: {
        ...DEFAULT_SETTINGS.providers,
        openrouter: {
          ...DEFAULT_SETTINGS.providers.openrouter,
          apiKey: "or-key",
          modelId: "model-x"
        }
      }
    };

    await saveSettings(next);

    expect(data.revelioSettings).toEqual(next);
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
npm run test -- tests/settings-storage.test.ts
```

Expected: FAIL because `src/settings/storage.ts` does not exist.

- [ ] **Step 3: Implement settings storage**

Create `src/settings/storage.ts`:

```ts
export type ProviderId = "openrouter" | "openai-compatible" | "gemini";

export type ProviderSettings = {
  openrouter: {
    apiKey: string;
    modelId: string;
    endpoint: string;
  };
  "openai-compatible": {
    apiKey: string;
    baseUrl: string;
    modelId: string;
  };
  gemini: {
    apiKey: string;
    modelId: string;
  };
};

export type ExtensionSettings = {
  selectedProvider: ProviderId;
  minimumImageSize: number;
  hotkey: string;
  includePageContext: boolean;
  requestTimeoutMs: number;
  providers: ProviderSettings;
};

const STORAGE_KEY = "revelioSettings";

export const DEFAULT_SETTINGS: ExtensionSettings = {
  selectedProvider: "openrouter",
  minimumImageSize: 128,
  hotkey: "Alt+P",
  includePageContext: false,
  requestTimeoutMs: 30_000,
  providers: {
    openrouter: {
      apiKey: "",
      modelId: "",
      endpoint: "https://openrouter.ai/api/v1/chat/completions"
    },
    "openai-compatible": {
      apiKey: "",
      baseUrl: "",
      modelId: ""
    },
    gemini: {
      apiKey: "",
      modelId: ""
    }
  }
};

function mergeSettings(value: Partial<ExtensionSettings> | undefined): ExtensionSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...value,
    providers: {
      openrouter: {
        ...DEFAULT_SETTINGS.providers.openrouter,
        ...value?.providers?.openrouter
      },
      "openai-compatible": {
        ...DEFAULT_SETTINGS.providers["openai-compatible"],
        ...value?.providers?.["openai-compatible"]
      },
      gemini: {
        ...DEFAULT_SETTINGS.providers.gemini,
        ...value?.providers?.gemini
      }
    }
  };
}

export async function loadSettings(): Promise<ExtensionSettings> {
  const items = await chrome.storage.local.get([STORAGE_KEY]);
  return mergeSettings(items[STORAGE_KEY] as Partial<ExtensionSettings> | undefined);
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}
```

- [ ] **Step 4: Run tests to verify pass**

Run:

```bash
npm run test -- tests/settings-storage.test.ts
```

Expected: PASS, 3 tests pass.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/settings/storage.ts tests/settings-storage.test.ts
git commit -m "feat: add extension settings storage"
```

Expected: commit succeeds in a git repository.

---

### Task 3: Result Parser

**Files:**
- Create: `src/shared/result-parser.ts`
- Create: `tests/result-parser.test.ts`

- [ ] **Step 1: Write failing parser tests**

Create `tests/result-parser.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
npm run test -- tests/result-parser.test.ts
```

Expected: FAIL because `src/shared/result-parser.ts` does not exist.

- [ ] **Step 3: Implement parser**

Create `src/shared/result-parser.ts`:

```ts
export type PromptResult = {
  zh_prompt: string;
  en_prompt: string;
  notes?: string;
};

function stripMarkdownFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function extractFirstJsonObject(raw: string): string {
  const start = raw.indexOf("{");
  if (start === -1) {
    return raw;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < raw.length; index += 1) {
    const char = raw[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return raw.slice(start, index + 1);
      }
    }
  }

  return raw;
}

export function parsePromptResult(raw: string): PromptResult {
  const cleaned = stripMarkdownFence(raw);
  const jsonText = extractFirstJsonObject(cleaned);

  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    const result: PromptResult = {
      zh_prompt: typeof parsed.zh_prompt === "string" ? parsed.zh_prompt : "",
      en_prompt: typeof parsed.en_prompt === "string" ? parsed.en_prompt : ""
    };

    if (typeof parsed.notes === "string" && parsed.notes.length > 0) {
      result.notes = parsed.notes;
    }

    return result;
  } catch {
    return {
      zh_prompt: "",
      en_prompt: raw,
      notes: "The model did not return valid JSON, so the raw text is shown."
    };
  }
}
```

- [ ] **Step 4: Run parser tests**

Run:

```bash
npm run test -- tests/result-parser.test.ts
```

Expected: PASS, 5 tests pass.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/shared/result-parser.ts tests/result-parser.test.ts
git commit -m "feat: parse provider prompt results"
```

Expected: commit succeeds in a git repository.

---

### Task 4: Prompt Template

**Files:**
- Create: `src/shared/prompt-template.ts`
- Create: `tests/prompt-template.test.ts`

- [ ] **Step 1: Write failing prompt template tests**

Create `tests/prompt-template.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildPromptInstruction } from "../src/shared/prompt-template";

describe("buildPromptInstruction", () => {
  it("asks for Chinese and English JSON prompts", () => {
    const prompt = buildPromptInstruction();

    expect(prompt).toContain("zh_prompt");
    expect(prompt).toContain("en_prompt");
    expect(prompt).toContain("JSON");
    expect(prompt).toContain("image generation prompt");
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
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
npm run test -- tests/prompt-template.test.ts
```

Expected: FAIL because `src/shared/prompt-template.ts` does not exist.

- [ ] **Step 3: Implement prompt template**

Create `src/shared/prompt-template.ts`:

```ts
export type PageContext = {
  alt?: string;
  title?: string;
  figcaption?: string;
  nearbyText?: string;
};

export function buildPromptInstruction(pageContext?: PageContext): string {
  const contextLines = pageContext
    ? [
        pageContext.alt ? `alt: ${pageContext.alt}` : "",
        pageContext.title ? `title: ${pageContext.title}` : "",
        pageContext.figcaption ? `figcaption: ${pageContext.figcaption}` : "",
        pageContext.nearbyText ? `nearby text: ${pageContext.nearbyText}` : ""
      ].filter(Boolean)
    : [];

  const contextBlock =
    contextLines.length > 0
      ? `\nOptional webpage context, use only when it helps and do not invent hidden facts:\n${contextLines.join("\n")}\n`
      : "";

  return `You reverse-engineer prompts for image generation from a provided image.
Return JSON only. Do not wrap the JSON in Markdown. Do not add explanations outside JSON.
The result must have this exact object shape:
{
  "zh_prompt": "中文生图提示词",
  "en_prompt": "English image generation prompt",
  "notes": "Optional short visual analysis"
}

Write prompts that can be copied directly into an image generation model.
Include visible subject, composition, style, lighting, color palette, material, texture, camera or framing when inferable, mood, and level of detail.
Do not invent brand names, real person identities, copyrighted character names, locations, or invisible context.
${contextBlock}`;
}
```

- [ ] **Step 4: Run template tests**

Run:

```bash
npm run test -- tests/prompt-template.test.ts
```

Expected: PASS, 2 tests pass.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/shared/prompt-template.ts tests/prompt-template.test.ts
git commit -m "feat: add reverse prompt instruction"
```

Expected: commit succeeds in a git repository.

---

### Task 5: Provider Types And Payloads

**Files:**
- Create: `src/providers/types.ts`
- Create: `src/providers/openrouter.ts`
- Create: `src/providers/openai-compatible.ts`
- Create: `src/providers/gemini.ts`
- Create: `src/shared/errors.ts`
- Create: `tests/provider-payloads.test.ts`

- [ ] **Step 1: Write failing provider payload tests**

Create `tests/provider-payloads.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { buildGeminiRequest } from "../src/providers/gemini";
import { buildOpenAICompatibleRequest } from "../src/providers/openai-compatible";
import { buildOpenRouterRequest } from "../src/providers/openrouter";

const input = {
  image: {
    kind: "url" as const,
    value: "https://example.com/image.jpg",
    mimeType: "image/jpeg"
  }
};

describe("provider payloads", () => {
  it("builds OpenRouter chat completion request", () => {
    const request = buildOpenRouterRequest(input, "model-x");

    expect(request.model).toBe("model-x");
    expect(request.messages[0].role).toBe("user");
    expect(request.messages[0].content).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "text" }),
        expect.objectContaining({
          type: "image_url",
          image_url: { url: "https://example.com/image.jpg" }
        })
      ])
    );
    expect(request.response_format).toEqual({ type: "json_object" });
  });

  it("builds OpenAI-compatible chat completion request", () => {
    const request = buildOpenAICompatibleRequest(input, "model-y");

    expect(request.model).toBe("model-y");
    expect(request.messages[0].content[1]).toEqual({
      type: "image_url",
      image_url: { url: "https://example.com/image.jpg" }
    });
  });

  it("builds Gemini generate content request", () => {
    const request = buildGeminiRequest(input);

    expect(request.generationConfig.responseMimeType).toBe("application/json");
    expect(request.contents[0].parts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ text: expect.any(String) }),
        expect.objectContaining({
          fileData: {
            mimeType: "image/jpeg",
            fileUri: "https://example.com/image.jpg"
          }
        })
      ])
    );
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
npm run test -- tests/provider-payloads.test.ts
```

Expected: FAIL because provider modules do not exist.

- [ ] **Step 3: Implement shared provider types and errors**

Create `src/providers/types.ts`:

```ts
import type { PageContext } from "../shared/prompt-template";
import type { PromptResult } from "../shared/result-parser";

export type AnalyzeImageInput = {
  image: {
    kind: "url" | "dataUrl";
    value: string;
    mimeType?: string;
  };
  pageContext?: PageContext;
};

export type VisionProvider = {
  analyzeImage(input: AnalyzeImageInput): Promise<PromptResult>;
};
```

Create `src/shared/errors.ts`:

```ts
export class UserFacingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = "UserFacingError";
  }
}

export function normalizeProviderError(error: unknown): UserFacingError {
  if (error instanceof UserFacingError) {
    return error;
  }

  if (error instanceof Error) {
    return new UserFacingError(error.message, "provider_error", error);
  }

  return new UserFacingError("Provider request failed.", "provider_error", error);
}
```

- [ ] **Step 4: Implement provider request builders and calls**

Create `src/providers/openrouter.ts`:

```ts
import { buildPromptInstruction } from "../shared/prompt-template";
import { parsePromptResult } from "../shared/result-parser";
import { UserFacingError } from "../shared/errors";
import type { AnalyzeImageInput, VisionProvider } from "./types";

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

export function createOpenRouterProvider(settings: {
  apiKey: string;
  modelId: string;
  endpoint: string;
  timeoutMs: number;
}): VisionProvider {
  return {
    async analyzeImage(input) {
      if (!settings.apiKey) {
        throw new UserFacingError("Please configure your OpenRouter API key.", "missing_api_key");
      }
      if (!settings.modelId) {
        throw new UserFacingError("Please configure an OpenRouter model ID.", "missing_model");
      }

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), settings.timeoutMs);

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

        const body = await response.json();

        if (!response.ok) {
          throw new UserFacingError(body?.error?.message ?? "OpenRouter request failed.", "provider_error", body);
        }

        return parsePromptResult(String(body?.choices?.[0]?.message?.content ?? ""));
      } finally {
        window.clearTimeout(timeout);
      }
    }
  };
}
```

Create `src/providers/openai-compatible.ts`:

```ts
import { buildPromptInstruction } from "../shared/prompt-template";
import { parsePromptResult } from "../shared/result-parser";
import { UserFacingError } from "../shared/errors";
import type { AnalyzeImageInput, VisionProvider } from "./types";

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

export function createOpenAICompatibleProvider(settings: {
  apiKey: string;
  baseUrl: string;
  modelId: string;
  timeoutMs: number;
}): VisionProvider {
  return {
    async analyzeImage(input) {
      if (!settings.apiKey) {
        throw new UserFacingError("Please configure your API key.", "missing_api_key");
      }
      if (!settings.baseUrl) {
        throw new UserFacingError("Please configure the OpenAI-compatible base URL.", "missing_base_url");
      }
      if (!settings.modelId) {
        throw new UserFacingError("Please configure a model ID.", "missing_model");
      }

      const endpoint = `${settings.baseUrl.replace(/\/$/, "")}/chat/completions`;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), settings.timeoutMs);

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

        const body = await response.json();

        if (!response.ok) {
          throw new UserFacingError(body?.error?.message ?? "OpenAI-compatible request failed.", "provider_error", body);
        }

        return parsePromptResult(String(body?.choices?.[0]?.message?.content ?? ""));
      } finally {
        window.clearTimeout(timeout);
      }
    }
  };
}
```

Create `src/providers/gemini.ts`:

```ts
import { buildPromptInstruction } from "../shared/prompt-template";
import { parsePromptResult } from "../shared/result-parser";
import { UserFacingError } from "../shared/errors";
import type { AnalyzeImageInput, VisionProvider } from "./types";

function dataUrlToInlineData(dataUrl: string) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) {
    throw new UserFacingError("Gemini requires a valid base64 data URL for this image.", "invalid_image_data");
  }

  return {
    mimeType: match[1],
    data: match[2]
  };
}

export function buildGeminiRequest(input: AnalyzeImageInput) {
  const imagePart =
    input.image.kind === "url"
      ? {
          fileData: {
            mimeType: input.image.mimeType ?? "image/jpeg",
            fileUri: input.image.value
          }
        }
      : {
          inlineData: dataUrlToInlineData(input.image.value)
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

export function createGeminiProvider(settings: {
  apiKey: string;
  modelId: string;
  timeoutMs: number;
}): VisionProvider {
  return {
    async analyzeImage(input) {
      if (!settings.apiKey) {
        throw new UserFacingError("Please configure your Gemini API key.", "missing_api_key");
      }
      if (!settings.modelId) {
        throw new UserFacingError("Please configure a Gemini model ID.", "missing_model");
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.modelId)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), settings.timeoutMs);

      try {
        const response = await fetch(endpoint, {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildGeminiRequest(input))
        });

        const body = await response.json();

        if (!response.ok) {
          throw new UserFacingError(body?.error?.message ?? "Gemini request failed.", "provider_error", body);
        }

        return parsePromptResult(String(body?.candidates?.[0]?.content?.parts?.[0]?.text ?? ""));
      } finally {
        window.clearTimeout(timeout);
      }
    }
  };
}
```

- [ ] **Step 5: Run provider tests**

Run:

```bash
npm run test -- tests/provider-payloads.test.ts
```

Expected: PASS, 3 tests pass.

- [ ] **Step 6: Commit**

Run:

```bash
git add src/providers src/shared/errors.ts tests/provider-payloads.test.ts
git commit -m "feat: add vision provider adapters"
```

Expected: commit succeeds in a git repository.

---

### Task 6: Background Routing

**Files:**
- Create: `src/shared/messages.ts`
- Modify: `src/background/index.ts`
- Create: `tests/background-routing.test.ts`

- [ ] **Step 1: Write failing background routing tests**

Create `tests/background-routing.test.ts`:

```ts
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
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
npm run test -- tests/background-routing.test.ts
```

Expected: FAIL because `createProviderForSettings` is not exported.

- [ ] **Step 3: Implement shared message types**

Create `src/shared/messages.ts`:

```ts
import type { AnalyzeImageInput } from "../providers/types";
import type { PageContext } from "./prompt-template";
import type { PromptResult } from "./result-parser";

export type AnalyzeImageMessage = {
  type: "revelio/analyze-image";
  input: AnalyzeImageInput;
};

export type AnalyzeImageResponse =
  | {
      ok: true;
      result: PromptResult;
    }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
      };
    };

export type ExtensionMessage = AnalyzeImageMessage;
```

- [ ] **Step 4: Implement background routing**

Replace `src/background/index.ts` with:

```ts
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

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  void handleMessage(message).then(sendResponse);
  return true;
});
```

- [ ] **Step 5: Run background routing tests**

Run:

```bash
npm run test -- tests/background-routing.test.ts
```

Expected: PASS, 3 tests pass.

- [ ] **Step 6: Commit**

Run:

```bash
git add src/background/index.ts src/shared/messages.ts tests/background-routing.test.ts
git commit -m "feat: route analysis requests in background"
```

Expected: commit succeeds in a git repository.

---

### Task 7: Image Source Utilities

**Files:**
- Create: `src/shared/image-source.ts`
- Create: `tests/image-source.test.ts`

- [ ] **Step 1: Write failing image utility tests**

Create `tests/image-source.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  collectPageContext,
  getImageMimeType,
  getResizeDimensions,
  isSupportedImageElement
} from "../src/shared/image-source";

function createImage(src: string, width: number, height: number) {
  const image = document.createElement("img");
  image.src = src;
  Object.defineProperty(image, "naturalWidth", { value: width });
  Object.defineProperty(image, "naturalHeight", { value: height });
  return image;
}

describe("image-source", () => {
  it("accepts supported raster images above minimum size", () => {
    const image = createImage("https://example.com/photo.webp", 640, 480);

    expect(isSupportedImageElement(image, 128)).toBe(true);
  });

  it("rejects small images", () => {
    const image = createImage("https://example.com/icon.png", 64, 64);

    expect(isSupportedImageElement(image, 128)).toBe(false);
  });

  it("rejects svg images", () => {
    const image = createImage("https://example.com/icon.svg", 640, 480);

    expect(isSupportedImageElement(image, 128)).toBe(false);
  });

  it("detects mime types", () => {
    expect(getImageMimeType("https://example.com/photo.jpg")).toBe("image/jpeg");
    expect(getImageMimeType("https://example.com/photo.png")).toBe("image/png");
    expect(getImageMimeType("data:image/webp;base64,abc")).toBe("image/webp");
  });

  it("collects limited page context when enabled", () => {
    const figure = document.createElement("figure");
    const image = createImage("https://example.com/photo.jpg", 640, 480);
    image.alt = "red dress";
    image.title = "editorial";
    const caption = document.createElement("figcaption");
    caption.textContent = "studio lighting";
    figure.append(image, caption);
    document.body.append(figure);

    expect(collectPageContext(image)).toEqual({
      alt: "red dress",
      title: "editorial",
      figcaption: "studio lighting",
      nearbyText: "studio lighting"
    });
  });

  it("calculates bounded resize dimensions", () => {
    expect(getResizeDimensions(3000, 1500, 1568)).toEqual({ width: 1568, height: 784 });
    expect(getResizeDimensions(800, 600, 1568)).toEqual({ width: 800, height: 600 });
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
npm run test -- tests/image-source.test.ts
```

Expected: FAIL because `src/shared/image-source.ts` does not exist.

- [ ] **Step 3: Implement image utility functions**

Create `src/shared/image-source.ts`:

```ts
import type { AnalyzeImageInput } from "../providers/types";

const SUPPORTED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif"]);

export function getImageMimeType(src: string): string | undefined {
  const dataUrlMatch = src.match(/^data:([^;]+);/);
  if (dataUrlMatch) {
    return dataUrlMatch[1];
  }

  const path = src.split("?")[0]?.split("#")[0] ?? "";
  const extension = path.split(".").pop()?.toLowerCase();

  if (extension === "jpg" || extension === "jpeg") {
    return "image/jpeg";
  }
  if (extension && SUPPORTED_EXTENSIONS.has(extension)) {
    return `image/${extension}`;
  }

  return undefined;
}

export function isSupportedImageElement(image: HTMLImageElement, minimumSize: number): boolean {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;

  if (width < minimumSize || height < minimumSize) {
    return false;
  }

  const src = image.currentSrc || image.src;
  const mimeType = getImageMimeType(src);

  return Boolean(mimeType && mimeType !== "image/svg+xml");
}

export function collectPageContext(image: HTMLImageElement): PageContext {
  const figure = image.closest("figure");
  const figcaption = figure?.querySelector("figcaption")?.textContent?.trim();
  const parentText = image.parentElement?.textContent?.trim().replace(/\s+/g, " ").slice(0, 500);

  return {
    alt: image.alt || undefined,
    title: image.title || undefined,
    figcaption: figcaption || undefined,
    nearbyText: parentText || undefined
  };
}

export function getResizeDimensions(width: number, height: number, longestEdge: number) {
  const currentLongest = Math.max(width, height);
  if (currentLongest <= longestEdge) {
    return { width, height };
  }

  const scale = longestEdge / currentLongest;
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale)
  };
}

async function dataUrlToResizedDataUrl(image: HTMLImageElement, mimeType: string | undefined): Promise<string> {
  const { width, height } = getResizeDimensions(image.naturalWidth || image.width, image.naturalHeight || image.height, 1568);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    return image.currentSrc || image.src;
  }

  context.drawImage(image, 0, 0, width, height);
  const outputType = mimeType === "image/png" || mimeType === "image/webp" ? mimeType : "image/jpeg";
  return canvas.toDataURL(outputType, outputType === "image/jpeg" ? 0.9 : undefined);
}

export async function imageElementToAnalyzeInput(
  image: HTMLImageElement,
  includePageContext = false
): Promise<AnalyzeImageInput> {
  const src = image.currentSrc || image.src;
  const mimeType = getImageMimeType(src);
  const shouldInline = src.startsWith("data:") || src.startsWith("blob:");
  const value = shouldInline ? await dataUrlToResizedDataUrl(image, mimeType) : src;

  return {
    image: {
      kind: shouldInline ? "dataUrl" : "url",
      value,
      mimeType
    },
    pageContext: includePageContext ? collectPageContext(image) : undefined
  };
}
```

- [ ] **Step 4: Run image utility tests**

Run:

```bash
npm run test -- tests/image-source.test.ts
```

Expected: PASS, 6 tests pass.

- [ ] **Step 5: Commit**

Run:

```bash
git add src/shared/image-source.ts tests/image-source.test.ts
git commit -m "feat: identify supported webpage images"
```

Expected: commit succeeds in a git repository.

---

### Task 8: Overlay UI

**Files:**
- Create: `src/content/overlay.ts`

- [ ] **Step 1: Implement overlay component**

Create `src/content/overlay.ts`:

```ts
import type { PromptResult } from "../shared/result-parser";

export type OverlayController = {
  showAction(target: HTMLImageElement, onTrigger: () => void): void;
  showLoading(): void;
  showResult(result: PromptResult, onRetry: () => void): void;
  showError(message: string, onRetry: () => void): void;
  hide(): void;
};

function copyText(text: string) {
  void navigator.clipboard.writeText(text);
}

function positionNearImage(element: HTMLElement, image: HTMLImageElement) {
  const rect = image.getBoundingClientRect();
  element.style.position = "fixed";
  element.style.left = `${Math.max(8, rect.right - element.offsetWidth - 8)}px`;
  element.style.top = `${Math.max(8, rect.top + 8)}px`;
  element.style.zIndex = "2147483647";
}

export function createOverlayController(): OverlayController {
  const root = document.createElement("div");
  root.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  document.documentElement.append(root);

  let activeImage: HTMLImageElement | undefined;

  function render(html: string) {
    root.innerHTML = html;
  }

  return {
    showAction(target, onTrigger) {
      activeImage = target;
      render('<button type="button" data-revelio-action style="border:0;border-radius:6px;padding:6px 8px;background:#111827;color:white;box-shadow:0 4px 16px rgba(0,0,0,.2);cursor:pointer">反推</button>');
      const button = root.querySelector<HTMLButtonElement>("[data-revelio-action]");
      if (!button) {
        return;
      }
      button.addEventListener("click", onTrigger);
      positionNearImage(button, target);
    },
    showLoading() {
      render('<div style="position:fixed;right:16px;top:16px;z-index:2147483647;border-radius:8px;padding:10px 12px;background:#111827;color:white;box-shadow:0 4px 16px rgba(0,0,0,.2)">分析中...</div>');
    },
    showResult(result, onRetry) {
      render(`
        <section style="position:fixed;right:16px;top:16px;z-index:2147483647;width:min(420px,calc(100vw - 32px));border-radius:8px;background:white;color:#17202a;box-shadow:0 12px 32px rgba(0,0,0,.24);border:1px solid #d8dee8;padding:14px">
          <header style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:10px">
            <strong>反推提示词</strong>
            <button type="button" data-close>关闭</button>
          </header>
          <label style="display:block;font-size:12px;color:#4b5563;margin-bottom:4px">中文提示词</label>
          <textarea data-zh readonly style="box-sizing:border-box;width:100%;min-height:88px;margin-bottom:8px">${result.zh_prompt}</textarea>
          <button type="button" data-copy-zh>复制中文</button>
          <label style="display:block;font-size:12px;color:#4b5563;margin:10px 0 4px">English prompt</label>
          <textarea data-en readonly style="box-sizing:border-box;width:100%;min-height:88px;margin-bottom:8px">${result.en_prompt}</textarea>
          <button type="button" data-copy-en>Copy English</button>
          ${result.notes ? `<p style="font-size:12px;color:#4b5563">${result.notes}</p>` : ""}
          <button type="button" data-retry style="margin-left:8px">重新生成</button>
        </section>
      `);

      root.querySelector("[data-close]")?.addEventListener("click", () => this.hide());
      root.querySelector("[data-retry]")?.addEventListener("click", onRetry);
      root.querySelector("[data-copy-zh]")?.addEventListener("click", () => copyText(result.zh_prompt));
      root.querySelector("[data-copy-en]")?.addEventListener("click", () => copyText(result.en_prompt));
    },
    showError(message, onRetry) {
      render(`
        <section style="position:fixed;right:16px;top:16px;z-index:2147483647;width:min(360px,calc(100vw - 32px));border-radius:8px;background:white;color:#17202a;box-shadow:0 12px 32px rgba(0,0,0,.24);border:1px solid #d8dee8;padding:14px">
          <strong>分析失败</strong>
          <p>${message}</p>
          <button type="button" data-retry>重试</button>
          <button type="button" data-close>关闭</button>
        </section>
      `);
      root.querySelector("[data-retry]")?.addEventListener("click", onRetry);
      root.querySelector("[data-close]")?.addEventListener("click", () => this.hide());
    },
    hide() {
      activeImage = undefined;
      render("");
    }
  };
}
```

- [ ] **Step 2: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: TypeScript exits with code 0.

- [ ] **Step 3: Commit**

Run:

```bash
git add src/content/overlay.ts
git commit -m "feat: add prompt result overlay"
```

Expected: commit succeeds in a git repository.

---

### Task 9: Hover Controller

**Files:**
- Modify: `src/content/index.ts`
- Create: `src/content/hover-controller.ts`
- Create: `tests/hover-controller.test.ts`

- [ ] **Step 1: Write failing hover controller tests**

Create `tests/hover-controller.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest";
import { createHoverController } from "../src/content/hover-controller";

function createImage(src: string, width: number, height: number) {
  const image = document.createElement("img");
  image.src = src;
  Object.defineProperty(image, "naturalWidth", { value: width });
  Object.defineProperty(image, "naturalHeight", { value: height });
  return image;
}

describe("hover controller", () => {
  it("shows action for supported hovered image", () => {
    const showAction = vi.fn();
    createHoverController({
      minimumImageSize: 128,
      hotkey: "Alt+P",
      overlay: {
        showAction,
        showLoading: vi.fn(),
        showResult: vi.fn(),
        showError: vi.fn(),
        hide: vi.fn()
      },
      analyze: vi.fn()
    });

    const image = createImage("https://example.com/photo.jpg", 640, 480);
    document.body.append(image);
    image.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).toHaveBeenCalledWith(image, expect.any(Function));
  });

  it("ignores unsupported small image", () => {
    const showAction = vi.fn();
    createHoverController({
      minimumImageSize: 128,
      hotkey: "Alt+P",
      overlay: {
        showAction,
        showLoading: vi.fn(),
        showResult: vi.fn(),
        showError: vi.fn(),
        hide: vi.fn()
      },
      analyze: vi.fn()
    });

    const image = createImage("https://example.com/icon.png", 32, 32);
    document.body.append(image);
    image.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run:

```bash
npm run test -- tests/hover-controller.test.ts
```

Expected: FAIL because `src/content/hover-controller.ts` does not exist.

- [ ] **Step 3: Implement hover controller**

Create `src/content/hover-controller.ts`:

```ts
import type { OverlayController } from "./overlay";
import { imageElementToAnalyzeInput, isSupportedImageElement } from "../shared/image-source";
import type { AnalyzeImageResponse } from "../shared/messages";

export type HoverControllerOptions = {
  minimumImageSize: number;
  hotkey: string;
  overlay: OverlayController;
  analyze: (image: HTMLImageElement) => Promise<AnalyzeImageResponse>;
};

function isHotkey(event: KeyboardEvent, hotkey: string): boolean {
  const normalized = hotkey.toLowerCase();
  const parts = normalized.split("+");
  const key = parts.at(-1);

  return (
    Boolean(key) &&
    event.key.toLowerCase() === key &&
    event.altKey === parts.includes("alt") &&
    event.ctrlKey === parts.includes("ctrl") &&
    event.shiftKey === parts.includes("shift") &&
    event.metaKey === parts.includes("meta")
  );
}

export function createHoverController(options: HoverControllerOptions) {
  let activeImage: HTMLImageElement | undefined;

  async function triggerAnalysis() {
    if (!activeImage) {
      return;
    }

    const image = activeImage;
    options.overlay.showLoading();

    const response = await options.analyze(image);
    if (response.ok) {
      options.overlay.showResult(response.result, () => void triggerAnalysis());
    } else {
      options.overlay.showError(response.error.message, () => void triggerAnalysis());
    }
  }

  document.addEventListener("mouseover", (event) => {
    const target = event.target;

    if (!(target instanceof HTMLImageElement)) {
      return;
    }

    if (!isSupportedImageElement(target, options.minimumImageSize)) {
      return;
    }

    activeImage = target;
    options.overlay.showAction(target, () => void triggerAnalysis());
  });

  document.addEventListener("keydown", (event) => {
    if (!activeImage || !isHotkey(event, options.hotkey)) {
      return;
    }

    event.preventDefault();
    void triggerAnalysis();
  });

  return {
    getActiveImage: () => activeImage,
    prepareInput: imageElementToAnalyzeInput
  };
}
```

- [ ] **Step 4: Wire content entrypoint**

Replace `src/content/index.ts` with:

```ts
import { createHoverController } from "./hover-controller";
import { createOverlayController } from "./overlay";
import { imageElementToAnalyzeInput } from "../shared/image-source";
import type { AnalyzeImageResponse } from "../shared/messages";
import { loadSettings } from "../settings/storage";

void loadSettings().then((settings) => {
  async function analyze(image: HTMLImageElement): Promise<AnalyzeImageResponse> {
    const input = await imageElementToAnalyzeInput(image, settings.includePageContext);

    return chrome.runtime.sendMessage({
      type: "revelio/analyze-image",
      input
    });
  }

  createHoverController({
    minimumImageSize: settings.minimumImageSize,
    hotkey: settings.hotkey,
    overlay: createOverlayController(),
    analyze
  });
});
```

- [ ] **Step 5: Run hover controller tests**

Run:

```bash
npm run test -- tests/hover-controller.test.ts
```

Expected: PASS, 2 tests pass.

- [ ] **Step 6: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: TypeScript exits with code 0.

- [ ] **Step 7: Commit**

Run:

```bash
git add src/content/index.ts src/content/hover-controller.ts tests/hover-controller.test.ts
git commit -m "feat: trigger image analysis from hover"
```

Expected: commit succeeds in a git repository.

---

### Task 10: Options Page

**Files:**
- Modify: `src/options/main.ts`
- Modify: `src/options/options.css`

- [ ] **Step 1: Implement options page**

Replace `src/options/main.ts` with:

```ts
import "./options.css";
import { DEFAULT_SETTINGS, type ExtensionSettings, loadSettings, saveSettings } from "../settings/storage";

const app = document.querySelector<HTMLElement>("#app");

function providerFields(settings: ExtensionSettings): string {
  return `
    <section data-provider-fields="openrouter" ${settings.selectedProvider === "openrouter" ? "" : "hidden"}>
      <label>OpenRouter API Key <input name="openrouter.apiKey" type="password" value="${settings.providers.openrouter.apiKey}" /></label>
      <label>OpenRouter Model ID <input name="openrouter.modelId" value="${settings.providers.openrouter.modelId}" /></label>
      <label>OpenRouter Endpoint <input name="openrouter.endpoint" value="${settings.providers.openrouter.endpoint}" /></label>
      <a href="https://openrouter.ai/docs" target="_blank" rel="noreferrer">OpenRouter docs</a>
    </section>
    <section data-provider-fields="openai-compatible" ${settings.selectedProvider === "openai-compatible" ? "" : "hidden"}>
      <label>API Key <input name="openai.apiKey" type="password" value="${settings.providers["openai-compatible"].apiKey}" /></label>
      <label>Base URL <input name="openai.baseUrl" value="${settings.providers["openai-compatible"].baseUrl}" /></label>
      <label>Model ID <input name="openai.modelId" value="${settings.providers["openai-compatible"].modelId}" /></label>
    </section>
    <section data-provider-fields="gemini" ${settings.selectedProvider === "gemini" ? "" : "hidden"}>
      <label>Gemini API Key <input name="gemini.apiKey" type="password" value="${settings.providers.gemini.apiKey}" /></label>
      <label>Gemini Model ID <input name="gemini.modelId" value="${settings.providers.gemini.modelId}" /></label>
      <a href="https://ai.google.dev/gemini-api/docs" target="_blank" rel="noreferrer">Gemini docs</a>
    </section>
  `;
}

function readForm(form: HTMLFormElement, current: ExtensionSettings): ExtensionSettings {
  const data = new FormData(form);

  return {
    ...current,
    selectedProvider: String(data.get("selectedProvider")) as ExtensionSettings["selectedProvider"],
    minimumImageSize: Number(data.get("minimumImageSize") || DEFAULT_SETTINGS.minimumImageSize),
    hotkey: String(data.get("hotkey") || DEFAULT_SETTINGS.hotkey),
    includePageContext: data.get("includePageContext") === "on",
    requestTimeoutMs: Number(data.get("requestTimeoutMs") || DEFAULT_SETTINGS.requestTimeoutMs),
    providers: {
      openrouter: {
        apiKey: String(data.get("openrouter.apiKey") || ""),
        modelId: String(data.get("openrouter.modelId") || ""),
        endpoint: String(data.get("openrouter.endpoint") || DEFAULT_SETTINGS.providers.openrouter.endpoint)
      },
      "openai-compatible": {
        apiKey: String(data.get("openai.apiKey") || ""),
        baseUrl: String(data.get("openai.baseUrl") || ""),
        modelId: String(data.get("openai.modelId") || "")
      },
      gemini: {
        apiKey: String(data.get("gemini.apiKey") || ""),
        modelId: String(data.get("gemini.modelId") || "")
      }
    }
  };
}

async function render() {
  if (!app) {
    return;
  }

  let settings = await loadSettings();

  app.innerHTML = `
    <form>
      <h1>Revelio 设置</h1>
      <label>Provider
        <select name="selectedProvider">
          <option value="openrouter" ${settings.selectedProvider === "openrouter" ? "selected" : ""}>OpenRouter</option>
          <option value="openai-compatible" ${settings.selectedProvider === "openai-compatible" ? "selected" : ""}>OpenAI-compatible</option>
          <option value="gemini" ${settings.selectedProvider === "gemini" ? "selected" : ""}>Gemini</option>
        </select>
      </label>
      ${providerFields(settings)}
      <label>快捷键 <input name="hotkey" value="${settings.hotkey}" /></label>
      <label>最小图片尺寸 <input name="minimumImageSize" type="number" min="1" value="${settings.minimumImageSize}" /></label>
      <label>请求超时毫秒 <input name="requestTimeoutMs" type="number" min="1000" value="${settings.requestTimeoutMs}" /></label>
      <label class="row"><input name="includePageContext" type="checkbox" ${settings.includePageContext ? "checked" : ""} /> 参考图片附近文本</label>
      <p class="notice">图片或图片 URL 会发送给当前选择的 API provider，并可能由底层模型服务商处理。</p>
      <button type="submit">保存设置</button>
      <p role="status"></p>
    </form>
  `;

  const form = app.querySelector<HTMLFormElement>("form");
  const providerSelect = app.querySelector<HTMLSelectElement>('select[name="selectedProvider"]');
  const status = app.querySelector<HTMLElement>('[role="status"]');

  providerSelect?.addEventListener("change", () => {
    const selected = providerSelect.value;
    app.querySelectorAll<HTMLElement>("[data-provider-fields]").forEach((section) => {
      section.hidden = section.dataset.providerFields !== selected;
    });
  });

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    settings = readForm(form, settings);
    void saveSettings(settings).then(() => {
      if (status) {
        status.textContent = "设置已保存";
      }
    });
  });
}

void render();
```

Replace `src/options/options.css` with:

```css
body {
  margin: 0;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  color: #17202a;
  background: #f6f7f9;
}

main {
  max-width: 760px;
  margin: 0 auto;
  padding: 32px 20px;
}

form {
  display: grid;
  gap: 14px;
}

h1 {
  margin: 0 0 8px;
  font-size: 24px;
}

label {
  display: grid;
  gap: 6px;
  font-size: 14px;
}

label.row {
  display: flex;
  align-items: center;
  gap: 8px;
}

input,
select {
  box-sizing: border-box;
  width: 100%;
  border: 1px solid #c9d2df;
  border-radius: 6px;
  padding: 9px 10px;
  font: inherit;
  background: white;
}

section {
  display: grid;
  gap: 12px;
  border: 1px solid #d8dee8;
  border-radius: 8px;
  padding: 14px;
  background: white;
}

button {
  width: fit-content;
  border: 0;
  border-radius: 6px;
  padding: 9px 14px;
  font: inherit;
  color: white;
  background: #1f6feb;
  cursor: pointer;
}

.notice {
  margin: 0;
  color: #4b5563;
  font-size: 13px;
}
```

- [ ] **Step 2: Run build**

Run:

```bash
npm run build
```

Expected: Vite exits with code 0 and options page is included in `dist/options.html`.

- [ ] **Step 3: Commit**

Run:

```bash
git add src/options/main.ts src/options/options.css
git commit -m "feat: add provider settings page"
```

Expected: commit succeeds in a git repository.

---

### Task 11: Final Verification

**Files:**
- Modify files only if verification exposes a specific defect.

- [ ] **Step 1: Run full test suite**

Run:

```bash
npm run test
```

Expected: all Vitest tests pass.

- [ ] **Step 2: Run typecheck**

Run:

```bash
npm run typecheck
```

Expected: TypeScript exits with code 0.

- [ ] **Step 3: Run production build**

Run:

```bash
npm run build
```

Expected: Vite exits with code 0 and writes a complete `dist` extension.

- [ ] **Step 4: Manual browser verification**

Open `chrome://extensions`, enable Developer mode, choose Load unpacked, and select the `dist` directory.

Verify these behaviors:

- Options page opens from the extension detail page.
- Provider settings save and reload.
- A large `jpg`, `png`, or `webp` image shows the `反推` action box on hover.
- A small image below 128 pixels does not show the action box.
- An SVG image does not show the action box.
- Clicking `反推` with a missing API key shows a settings-related error.
- With valid provider settings, clicking `反推` shows Chinese and English prompt fields.
- `Alt+P` triggers analysis only while hovering a supported image.
- Copy buttons write the expected prompt text.

- [ ] **Step 5: Commit final fixes**

Run:

```bash
git status --short
git add .
git commit -m "test: verify image prompt extension"
```

Expected: commit succeeds if verification produced file changes. If verification produced no file changes, do not create an empty commit.
