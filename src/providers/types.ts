import type { PageContext } from "../shared/prompt-template";
import type { PromptResult } from "../shared/result-parser";

export type AnalyzeImageInput = {
  image: {
    kind: "url" | "dataUrl";
    value: string;
    mimeType?: string;
  };
  pageContext?: PageContext;
};

export type VisionProvider = {
  analyzeImage(input: AnalyzeImageInput): Promise<PromptResult>;
};
