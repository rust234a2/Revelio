import { describe, expect, it } from "vitest";
import {
  collectPageContext,
  getImageMimeType,
  getResizeDimensions,
  isSupportedImageElement
} from "../src/shared/image-source";

function createImage(src: string, width: number, height: number) {
  const image = document.createElement("img");
  image.src = src;
  Object.defineProperty(image, "naturalWidth", { value: width });
  Object.defineProperty(image, "naturalHeight", { value: height });
  return image;
}

describe("image-source", () => {
  it("accepts supported raster images above minimum size", () => {
    const image = createImage("https://example.com/photo.webp", 640, 480);

    expect(isSupportedImageElement(image, 128)).toBe(true);
  });

  it("rejects small images", () => {
    const image = createImage("https://example.com/icon.png", 64, 64);

    expect(isSupportedImageElement(image, 128)).toBe(false);
  });

  it("rejects svg images", () => {
    const image = createImage("https://example.com/icon.svg", 640, 480);

    expect(isSupportedImageElement(image, 128)).toBe(false);
  });

  it("detects mime types", () => {
    expect(getImageMimeType("https://example.com/photo.jpg")).toBe("image/jpeg");
    expect(getImageMimeType("https://example.com/photo.png")).toBe("image/png");
    expect(getImageMimeType("data:image/webp;base64,abc")).toBe("image/webp");
  });

  it("collects limited page context when enabled", () => {
    const figure = document.createElement("figure");
    const image = createImage("https://example.com/photo.jpg", 640, 480);
    image.alt = "red dress";
    image.title = "editorial";
    const caption = document.createElement("figcaption");
    caption.textContent = "studio lighting";
    figure.append(image, caption);
    document.body.append(figure);

    expect(collectPageContext(image)).toEqual({
      alt: "red dress",
      title: "editorial",
      figcaption: "studio lighting",
      nearbyText: "studio lighting"
    });
  });

  it("calculates bounded resize dimensions", () => {
    expect(getResizeDimensions(3000, 1500, 1568)).toEqual({ width: 1568, height: 784 });
    expect(getResizeDimensions(800, 600, 1568)).toEqual({ width: 800, height: 600 });
  });
});
