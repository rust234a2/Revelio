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

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

type PersistedSettings = DeepPartial<ExtensionSettings>;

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isProviderId(value: unknown): value is ProviderId {
  return value === "openrouter" || value === "openai-compatible" || value === "gemini";
}

function validString(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

function validNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : fallback;
}

function validBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeProviderBranch<T extends Record<string, string>>(
  value: unknown,
  defaults: T
): T {
  if (!isRecord(value)) {
    return { ...defaults };
  }

  return Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => [key, validString(value[key], fallback)])
  ) as T;
}

function normalizePersistedSettings(value: unknown): PersistedSettings {
  if (!isRecord(value)) {
    return {};
  }

  const providers = isRecord(value.providers)
    ? {
        openrouter: normalizeProviderBranch(
          value.providers.openrouter,
          DEFAULT_SETTINGS.providers.openrouter
        ),
        "openai-compatible": normalizeProviderBranch(
          value.providers["openai-compatible"],
          DEFAULT_SETTINGS.providers["openai-compatible"]
        ),
        gemini: normalizeProviderBranch(value.providers.gemini, DEFAULT_SETTINGS.providers.gemini)
      }
    : undefined;

  return {
    selectedProvider: isProviderId(value.selectedProvider)
      ? value.selectedProvider
      : DEFAULT_SETTINGS.selectedProvider,
    minimumImageSize: validNumber(value.minimumImageSize, DEFAULT_SETTINGS.minimumImageSize),
    hotkey: validString(value.hotkey, DEFAULT_SETTINGS.hotkey),
    includePageContext: validBoolean(value.includePageContext, DEFAULT_SETTINGS.includePageContext),
    requestTimeoutMs: validNumber(value.requestTimeoutMs, DEFAULT_SETTINGS.requestTimeoutMs),
    providers
  };
}

function mergeSettings(value: PersistedSettings | undefined): ExtensionSettings {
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
  return mergeSettings(normalizePersistedSettings(items[STORAGE_KEY]));
}

export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: settings });
}
