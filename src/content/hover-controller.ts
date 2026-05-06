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
    options.overlay.showLoading(image);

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
