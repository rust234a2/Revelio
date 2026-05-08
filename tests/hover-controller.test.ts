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

  it("shows action when hovering a container that contains a supported image", () => {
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

    const card = document.createElement("a");
    const image = createImage("https://example.com/xiaohongshu-cover.jpg", 640, 853);
    card.append(image);
    document.body.append(card);
    card.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).toHaveBeenCalledWith(image, expect.any(Function));
  });

  it("shows action when hovering an overlay sibling inside an image card", () => {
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

    const card = document.createElement("article");
    const image = createImage("https://example.com/xiaohongshu-cover.jpg", 640, 853);
    const mask = document.createElement("div");
    card.append(image, mask);
    document.body.append(card);
    mask.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).toHaveBeenCalledWith(image, expect.any(Function));
  });

  it("does not select an image from a different card when hovering inside a feed", () => {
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

    const feed = document.createElement("main");
    const firstCard = document.createElement("article");
    const firstCover = createImage("https://sns-img.example.com/notes/first-cover", 1200, 1200);
    firstCard.append(firstCover);

    const targetCard = document.createElement("article");
    const targetCover = createImage("https://sns-img.example.com/notes/target-cover", 640, 853);
    const targetMask = document.createElement("div");
    targetCard.append(targetCover, targetMask);
    feed.append(firstCard, targetCard);
    document.body.append(feed);
    targetMask.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).toHaveBeenCalledWith(targetCover, expect.any(Function));
  });

  it("prefers a large extensionless cover over smaller supported icons in a card", () => {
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

    const card = document.createElement("article");
    const cover = createImage("https://sns-img.example.com/notes/cover-image", 640, 853);
    const icon = createImage("https://example.com/sticker.png", 256, 256);
    const mask = document.createElement("div");
    card.append(cover, icon, mask);
    document.body.append(card);
    mask.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));

    expect(showAction).toHaveBeenCalledWith(cover, expect.any(Function));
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
