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

function getImageArea(image: HTMLImageElement): number {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  return width * height;
}

function pickLargestImage(images: HTMLImageElement[]): HTMLImageElement | undefined {
  return Array.from(new Set(images)).sort((left, right) => getImageArea(right) - getImageArea(left))[0];
}

function resolveSupportedImageTarget(
  target: EventTarget | null,
  minimumImageSize: number
): HTMLImageElement | undefined {
  if (target instanceof HTMLImageElement) {
    if (isSupportedImageElement(target, minimumImageSize)) {
      return target;
    }
  }

  if (!(target instanceof Element)) {
    return undefined;
  }

  let current: Element | null = target instanceof HTMLImageElement ? target.parentElement : target;
  let depth = 0;

  while (current && current !== document.body && depth < 4) {
    const candidates = Array.from(current.querySelectorAll("img")).filter((image) =>
      isSupportedImageElement(image, minimumImageSize)
    );
    const nearestImage = pickLargestImage(candidates);
    if (nearestImage) {
      return nearestImage;
    }

    current = current.parentElement;
    depth += 1;
  }

  return undefined;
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
    const target = resolveSupportedImageTarget(event.target, options.minimumImageSize);
    if (!target) {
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
