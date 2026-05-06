import { describe, expect, it, vi } from "vitest";
import { createHoverController } from "../src/content/hover-controller";

function createImage(src: string, width: number, height: number) {
  const image = document.createElement("img");
  image.src = src;
  Object.defineProperty(image, "naturalWidth", { value: width });
  Object.defineProperty(image, "naturalHeight", { value: height });
  return image;
}

describe("hover controller", () => {
  const analyzeSuccess = () =>
    vi.fn(async () => ({
      ok: true as const,
      result: { zh_prompt: "中文", en_prompt: "English" }
    }));

  it("shows action for supported hovered image", () => {
    const showAction = vi.fn();
    createHoverController({
      minimumImageSize: 128,
      hotkey: "Alt+P",
      overlay: {
        showAction,
        showLoading: vi.fn(),
        showResult: vi.fn(),
        showError: vi.fn(),
        hide: vi.fn()
      },
      analyze: analyzeSuccess()
    });

    const image = createImage("https://example.com/photo.jpg", 640, 480);
    document.body.append(image);
    image.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).toHaveBeenCalledWith(image, expect.any(Function));
  });

  it("passes the active image to the loading overlay when the hotkey starts analysis", async () => {
    const showLoading = vi.fn();
    createHoverController({
      minimumImageSize: 128,
      hotkey: "Alt+P",
      overlay: {
        showAction: vi.fn(),
        showLoading,
        showResult: vi.fn(),
        showError: vi.fn(),
        hide: vi.fn()
      },
      analyze: analyzeSuccess()
    });

    const image = createImage("https://example.com/photo.jpg", 640, 480);
    document.body.append(image);
    image.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "p", altKey: true }));
    await Promise.resolve();

    expect(showLoading).toHaveBeenCalledWith(image);
  });

  it("ignores unsupported small image", () => {
    const showAction = vi.fn();
    createHoverController({
      minimumImageSize: 128,
      hotkey: "Alt+P",
      overlay: {
        showAction,
        showLoading: vi.fn(),
        showResult: vi.fn(),
        showError: vi.fn(),
        hide: vi.fn()
      },
      analyze: analyzeSuccess()
    });

    const image = createImage("https://example.com/icon.png", 32, 32);
    document.body.append(image);
    image.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).not.toHaveBeenCalled();
  });
});
