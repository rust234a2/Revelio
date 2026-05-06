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
