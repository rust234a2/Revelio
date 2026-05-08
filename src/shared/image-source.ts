import type { AnalyzeImageInput } from "../providers/types";
import type { PageContext } from "./prompt-template";

const SUPPORTED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "avif", "gif"]);
const PROVIDER_URL_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

function getPathExtension(src: string): string | undefined {
  const canonicalSrc = getCanonicalImageUrl(src);

  try {
    const url = new URL(canonicalSrc, globalThis.location?.href);
    const filename = url.pathname.split("/").pop() ?? "";
    return filename.includes(".") ? filename.split(".").pop()?.toLowerCase() : undefined;
  } catch {
    const path = canonicalSrc.split("?")[0]?.split("#")[0] ?? "";
    const filename = path.split("/").pop() ?? "";
    return filename.includes(".") ? filename.split(".").pop()?.toLowerCase() : undefined;
  }
}

function isRemoteImageUrl(src: string): boolean {
  try {
    const url = new URL(src, globalThis.location?.href);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export function getCanonicalImageUrl(src: string): string {
  const dataUrlMatch = src.match(/^data:/);
  if (dataUrlMatch) {
    return src;
  }

  try {
    const url = new URL(src);
    const canonicalPath = url.pathname.replace(
      new RegExp(`(\\.(${Array.from(PROVIDER_URL_EXTENSIONS).join("|")}))@[^/]*$`, "i"),
      "$1"
    );
    if (canonicalPath !== url.pathname) {
      url.pathname = canonicalPath;
      return url.toString();
    }
  } catch {
    return src;
  }

  return src;
}

export function getImageMimeType(src: string): string | undefined {
  const dataUrlMatch = src.match(/^data:([^;]+);/);
  if (dataUrlMatch) {
    return dataUrlMatch[1];
  }

  const canonicalSrc = getCanonicalImageUrl(src);
  const extension = getPathExtension(canonicalSrc);

  if (extension === "jpg" || extension === "jpeg") {
    return "image/jpeg";
  }
  if (extension && SUPPORTED_EXTENSIONS.has(extension)) {
    return `image/${extension}`;
  }

  return undefined;
}

export function isSupportedImageElement(image: HTMLImageElement, minimumSize: number): boolean {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;

  if (width < minimumSize || height < minimumSize) {
    return false;
  }

  const src = image.currentSrc || image.src;
  const mimeType = getImageMimeType(src);

  if (mimeType) {
    return mimeType !== "image/svg+xml";
  }

  const extension = getPathExtension(src);
  return !extension && isRemoteImageUrl(src);
}

export function collectPageContext(image: HTMLImageElement): PageContext {
  const figure = image.closest("figure");
  const figcaption = figure?.querySelector("figcaption")?.textContent?.trim();
  const parentText = image.parentElement?.textContent?.trim().replace(/\s+/g, " ").slice(0, 500);

  return {
    alt: image.alt || undefined,
    title: image.title || undefined,
    figcaption: figcaption || undefined,
    nearbyText: parentText || undefined
  };
}

export function getResizeDimensions(width: number, height: number, longestEdge: number) {
  const currentLongest = Math.max(width, height);
  if (currentLongest <= longestEdge) {
    return { width, height };
  }

  const scale = longestEdge / currentLongest;
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale)
  };
}

async function dataUrlToResizedDataUrl(
  image: HTMLImageElement,
  mimeType: string | undefined
): Promise<string> {
  const { width, height } = getResizeDimensions(
    image.naturalWidth || image.width,
    image.naturalHeight || image.height,
    1568
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    return image.currentSrc || image.src;
  }

  context.drawImage(image, 0, 0, width, height);
  const outputType = mimeType === "image/png" || mimeType === "image/webp" ? mimeType : "image/jpeg";
  return canvas.toDataURL(outputType, outputType === "image/jpeg" ? 0.9 : undefined);
}

export async function imageElementToAnalyzeInput(
  image: HTMLImageElement,
  includePageContext = false
): Promise<AnalyzeImageInput> {
  const src = image.currentSrc || image.src;
  const mimeType = getImageMimeType(src);
  const shouldInline = src.startsWith("data:") || src.startsWith("blob:");
  const value = shouldInline ? await dataUrlToResizedDataUrl(image, mimeType) : getCanonicalImageUrl(src);

  return {
    image: {
      kind: shouldInline ? "dataUrl" : "url",
      value,
      mimeType
    },
    pageContext: includePageContext ? collectPageContext(image) : undefined
  };
}
