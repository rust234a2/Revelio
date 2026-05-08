import { describe, expect, it } from "vitest";
import {
  collectPageContext,
  getCanonicalImageUrl,
  getImageMimeType,
  getResizeDimensions,
  imageElementToAnalyzeInput,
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

  it("accepts large remote images without file extensions", () => {
    const image = createImage("https://sns-img.example.com/notes/cover-image", 640, 853);

    expect(getImageMimeType(image.src)).toBeUndefined();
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

  it("normalizes Bilibili processed cover URLs to the original supported image URL", async () => {
    const url =
      "https://i1.hdslb.com/bfs/archive/b7498d4339b6253f7a1aa78538f66c35ede4041f.jpg@672w_378h_1c_!web-home-common-cover.avif";
    const image = createImage(url, 672, 378);

    expect(getCanonicalImageUrl(url)).toBe(
      "https://i1.hdslb.com/bfs/archive/b7498d4339b6253f7a1aa78538f66c35ede4041f.jpg"
    );
    expect(getImageMimeType(url)).toBe("image/jpeg");
    await expect(imageElementToAnalyzeInput(image)).resolves.toMatchObject({
      image: {
        kind: "url",
        value: "https://i1.hdslb.com/bfs/archive/b7498d4339b6253f7a1aa78538f66c35ede4041f.jpg",
        mimeType: "image/jpeg"
      }
    });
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
