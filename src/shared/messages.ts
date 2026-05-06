import type { AnalyzeImageInput } from "../providers/types";
import type { PromptResult } from "./result-parser";

export type AnalyzeImageMessage = {
  type: "revelio/analyze-image";
  input: AnalyzeImageInput;
};

export type AnalyzeImageResponse =
  | {
      ok: true;
      result: PromptResult;
    }
  | {
      ok: false;
      error: {
        code: string;
        message: string;
      };
    };

export type ExtensionMessage = AnalyzeImageMessage;
