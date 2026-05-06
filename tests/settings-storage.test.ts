import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from "../src/settings/storage";

type StorageData = Record<string, unknown>;

function installChromeStorage(initial: StorageData = {}) {
  const data: StorageData = { ...initial };
  const getItems = (keys: string[] | string | null) => {
    if (keys === null) {
      return { ...data };
    }
    const requested = Array.isArray(keys) ? keys : [keys];
    return Object.fromEntries(requested.map((key) => [key, data[key]]));
  };

  globalThis.chrome = {
    storage: {
      local: {
        get: vi.fn((keys: string[] | string | null, callback?: (items: StorageData) => void) => {
          const items = getItems(keys);
          if (callback) {
            callback(items);
            return undefined;
          }
          return Promise.resolve(items);
        }),
        set: vi.fn((items: StorageData, callback?: () => void) => {
          Object.assign(data, items);
          if (callback) {
            callback();
            return undefined;
          }
          return Promise.resolve();
        })
      }
    }
  } as unknown as typeof chrome;

  return data;
}

describe("settings storage", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("loads defaults when storage is empty", async () => {
    installChromeStorage();

    await expect(loadSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  it("merges saved settings over defaults", async () => {
    installChromeStorage({
      revelioSettings: {
        selectedProvider: "gemini",
        hotkey: "Alt+G",
        providers: {
          gemini: {
            apiKey: "key-1",
            modelId: "gemini-model"
          }
        }
      }
    });

    const settings = await loadSettings();

    expect(settings.selectedProvider).toBe("gemini");
    expect(settings.hotkey).toBe("Alt+G");
    expect(settings.minimumImageSize).toBe(128);
    expect(settings.providers.gemini.apiKey).toBe("key-1");
    expect(settings.providers.gemini.modelId).toBe("gemini-model");
  });

  it("falls back to defaults for invalid persisted scalar values", async () => {
    installChromeStorage({
      revelioSettings: {
        selectedProvider: "stale-provider",
        minimumImageSize: "256",
        hotkey: null,
        includePageContext: "true",
        requestTimeoutMs: Number.NaN
      }
    });

    const settings = await loadSettings();

    expect(settings.selectedProvider).toBe(DEFAULT_SETTINGS.selectedProvider);
    expect(settings.minimumImageSize).toBe(DEFAULT_SETTINGS.minimumImageSize);
    expect(settings.hotkey).toBe(DEFAULT_SETTINGS.hotkey);
    expect(settings.includePageContext).toBe(DEFAULT_SETTINGS.includePageContext);
    expect(settings.requestTimeoutMs).toBe(DEFAULT_SETTINGS.requestTimeoutMs);
  });

  it("falls back to defaults for malformed provider values while preserving valid strings", async () => {
    installChromeStorage({
      revelioSettings: {
        providers: {
          openrouter: {
            apiKey: "or-key",
            modelId: 42,
            endpoint: "https://example.test/chat"
          },
          "openai-compatible": "not-an-object",
          gemini: {
            apiKey: false,
            modelId: "gemini-model"
          }
        }
      }
    });

    const settings = await loadSettings();

    expect(settings.providers.openrouter.apiKey).toBe("or-key");
    expect(settings.providers.openrouter.modelId).toBe(DEFAULT_SETTINGS.providers.openrouter.modelId);
    expect(settings.providers.openrouter.endpoint).toBe("https://example.test/chat");
    expect(settings.providers["openai-compatible"]).toEqual(DEFAULT_SETTINGS.providers["openai-compatible"]);
    expect(settings.providers.gemini.apiKey).toBe(DEFAULT_SETTINGS.providers.gemini.apiKey);
    expect(settings.providers.gemini.modelId).toBe("gemini-model");
  });

  it("saves settings under a single stable storage key", async () => {
    const data = installChromeStorage();
    const next = {
      ...DEFAULT_SETTINGS,
      selectedProvider: "openrouter" as const,
      providers: {
        ...DEFAULT_SETTINGS.providers,
        openrouter: {
          ...DEFAULT_SETTINGS.providers.openrouter,
          apiKey: "or-key",
          modelId: "model-x"
        }
      }
    };

    await saveSettings(next);

    expect(data.revelioSettings).toEqual(next);
  });
});
