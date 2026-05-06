# Image Prompt Reverse Extension Design

## Goal

Build a Chrome/Edge Manifest V3 browser extension that helps users reverse-engineer image-generation prompts from images on arbitrary webpages.

The primary interaction is:

1. The user hovers over a supported image.
2. The extension shows a small floating action box on the image.
3. The user clicks the box or presses a configured hotkey while hovering.
4. The extension sends the image to the selected vision API provider.
5. The extension displays copyable Chinese and English prompts next to the image.

The first version focuses on raster images and a personal-tool workflow where the user supplies their own API keys.

## Target Platform

- Browser: Chrome and Microsoft Edge.
- Extension standard: Manifest V3.
- Distribution: local unpacked extension first. Store publishing constraints can be handled later.
- Language/tooling: TypeScript, Vite, and a small options UI.

Firefox compatibility is out of scope for the first version.

## Supported Image Scope

Supported in version 1:

- `jpg`
- `jpeg`
- `png`
- `webp`
- `avif`
- `gif`, treated as a single image rather than frame-by-frame animation

Out of scope in version 1:

- SVG images
- inline `<svg>` elements
- CSS background images
- canvas extraction from arbitrary page-rendered graphics

The extension should not show the action box for images below the configured minimum size. The default minimum is `128x128` pixels.

## User Interaction

When the user hovers over a supported image, the content script positions a small action box near the image, preferably at the top-right corner inside the visible image bounds.

The action box does not start analysis automatically. Analysis starts only when:

- the user clicks the action box, or
- the user presses the configured hotkey while the pointer is still hovering over that image.

The default hotkey is `Alt+P`. The content script only handles the hotkey while an eligible hovered image is active, reducing conflicts with webpage shortcuts.

States:

- Idle: action box is visible.
- Loading: action box or result panel shows progress.
- Success: result panel shows Chinese and English prompts.
- Error: result panel shows a short error and a retry option.

The result panel contains:

- Chinese prompt
- English prompt
- copy button for each prompt
- regenerate button
- close button
- optional short notes section if returned by the model

## Settings

Settings are stored in `chrome.storage.local`.

Common settings:

- selected provider
- minimum image size, default `128`
- hotkey, default `Alt+P`
- include page context, default `false`
- request timeout, default `30` seconds
- result panel close behavior: stay open until the user closes it

Provider settings:

- OpenRouter:
  - API key
  - model ID
  - endpoint default: `https://openrouter.ai/api/v1/chat/completions`
- OpenAI-compatible:
  - API key
  - base URL
  - model ID
  - intended for services that expose OpenAI-style vision chat completions
- Gemini:
  - API key
  - model ID

OpenAI official can be handled as an OpenAI-compatible preset or as a dedicated provider later.

The first-install default provider is OpenRouter because it matches the user's preferred provider choice and can route to multiple vision models. Model IDs are not hard-coded as stale defaults in version 1. Instead, the settings page leaves model ID empty and shows provider-specific help text and documentation links.

## Provider Architecture

The extension uses provider adapters behind one common interface:

```ts
export type AnalyzeImageInput = {
  image: {
    kind: "url" | "dataUrl";
    value: string;
    mimeType?: string;
  };
  pageContext?: {
    alt?: string;
    title?: string;
    figcaption?: string;
    nearbyText?: string;
  };
};

export type PromptResult = {
  zh_prompt: string;
  en_prompt: string;
  notes?: string;
};

export type VisionProvider = {
  analyzeImage(input: AnalyzeImageInput): Promise<PromptResult>;
};
```

Each adapter owns provider-specific request formatting, response parsing, error normalization, and structured-output support.

Initial adapters:

- `openrouter`
- `openai-compatible`
- `gemini`

## Image Input Strategy

The content script sends a request to the background service worker with the hovered image source and metadata.

Preferred strategy:

1. Use the image URL directly when it is likely reachable by the provider.
2. For `data:` or `blob:` images, try converting to a compressed raster data URL.
3. If canvas extraction fails because the image is cross-origin tainted, show an actionable error.

When generating a data URL, version 1 should resize the image before upload if the longest edge is larger than 1568 pixels. Use JPEG output for opaque images and PNG for images that need transparency. This keeps request size and latency under control without exposing extra settings in the first version.

## Prompt Instruction

The prompt template instructs the model to reverse-engineer a prompt for image generation, not merely describe the image.

The model should include visual elements such as:

- subject
- composition
- style
- lighting
- color palette
- materials and texture
- camera, lens, or framing when visually inferable
- mood
- level of detail

The model must avoid inventing unseen facts such as brand names, real person identities, copyrighted character names, or hidden context.

Expected logical result:

```json
{
  "zh_prompt": "中文生图提示词",
  "en_prompt": "English image generation prompt",
  "notes": "Optional short visual analysis"
}
```

## Structured Output Strategy

Model output is treated as untrusted text even when the provider offers structured output.

The extension uses three layers:

1. Prompt-level instruction:
   - Ask for JSON only.
   - Forbid Markdown fences and explanations.
   - Provide the exact target object shape.
2. Provider-native structured output where available:
   - OpenAI-compatible providers may support `response_format` or JSON schema.
   - Gemini may support JSON MIME type and schema options.
   - OpenRouter may pass through structured-output settings when the selected model supports them.
3. Local parsing fallback:
   - Strip Markdown code fences.
   - Extract the first JSON object.
   - Parse with `JSON.parse`.
   - Validate required fields.
   - If parsing fails, display the raw text in a fallback result panel and keep copy actions available.

Each provider adapter exposes whether it supports structured output for the current request path when that can be known locally. The UI should not depend on this; it only receives a normalized `PromptResult` or a normalized error.

## Privacy

The extension is a personal tool. Users provide their own API keys.

Rules:

- API keys are stored only in `chrome.storage.local`.
- API keys are never injected into the page DOM.
- API keys are not printed to console logs.
- By default, only the image or image URL is sent to the selected provider.
- If `include page context` is enabled, the extension may send limited nearby context:
  - `alt`
  - `title`
  - `figcaption`
  - nearby text from the image parent area
- The extension does not save prompt history in version 1.
- Result panels are page-local and disappear when the page is refreshed or closed.

The settings page must clearly say that images or image URLs are sent to the selected API provider and may also be processed by the underlying model provider.

## Error Handling

User-facing errors should be short, actionable, and provider-neutral where possible.

Cases:

- Missing API key: prompt user to open settings.
- Missing model ID: prompt user to configure a model.
- Unsupported image type: do not show the action box, or show a clear unsupported message if triggered.
- Image too small: do not show the action box.
- Model does not support vision: suggest choosing another model.
- API authentication failure: suggest checking the API key.
- API quota or billing failure: show the provider error summary.
- OpenAI-compatible endpoint failure: suggest checking base URL, model ID, and vision support.
- Timeout: show retry action.
- Invalid JSON response: show fallback text result.
- Canvas extraction blocked by CORS: suggest opening the original image in a separate tab and retrying.

## Code Modules

Suggested structure:

```text
manifest.json
src/
  background/
    index.ts
  content/
    hover-controller.ts
    overlay.ts
  options/
    OptionsApp.tsx
    main.tsx
  providers/
    types.ts
    openrouter.ts
    openai-compatible.ts
    gemini.ts
  settings/
    storage.ts
  shared/
    image-source.ts
    prompt-template.ts
    result-parser.ts
    errors.ts
```

Responsibilities:

- `hover-controller.ts`: detect eligible hovered images, manage active image state, handle the hotkey.
- `overlay.ts`: render action box, loading state, result panel, copy buttons, retry, and close.
- `background/index.ts`: receive analysis requests from content scripts, load settings, route to the selected provider.
- `providers/*`: build provider payloads, send requests, parse responses, normalize errors.
- `settings/storage.ts`: typed storage read/write helpers and defaults.
- `shared/image-source.ts`: identify supported images and prepare URL or data URL inputs.
- `shared/prompt-template.ts`: shared prompt-building logic.
- `shared/result-parser.ts`: JSON and fallback parser.

## Testing

Automated tests:

- provider payload generation for OpenRouter, OpenAI-compatible, and Gemini
- result parser with valid JSON, fenced JSON, extra prose, malformed JSON, and missing fields
- settings defaults and storage migration behavior
- supported image detection and minimum-size filtering
- hotkey handling only when an eligible image is hovered

Manual checks:

- load unpacked extension in Chrome
- load unpacked extension in Edge
- hover large raster image and trigger by click
- hover large raster image and trigger by hotkey
- verify small images do not show the action box
- verify unsupported SVG does not trigger analysis
- test missing API key
- test wrong model ID
- test provider timeout
- test copy buttons
- test include-page-context off and on

## Non-Goals For Version 1

- automatic analysis on hover without user action
- prompt history
- account system
- backend proxy
- pricing or quota management
- Firefox support
- SVG support
- CSS background image support
- full visual model selection catalog with live pricing
- store publishing workflow

## Implementation Decisions

- Default provider: OpenRouter.
- Default model ID: empty; user must configure it.
- Result panel behavior: stays open until explicitly closed.
- Data URL upload behavior: resize before upload when the longest edge exceeds 1568 pixels.
