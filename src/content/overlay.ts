import type { PromptResult } from "../shared/result-parser";

export type OverlayController = {
  showAction(target: HTMLImageElement, onTrigger: () => void): void;
  showLoading(): void;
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
  element.style.zIndex = "2147483647";
  return element;
}

export function createOverlayController(): OverlayController {
  const root = document.createElement("div");
  applyBaseRootStyle(root);
  document.documentElement.append(root);

  return {
    showAction(target, onTrigger) {
      clear(root);

      const action = button("反推");
      action.style.border = "0";
      action.style.background = "#111827";
      action.style.color = "white";
      action.style.boxShadow = "0 4px 16px rgba(0,0,0,.2)";
      action.addEventListener("click", onTrigger);
      root.append(action);
      positionNearImage(root, target);
    },

    showLoading() {
      clear(root);
      root.setAttribute("aria-live", "polite");
      root.style.right = "16px";
      root.style.top = "16px";

      const loading = document.createElement("div");
      loading.textContent = "分析中...";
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
      title.textContent = "反推提示词";
      const close = button("关闭");
      close.addEventListener("click", () => this.hide());
      header.append(title, close);

      const zhLabel = document.createElement("label");
      zhLabel.textContent = "中文提示词";
      const zhText = promptTextArea(result.zh_prompt);
      const copyZh = button("复制中文");
      copyZh.addEventListener("click", () => copyText(result.zh_prompt));

      const enLabel = document.createElement("label");
      enLabel.textContent = "English prompt";
      enLabel.style.display = "block";
      enLabel.style.marginTop = "10px";
      const enText = promptTextArea(result.en_prompt);
      const copyEn = button("Copy English");
      copyEn.addEventListener("click", () => copyText(result.en_prompt));

      const retry = button("重新生成");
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
      title.textContent = "分析失败";
      const text = document.createElement("p");
      text.textContent = message;
      const retry = button("重试");
      retry.addEventListener("click", onRetry);
      const close = button("关闭");
      close.style.marginLeft = "8px";
      close.addEventListener("click", () => this.hide());

      container.append(title, text, retry, close);
      root.append(container);
    },

    hide() {
      clear(root);
    }
  };
}
