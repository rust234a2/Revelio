import { afterEach, describe, expect, it } from "vitest";
import { createOverlayController } from "../src/content/overlay";

describe("overlay controller", () => {
  afterEach(() => {
    document.documentElement.innerHTML = "<head></head><body></body>";
  });

  function createMutableMeasuredImage(rect = { left: 40, top: 50, width: 320, height: 240 }) {
    const image = document.createElement("img");
    let currentRect = rect;
    Object.defineProperty(image, "getBoundingClientRect", {
      value: () => ({
        left: currentRect.left,
        top: currentRect.top,
        right: currentRect.left + currentRect.width,
        bottom: currentRect.top + currentRect.height,
        width: currentRect.width,
        height: currentRect.height,
        x: currentRect.left,
        y: currentRect.top,
        toJSON: () => undefined
      })
    });
    const setRect = (nextRect: typeof currentRect) => {
      currentRect = nextRect;
    };
    return { image, setRect };
  }

  function createMeasuredImage() {
    const { image } = createMutableMeasuredImage();
    return image;
  }

  it("does not show the selection frame before analysis starts", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();

    overlay.showAction(image, () => undefined);

    expect(document.querySelector("[data-revelio-selection-frame]")).toBeNull();
  });

  it("keeps the hover action aligned with the image when the image rect changes", () => {
    const overlay = createOverlayController();
    const { image, setRect } = createMutableMeasuredImage();

    overlay.showAction(image, () => undefined);
    setRect({ left: 24, top: 88, width: 300, height: 210 });
    window.dispatchEvent(new Event("scroll"));

    const action = document.querySelector("button");
    expect(action?.textContent).toBe("反推");
    expect(action?.parentElement?.style.left).toBe("316px");
    expect(action?.parentElement?.style.top).toBe("96px");
  });

  it("shows a translucent selection frame after analysis starts", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();

    overlay.showLoading(image);

    expect(document.querySelector("[data-revelio-selection-frame]")).toBeNull();
    expect(image.style.outline).toContain("rgba(79, 140, 255");
    expect(image.style.outlineOffset).toBe("-2px");
  });

  it("uses the selected image itself for the selection frame", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();

    overlay.showLoading(image);

    expect(document.querySelector("[data-revelio-selection-frame]")).toBeNull();
    expect(image.style.outline).toContain("rgba(79, 140, 255");
  });

  it("keeps the selection frame until the overlay is hidden", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();

    overlay.showLoading(image);
    overlay.showResult({ zh_prompt: "中文", en_prompt: "English" }, () => undefined);

    expect(image.style.outline).toContain("rgba(79, 140, 255");

    overlay.hide();

    expect(image.style.outline).toBe("");
  });

  it("does not replace an open result panel with a hover action", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();
    const nextImage = createMeasuredImage();

    overlay.showLoading(image);
    overlay.showResult({ zh_prompt: "中文", en_prompt: "English" }, () => undefined);
    overlay.showAction(nextImage, () => undefined);

    expect(document.documentElement.textContent).toContain("English prompt");
    expect(image.style.outline).toContain("rgba(79, 140, 255");
  });

  it("restores the previous image outline when the overlay is hidden", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();
    image.style.outline = "1px solid red";
    image.style.outlineOffset = "3px";

    overlay.showLoading(image);
    overlay.hide();

    expect(image.style.outline).toBe("1px solid red");
    expect(image.style.outlineOffset).toBe("3px");
  });
});
