import type { PromptResult } from "../shared/result-parser";

const LABEL_ANALYZE = "\u53cd\u63a8";
const LABEL_LOADING = "\u5206\u6790\u4e2d...";
const LABEL_RESULT_TITLE = "\u53cd\u63a8\u63d0\u793a\u8bcd";
const LABEL_CLOSE = "\u5173\u95ed";
const LABEL_ZH_PROMPT = "\u4e2d\u6587\u63d0\u793a\u8bcd";
const LABEL_COPY_ZH = "\u590d\u5236\u4e2d\u6587";
const LABEL_REGENERATE = "\u91cd\u65b0\u751f\u6210";
const LABEL_ERROR_TITLE = "\u5206\u6790\u5931\u8d25";
const LABEL_RETRY = "\u91cd\u8bd5";
const INTERACTIVE_Z_INDEX = "2147483647";

type ImageSelectionStyle = {
  outline: string;
  outlineOffset: string;
  boxShadow: string;
};

export type OverlayController = {
  showAction(target: HTMLImageElement, onTrigger: () => void): void;
  showLoading(target: HTMLImageElement): void;
  showResult(result: PromptResult, onRetry: () => void): void;
  showError(message: string, onRetry: () => void): void;
  hide(): void;
};

function applyBaseRootStyle(root: HTMLElement) {
  root.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  root.style.position = "fixed";
  root.style.zIndex = INTERACTIVE_Z_INDEX;
}

function button(label: string) {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = label;
  element.style.border = "1px solid #c9d2df";
  element.style.borderRadius = "6px";
  element.style.padding = "6px 9px";
  element.style.background = "white";
  element.style.color = "#17202a";
  element.style.cursor = "pointer";
  element.style.font = "inherit";
  return element;
}

function copyText(text: string) {
  void navigator.clipboard.writeText(text);
}

function positionNearImage(element: HTMLElement, image: HTMLImageElement) {
  const rect = image.getBoundingClientRect();
  element.style.right = "";
  element.style.left = `${Math.max(8, rect.right - element.offsetWidth - 8)}px`;
  element.style.top = `${Math.max(8, rect.top + 8)}px`;
}

function clear(root: HTMLElement) {
  root.replaceChildren();
  root.removeAttribute("aria-live");
}

function promptTextArea(value: string) {
  const textarea = document.createElement("textarea");
  textarea.readOnly = true;
  textarea.value = value;
  textarea.style.boxSizing = "border-box";
  textarea.style.width = "100%";
  textarea.style.minHeight = "88px";
  textarea.style.marginBottom = "8px";
  textarea.style.resize = "vertical";
  textarea.style.border = "1px solid #c9d2df";
  textarea.style.borderRadius = "6px";
  textarea.style.padding = "8px";
  textarea.style.font = "inherit";
  return textarea;
}

function panel() {
  const element = document.createElement("section");
  element.style.right = "16px";
  element.style.top = "16px";
  element.style.width = "min(420px, calc(100vw - 32px))";
  element.style.borderRadius = "8px";
  element.style.background = "white";
  element.style.color = "#17202a";
  element.style.boxShadow = "0 12px 32px rgba(0,0,0,.24)";
  element.style.border = "1px solid #d8dee8";
  element.style.padding = "14px";
  element.style.position = "fixed";
  element.style.zIndex = INTERACTIVE_Z_INDEX;
  return element;
}

export function createOverlayController(): OverlayController {
  const root = document.createElement("div");
  let actionImage: HTMLImageElement | undefined;
  let selectedImage: HTMLImageElement | undefined;
  let selectedImageStyle: ImageSelectionStyle | undefined;
  applyBaseRootStyle(root);
  document.documentElement.append(root);

  function restoreSelectedImageStyle() {
    if (!selectedImage || !selectedImageStyle) {
      return;
    }

    selectedImage.style.outline = selectedImageStyle.outline;
    selectedImage.style.outlineOffset = selectedImageStyle.outlineOffset;
    selectedImage.style.boxShadow = selectedImageStyle.boxShadow;
    selectedImageStyle = undefined;
  }

  function applySelectedImageStyle(image: HTMLImageElement) {
    if (selectedImage !== image) {
      restoreSelectedImageStyle();
    }

    selectedImage = image;
    selectedImageStyle = {
      outline: image.style.outline,
      outlineOffset: image.style.outlineOffset,
      boxShadow: image.style.boxShadow
    };
    image.style.outline = "2px solid rgba(79, 140, 255, .92)";
    image.style.outlineOffset = "-2px";
    image.style.boxShadow = "inset 0 0 0 9999px rgba(79, 140, 255, .08)";
  }

  function refreshActiveOverlay() {
    if (actionImage && !selectedImage) {
      positionNearImage(root, actionImage);
    }
  }

  window.addEventListener("scroll", refreshActiveOverlay, true);
  window.addEventListener("resize", refreshActiveOverlay);

  return {
    showAction(target, onTrigger) {
      if (selectedImage) {
        return;
      }

      selectedImage = undefined;
      actionImage = target;
      clear(root);

      const action = button(LABEL_ANALYZE);
      action.style.border = "0";
      action.style.background = "#111827";
      action.style.color = "white";
      action.style.boxShadow = "0 4px 16px rgba(0,0,0,.2)";
      action.addEventListener("click", onTrigger);
      root.append(action);
      positionNearImage(root, target);
    },

    showLoading(target) {
      actionImage = undefined;
      clear(root);
      applySelectedImageStyle(target);
      root.setAttribute("aria-live", "polite");
      root.style.right = "16px";
      root.style.top = "16px";

      const loading = document.createElement("div");
      loading.textContent = LABEL_LOADING;
      loading.style.borderRadius = "8px";
      loading.style.padding = "10px 12px";
      loading.style.background = "#111827";
      loading.style.color = "white";
      loading.style.boxShadow = "0 4px 16px rgba(0,0,0,.2)";
      root.append(loading);
    },

    showResult(result, onRetry) {
      clear(root);
      root.style.right = "16px";
      root.style.top = "16px";

      const container = panel();
      const header = document.createElement("header");
      header.style.display = "flex";
      header.style.justifyContent = "space-between";
      header.style.gap = "8px";
      header.style.alignItems = "center";
      header.style.marginBottom = "10px";

      const title = document.createElement("strong");
      title.textContent = LABEL_RESULT_TITLE;
      const close = button(LABEL_CLOSE);
      close.addEventListener("click", () => this.hide());
      header.append(title, close);

      const zhLabel = document.createElement("label");
      zhLabel.textContent = LABEL_ZH_PROMPT;
      const zhText = promptTextArea(result.zh_prompt);
      const copyZh = button(LABEL_COPY_ZH);
      copyZh.addEventListener("click", () => copyText(result.zh_prompt));

      const enLabel = document.createElement("label");
      enLabel.textContent = "English prompt";
      enLabel.style.display = "block";
      enLabel.style.marginTop = "10px";
      const enText = promptTextArea(result.en_prompt);
      const copyEn = button("Copy English");
      copyEn.addEventListener("click", () => copyText(result.en_prompt));

      const retry = button(LABEL_REGENERATE);
      retry.style.marginLeft = "8px";
      retry.addEventListener("click", onRetry);

      container.append(header, zhLabel, zhText, copyZh, enLabel, enText, copyEn, retry);
      if (result.notes) {
        const notes = document.createElement("p");
        notes.textContent = result.notes;
        notes.style.fontSize = "12px";
        notes.style.color = "#4b5563";
        container.append(notes);
      }

      root.append(container);
    },

    showError(message, onRetry) {
      clear(root);
      root.style.right = "16px";
      root.style.top = "16px";

      const container = panel();
      container.style.width = "min(360px, calc(100vw - 32px))";

      const title = document.createElement("strong");
      title.textContent = LABEL_ERROR_TITLE;
      const text = document.createElement("p");
      text.textContent = message;
      const retry = button(LABEL_RETRY);
      retry.addEventListener("click", onRetry);
      const close = button(LABEL_CLOSE);
      close.style.marginLeft = "8px";
      close.addEventListener("click", () => this.hide());

      container.append(title, text, retry, close);
      root.append(container);
    },

    hide() {
      actionImage = undefined;
      restoreSelectedImageStyle();
      selectedImage = undefined;
      clear(root);
    }
  };
}
