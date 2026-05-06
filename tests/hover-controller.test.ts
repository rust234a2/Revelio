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
      analyze: vi.fn()
    });

    const image = createImage("https://example.com/photo.jpg", 640, 480);
    document.body.append(image);
    image.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).toHaveBeenCalledWith(image, expect.any(Function));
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
      analyze: vi.fn()
    });

    const image = createImage("https://example.com/icon.png", 32, 32);
    document.body.append(image);
    image.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).not.toHaveBeenCalled();
  });
});
