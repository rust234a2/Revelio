import { createHoverController } from "./hover-controller";
import { createOverlayController } from "./overlay";
import { imageElementToAnalyzeInput } from "../shared/image-source";
import type { AnalyzeImageResponse } from "../shared/messages";

type ContentSettings = {
  minimumImageSize: number;
  hotkey: string;
  includePageContext: boolean;
};

const DEFAULT_CONTENT_SETTINGS: ContentSettings = {
  minimumImageSize: 128,
  hotkey: "Alt+P",
  includePageContext: false
};

function readNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

function readString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.length > 0 ? value : fallback;
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

async function loadContentSettings(): Promise<ContentSettings> {
  const items = await chrome.storage.local.get(["revelioSettings"]);
  const settings = items.revelioSettings;

  if (typeof settings !== "object" || settings === null || Array.isArray(settings)) {
    return DEFAULT_CONTENT_SETTINGS;
  }

  return {
    minimumImageSize: readNumber(
      settings.minimumImageSize,
      DEFAULT_CONTENT_SETTINGS.minimumImageSize
    ),
    hotkey: readString(settings.hotkey, DEFAULT_CONTENT_SETTINGS.hotkey),
    includePageContext: readBoolean(
      settings.includePageContext,
      DEFAULT_CONTENT_SETTINGS.includePageContext
    )
  };
}

void loadContentSettings().then((settings) => {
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
