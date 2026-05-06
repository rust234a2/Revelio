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
