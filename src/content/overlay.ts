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
  root.style.zIndex = "2147483647";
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

function updateSelectionFrame(frame: HTMLElement, image: HTMLImageElement) {
  const rect = image.getBoundingClientRect();
  frame.style.position = "fixed";
  frame.style.left = `${rect.left}px`;
  frame.style.top = `${rect.top}px`;
  frame.style.width = `${rect.width}px`;
  frame.style.height = `${rect.height}px`;
  frame.style.boxSizing = "border-box";
  frame.style.border = "2px solid rgba(79, 140, 255, .92)";
  frame.style.background = "rgba(79, 140, 255, .08)";
  frame.style.outline = "1px solid rgba(255, 255, 255, .85)";
  frame.style.borderRadius = "4px";
  frame.style.pointerEvents = "none";
  frame.style.zIndex = "2147483646";
}

function selectionFrame(image: HTMLImageElement) {
  const frame = document.createElement("div");
  frame.dataset.revelioSelectionFrame = "true";
  frame.setAttribute("aria-hidden", "true");
  updateSelectionFrame(frame, image);
  return frame;
}

function clear(root: HTMLElement) {
  root.replaceChildren();
  root.removeAttribute("aria-live");
}

function appendActiveSelection(root: HTMLElement, image: HTMLImageElement | undefined) {
  if (image) {
    const frame = selectionFrame(image);
    root.append(frame);
    return frame;
  }

  return undefined;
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
  element.style.zIndex = "2147483647";
  return element;
}

export function createOverlayController(): OverlayController {
  const root = document.createElement("div");
  let actionImage: HTMLImageElement | undefined;
  let selectedImage: HTMLImageElement | undefined;
  let activeSelectionFrame: HTMLElement | undefined;
  applyBaseRootStyle(root);
  document.documentElement.append(root);

  function refreshActiveOverlay() {
    if (actionImage && !selectedImage) {
      positionNearImage(root, actionImage);
    }

    if (selectedImage && activeSelectionFrame) {
      updateSelectionFrame(activeSelectionFrame, selectedImage);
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
      activeSelectionFrame = undefined;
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
      selectedImage = target;
      activeSelectionFrame = undefined;
      clear(root);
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
      activeSelectionFrame = appendActiveSelection(root, selectedImage);
      root.append(loading);
    },

    showResult(result, onRetry) {
      activeSelectionFrame = undefined;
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

      activeSelectionFrame = appendActiveSelection(root, selectedImage);
      root.append(container);
    },

    showError(message, onRetry) {
      activeSelectionFrame = undefined;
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
      activeSelectionFrame = appendActiveSelection(root, selectedImage);
      root.append(container);
    },

    hide() {
      actionImage = undefined;
      selectedImage = undefined;
      activeSelectionFrame = undefined;
      clear(root);
    }
  };
}
