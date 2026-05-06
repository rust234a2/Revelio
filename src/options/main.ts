import "./options.css";
import { DEFAULT_SETTINGS, type ExtensionSettings, saveSettings, loadSettings } from "../settings/storage";

const app = document.querySelector<HTMLElement>("#app");

function text<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  content: string
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.textContent = content;
  return element;
}

function input(name: string, value: string, type = "text") {
  const element = document.createElement("input");
  element.name = name;
  element.type = type;
  element.value = value;
  return element;
}

function numberInput(name: string, value: number, min: number) {
  const element = input(name, String(value), "number");
  element.min = String(min);
  return element;
}

function labeled(labelText: string, control: HTMLElement) {
  const label = document.createElement("label");
  label.append(text("span", labelText), control);
  return label;
}

function providerSection(provider: ExtensionSettings["selectedProvider"], settings: ExtensionSettings) {
  const section = document.createElement("section");
  section.dataset.providerFields = provider;
  section.hidden = settings.selectedProvider !== provider;

  if (provider === "openrouter") {
    section.append(
      labeled("OpenRouter API Key", input("openrouter.apiKey", settings.providers.openrouter.apiKey, "password")),
      labeled("OpenRouter Model ID", input("openrouter.modelId", settings.providers.openrouter.modelId)),
      labeled("OpenRouter Endpoint", input("openrouter.endpoint", settings.providers.openrouter.endpoint)),
      docsLink("OpenRouter docs", "https://openrouter.ai/docs")
    );
    return section;
  }

  if (provider === "openai-compatible") {
    section.append(
      labeled("API Key", input("openai.apiKey", settings.providers["openai-compatible"].apiKey, "password")),
      labeled("Base URL", input("openai.baseUrl", settings.providers["openai-compatible"].baseUrl)),
      labeled("Model ID", input("openai.modelId", settings.providers["openai-compatible"].modelId))
    );
    return section;
  }

  section.append(
    labeled("Gemini API Key", input("gemini.apiKey", settings.providers.gemini.apiKey, "password")),
    labeled("Gemini Model ID", input("gemini.modelId", settings.providers.gemini.modelId)),
    docsLink("Gemini docs", "https://ai.google.dev/gemini-api/docs")
  );
  return section;
}

function docsLink(label: string, href: string) {
  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.textContent = label;
  return link;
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
  const form = document.createElement("form");
  form.append(text("h1", "Revelio Settings"));

  const providerSelect = document.createElement("select");
  providerSelect.name = "selectedProvider";
  [
    ["openrouter", "OpenRouter"],
    ["openai-compatible", "OpenAI-compatible"],
    ["gemini", "Gemini"]
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.selected = settings.selectedProvider === value;
    providerSelect.append(option);
  });

  form.append(
    labeled("Provider", providerSelect),
    providerSection("openrouter", settings),
    providerSection("openai-compatible", settings),
    providerSection("gemini", settings),
    labeled("Hotkey", input("hotkey", settings.hotkey)),
    labeled("Minimum image size", numberInput("minimumImageSize", settings.minimumImageSize, 1)),
    labeled("Request timeout ms", numberInput("requestTimeoutMs", settings.requestTimeoutMs, 1000))
  );

  const contextLabel = document.createElement("label");
  contextLabel.className = "row";
  const contextInput = input("includePageContext", "", "checkbox");
  contextInput.checked = settings.includePageContext;
  contextLabel.append(contextInput, text("span", "Use nearby page text"));

  const notice = text(
    "p",
    "Images or image URLs are sent to the selected API provider and may be processed by the underlying model provider."
  );
  notice.className = "notice";

  const save = document.createElement("button");
  save.type = "submit";
  save.textContent = "Save settings";

  const status = document.createElement("p");
  status.setAttribute("role", "status");

  form.append(contextLabel, notice, save, status);
  app.replaceChildren(form);

  providerSelect.addEventListener("change", () => {
    app.querySelectorAll<HTMLElement>("[data-provider-fields]").forEach((section) => {
      section.hidden = section.dataset.providerFields !== providerSelect.value;
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    settings = readForm(form, settings);
    void saveSettings(settings).then(() => {
      status.textContent = "Settings saved.";
    });
  });
}

void render();
