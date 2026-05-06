export type PromptResult = {
  zh_prompt: string;
  en_prompt: string;
  notes?: string;
};

const FALLBACK_NOTE = "The model did not return valid JSON, so the raw text is shown.";

function stripMarkdownFence(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function extractFirstJsonObject(raw: string): string {
  const start = raw.indexOf("{");
  if (start === -1) {
    return raw;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < raw.length; index += 1) {
    const char = raw[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
    } else if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return raw.slice(start, index + 1);
      }
    }
  }

  return raw;
}

export function parsePromptResult(raw: string): PromptResult {
  const cleaned = stripMarkdownFence(raw);
  const jsonText = extractFirstJsonObject(cleaned);

  try {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (typeof parsed.zh_prompt !== "string" || typeof parsed.en_prompt !== "string") {
      throw new Error("Parsed JSON is missing required prompt fields.");
    }

    const result: PromptResult = {
      zh_prompt: parsed.zh_prompt,
      en_prompt: parsed.en_prompt
    };

    if (typeof parsed.notes === "string" && parsed.notes.length > 0) {
      result.notes = parsed.notes;
    }

    return result;
  } catch {
    return {
      zh_prompt: "",
      en_prompt: raw,
      notes: FALLBACK_NOTE
    };
  }
}
