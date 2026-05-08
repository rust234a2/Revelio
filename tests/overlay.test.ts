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

    const frame = document.querySelector<HTMLElement>("[data-revelio-selection-frame]");
    expect(frame).not.toBeNull();
    expect(frame?.style.left).toBe("40px");
    expect(frame?.style.top).toBe("50px");
    expect(frame?.style.width).toBe("320px");
    expect(frame?.style.height).toBe("240px");
    expect(frame?.style.pointerEvents).toBe("none");
  });

  it("keeps the selection frame until the overlay is hidden", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();

    overlay.showLoading(image);
    overlay.showResult({ zh_prompt: "中文", en_prompt: "English" }, () => undefined);

    expect(document.querySelector("[data-revelio-selection-frame]")).not.toBeNull();

    overlay.hide();

    expect(document.querySelector("[data-revelio-selection-frame]")).toBeNull();
  });

  it("does not replace an open result panel with a hover action", () => {
    const overlay = createOverlayController();
    const image = createMeasuredImage();
    const nextImage = createMeasuredImage();

    overlay.showLoading(image);
    overlay.showResult({ zh_prompt: "中文", en_prompt: "English" }, () => undefined);
    overlay.showAction(nextImage, () => undefined);

    expect(document.documentElement.textContent).toContain("English prompt");
    expect(document.querySelector("[data-revelio-selection-frame]")).not.toBeNull();
  });

  it("keeps the selection frame aligned when the image rect changes", () => {
    const overlay = createOverlayController();
    const { image, setRect } = createMutableMeasuredImage();

    overlay.showLoading(image);
    setRect({ left: 24, top: 88, width: 300, height: 210 });
    window.dispatchEvent(new Event("scroll"));

    const frame = document.querySelector<HTMLElement>("[data-revelio-selection-frame]");
    expect(frame?.style.left).toBe("24px");
    expect(frame?.style.top).toBe("88px");
    expect(frame?.style.width).toBe("300px");
    expect(frame?.style.height).toBe("210px");
  });
});
