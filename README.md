# Revelio Image Prompt Extension

Language: English | [中文](README.zh-CN.md)

Revelio is a Chrome/Edge Manifest V3 extension that reverse-engineers image-generation prompts from images on webpages.

When you hover over a supported image, the extension shows a small action button. Click it, or press the configured hotkey while hovering, to send the image to your selected vision API provider and display copyable Chinese and English prompts.

## Current Scope

Supported browsers:

- Chrome
- Microsoft Edge

Supported image types:

- `jpg`
- `jpeg`
- `png`
- `webp`
- `avif`
- `gif`

Not supported in the first version:

- SVG
- CSS background images
- Firefox
- prompt history
- backend proxy

## Setup

Install dependencies:

```bash
npm install
```

Build the extension:

```bash
npm run build
```

The extension output is written to:

```text
dist/
```

## Load In Chrome Or Edge

Chrome:

1. Open `chrome://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select the `dist` folder in this project.

Edge:

1. Open `edge://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select the `dist` folder in this project.

After loading, open the extension details page and click `Extension options` to configure API settings.

## Configure Provider

Open the extension options page and choose a provider:

- `OpenRouter`
- `OpenAI-compatible`
- `Gemini`

Required fields:

- API key
- model ID
- provider-specific endpoint or base URL when needed

Default behavior:

- Provider defaults to OpenRouter.
- Model ID is empty; you must provide one.
- Hotkey defaults to `Alt+P`.
- Minimum image size defaults to `128`.
- Nearby page text is disabled by default.

Privacy note: the image or image URL is sent to the selected API provider and may be processed by the underlying model provider. API keys are stored in `chrome.storage.local`.

## Manual Test Checklist

Run these commands first:

```bash
npm run test
npm run typecheck
npm run build
```

Expected result:

- All tests pass.
- TypeScript passes.
- Build succeeds.

Then load `dist/` as an unpacked extension and test the browser behavior.

### Settings Page

1. Open the extension options page.
2. Select `OpenRouter`.
3. Enter an API key and model ID.
4. Click `Save settings`.
5. Close and reopen the options page.
6. Confirm the saved values reload.
7. Switch to `Gemini` and `OpenAI-compatible`.
8. Confirm the provider-specific fields appear and hide correctly.

### Hover Button

1. Open a webpage with a large raster image, such as a `.jpg`, `.png`, or `.webp`.
2. Hover over the image.
3. Confirm a small `反推` button appears near the image.
4. Hover over a small icon or avatar below `128x128`.
5. Confirm no button appears.
6. Hover over an SVG image.
7. Confirm no analysis button appears.

### Click To Analyze

1. Hover over a supported image.
2. Click `反推`.
3. Confirm a loading state appears.
4. Confirm a result panel appears with:
   - Chinese prompt
   - English prompt
   - copy buttons
   - regenerate button
   - close button

### Hotkey

1. Hover over a supported image.
2. Press `Alt+P`.
3. Confirm analysis starts.
4. Move the pointer away from any supported image.
5. Press `Alt+P` again.
6. Confirm nothing happens.

### Copy Buttons

1. Generate a result.
2. Click `复制中文`.
3. Paste into a text editor and confirm the Chinese prompt is copied.
4. Click `Copy English`.
5. Paste into a text editor and confirm the English prompt is copied.

### Regenerate And Close

1. Generate a result.
2. Click `重新生成`.
3. Confirm another request starts and the panel updates.
4. Click `关闭`.
5. Confirm the panel disappears.

### Error Cases

Test these cases intentionally:

1. Clear the API key and save settings.
2. Try analyzing an image.
3. Confirm the extension shows a missing-key error.
4. Enter an invalid model ID.
5. Try analyzing again.
6. Confirm a provider/model error is shown.
7. Use an image from a page that blocks extraction or requires login.
8. Confirm the extension shows an actionable failure instead of hanging.

### Page Context Toggle

1. Disable `Use nearby page text`.
2. Analyze an image.
3. Enable `Use nearby page text`.
4. Analyze an image with useful `alt`, `title`, caption, or nearby text.
5. Confirm both modes still return valid Chinese and English prompts.

## Development Commands

```bash
npm run test
npm run typecheck
npm run build
```

## Known Limitations

- Gemini support fetches normal webpage image URLs and sends them as inline image data. Some websites may block this fetch.
- OpenAI-compatible providers vary in vision and structured-output support.
- Some providers may ignore `response_format`; the extension still parses and falls back when output is not valid JSON.
- The extension does not save prompt history.
